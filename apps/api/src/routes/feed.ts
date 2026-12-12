import { type Craving, feedItemSchema, forYouSchema, page, pageQuerySchema } from "@feuillete/shared";
import { desc, eq, inArray, type SQL, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { profile, recipe } from "../db/schema";
import { mediaUrl } from "../deps";
import { decodeCursor, encodeCursor, iso, isTimeCursor, paginate } from "../lib/pagination";
import { blockedBetween, followsAccepted, isBanned, listedRecipe } from "../services/access";
import { currentMonth, selectCards, toCard } from "../services/recipes";
import { type RouteOptions, toSummary, viewerId } from "./_shared";

type Moment = "morning" | "noon" | "afternoon" | "evening";

export function momentOf(now = new Date()): Moment {
  const hour = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Paris" }).format(now));
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 14) return "noon";
  if (hour >= 14 && hour < 17) return "afternoon";
  return "evening";
}

/** Types de plat adaptés au moment de la journée. */
const MOMENT_DISHES: Record<Moment, string[]> = {
  morning: ["breakfast", "bread", "drink"],
  noon: ["main", "starter", "side"],
  afternoon: ["dessert", "snack", "drink", "bread"],
  evening: ["main", "starter", "side"],
};

/** Ce que chaque envie fait remonter dans les suggestions. */
function cravingBoost(c: Craving): SQL {
  switch (c) {
    case "quick":
      return sql`(${recipe.totalMinutes} <= 30)`;
    case "cheap":
      return sql`(${recipe.budget} = 1)`;
    case "veggie":
      return sql`(${recipe.diets} && array['vegetarian', 'vegan']::text[])`;
    case "comfort":
      return sql`(${recipe.cookMinutes} >= 30)`;
    case "light":
      return sql`(${recipe.dishType} in ('starter', 'side') or ${recipe.diets} && array['vegan']::text[])`;
    case "batch":
      return sql`(${recipe.servings} >= 6)`;
    case "festive":
      return sql`(${recipe.difficulty} <> 'easy' or ${recipe.budget} = 3)`;
  }
}

export const feedRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, { db, env }) => {
  app.addHook("preHandler", app.requireSession);

  /**
   * Accueil « Pour toi » : suggestions du moment selon mes régimes, allergies et envies ; recettes de saison ;
   * ce que mes amis ont cuisiné ; tendances. L'ordre change chaque jour mais reste stable dans la journée.
   */
  app.get("/feed/for-you", { schema: { response: { 200: forYouSchema } } }, async (request) => {
    const me = viewerId(request);
    const [p] = await db.select().from(profile).where(eq(profile.userId, me));
    const moment = momentOf();
    const month = currentMonth();
    const today = new Date().toISOString().slice(0, 10);

    const fits: SQL[] = [listedRecipe(me), sql`${recipe.authorId} <> ${me}`];
    if (p?.diets.length) fits.push(sql`${recipe.diets} @> ${sql.param(p.diets)}::text[]`);
    if (p?.allergies.length) fits.push(sql`not (${recipe.allergens} && ${sql.param(p.allergies)}::text[])`);
    const fitting = sql.join(fits, sql` and `);
    const boosts = (p?.cravings ?? []).map((c) => cravingBoost(c as Craving));
    const boostScore = boosts.length
      ? sql.join(
          boosts.map((b) => sql`(case when ${b} then 1 else 0 end)`),
          sql` + `,
        )
      : sql`0::int`; // « order by 0 » serait lu comme un numéro de colonne
    const dailyShuffle = sql`md5(${recipe.id}::text || ${today} || ${me})`;

    const [tonight, seasonal, trending, friends] = await Promise.all([
      selectCards(
        db,
        sql`${fitting} and ${recipe.dishType} in ${MOMENT_DISHES[moment]}`,
        [sql`(${boostScore}) desc`, sql`(${recipe.seasonMonths} @> array[${month}]::smallint[]) desc`, dailyShuffle],
        8,
      ),
      selectCards(db, sql`${fitting} and ${month} = any(${recipe.seasonMonths})`, [desc(recipe.stampersCount), dailyShuffle], 8),
      selectCards(
        db,
        fitting,
        [
          sql`(select count(distinct s.user_id) from stamp s where s.recipe_id = "recipe"."id" and s.created_at > now() - interval '14 days') desc`,
          desc(recipe.stampersCount),
        ],
        8,
      ),
      db.execute<{ recipe_id: string; user_id: string; name: string; username: string | null; image: string | null; at: string }>(sql`
        select distinct on (s.recipe_id) s.recipe_id, u.id as user_id, u.name, u.username, u.image, s.created_at as at
        from stamp s join "user" u on u.id = s.user_id
        where ${followsAccepted(me, sql`s.user_id`)} and s.hidden_at is null and s.created_at > now() - interval '30 days'
        order by s.recipe_id, s.created_at desc
      `),
    ]);

    const friendIds = friends
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .slice(0, 10)
      .map((f) => f.recipe_id);
    const friendCards = friendIds.length
      ? await selectCards(db, sql`${inArray(recipe.id, friendIds)} and ${listedRecipe(me)}`, [desc(recipe.id)], 10)
      : [];
    const byId = new Map(friendCards.map((c) => [c.id, c]));

    return {
      moment,
      tonight: tonight.map((r) => toCard(r, env, month)),
      seasonal: seasonal.map((r) => toCard(r, env, month)),
      friendsCooked: friends
        .filter((f) => byId.has(f.recipe_id))
        .slice(0, 10)
        .map((f) => ({
          recipe: toCard(byId.get(f.recipe_id)!, env, month),
          user: toSummary({ id: f.user_id, name: f.name, username: f.username, image: f.image }, env),
          stampedAt: iso(f.at),
        })),
      trending: trending.map((r) => toCard(r, env, month)),
    };
  });

  /** Onglet « Amis » : tampons et nouvelles recettes des comptes que je suis, du plus récent au plus ancien. */
  app.get("/feed/friends", { schema: { querystring: pageQuerySchema, response: { 200: page(feedItemSchema) } } }, async (request) => {
    const me = viewerId(request);
    const { limit, cursor } = request.query;
    const c = decodeCursor(cursor, isTimeCursor);
    const before = c ? sql`and (e.at, e.id) < (${c.t}::timestamptz, ${c.id}::uuid)` : sql``;
    const events = await db.execute<{
      kind: "stamp" | "recipe";
      id: string;
      at: string;
      recipe_id: string;
      user_id: string;
      rating: number | null;
      comment: string | null;
      photo_key: string | null;
    }>(sql`
      select * from (
        select 'stamp' as kind, s.id, s.created_at as at, s.recipe_id, s.user_id, s.rating, s.comment, s.photo_key
        from stamp s
        where s.hidden_at is null and ${followsAccepted(me, sql`s.user_id`)} and not ${isBanned(sql`s.user_id`)}
        union all
        select 'recipe', r.id, r.published_at, r.id, r.author_id, null, null, null
        from recipe r
        where r.status = 'published' and r.published_at is not null and ${followsAccepted(me, sql`r.author_id`)}
      ) e
      where not ${blockedBetween(me, sql`e.user_id`)} ${before}
      order by e.at desc, e.id desc
      limit ${limit * 2 + 1}
    `);

    // Ne garde que les événements dont la recette m'est visible.
    const ids = [...new Set(events.map((e) => e.recipe_id))];
    const cards = ids.length
      ? await selectCards(db, sql`${inArray(recipe.id, ids)} and ${listedRecipe(me)}`, [desc(recipe.id)], ids.length)
      : [];
    const byId = new Map(cards.map((r) => [r.id, r]));
    const users = new Map<string, { id: string; name: string; username: string | null; image: string | null }>();
    const userIds = [...new Set(events.map((e) => e.user_id))];
    if (userIds.length) {
      const rows = await db.execute<{ id: string; name: string; username: string | null; image: string | null }>(
        sql`select id, name, username, image from "user" where id in ${userIds}`,
      );
      for (const u of rows) users.set(u.id, u);
    }

    const visible = events.filter((e) => byId.has(e.recipe_id) && users.has(e.user_id));
    const page = paginate(visible, limit, (e) => ({ t: iso(e.at), id: e.id }));
    const { items } = page;
    let { nextCursor } = page;
    // Peu d'événements visibles dans ce lot mais il en reste d'autres : on reprend après le dernier examiné.
    const lastSeen = events[events.length - 1];
    if (!nextCursor && events.length > limit * 2 && lastSeen) nextCursor = encodeCursor({ t: iso(lastSeen.at), id: lastSeen.id });
    return {
      items: items.map((e) => {
        const base = { id: e.id, at: iso(e.at), user: toSummary(users.get(e.user_id)!, env), recipe: toCard(byId.get(e.recipe_id)!, env) };
        return e.kind === "stamp"
          ? { ...base, type: "stamp" as const, stamp: { rating: e.rating, comment: e.comment, photo: mediaUrl(env, e.photo_key) } }
          : { ...base, type: "recipe" as const };
      }),
      nextCursor,
    };
  });
};
