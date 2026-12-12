import {
  followResultSchema,
  myStampedSchema,
  okSchema,
  page,
  pageQuerySchema,
  personSchema,
  profileViewSchema,
  recipeCardSchema,
  searchTerms,
  usernameParamSchema,
  userSearchQuerySchema,
} from "@feuillete/shared";
import { and, desc, eq, or, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { block, follow, profile, recipe, user } from "../db/schema";
import { shareBase } from "../deps";
import { HttpError } from "../lib/errors";
import { decodeCursor, iso, isOffsetCursor, isTimeCursor, paginate } from "../lib/pagination";
import { blockedBetween, canSeeProfileContent, forbidden, isBanned, listedRecipe, notFound } from "../services/access";
import { notify } from "../services/notifications";
import { cardFields, selectCards, toCard } from "../services/recipes";
import { findUserByUsername, followingStatus, type RouteOptions, summaryFields, toSummary, viewerId, writeLimit } from "./_shared";

export const userRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, deps) => {
  const { db, env } = deps;
  app.addHook("preHandler", app.requireSession);

  const personFields = (me: string) => ({ ...summaryFields, bio: profile.bio, following: followingStatus(me, user.id) });
  const visiblePerson = (me: string) => sql`not ${blockedBetween(me, user.id)} and not ${isBanned(user.id)}`;

  /** Recherche de personnes par pseudo ou par nom. */
  app.get("/users/search", { schema: { querystring: userSearchQuerySchema, response: { 200: page(personSchema) } } }, async (request) => {
    const me = viewerId(request);
    const { q, limit, cursor } = request.query;
    const offset = decodeCursor(cursor, isOffsetCursor)?.o ?? 0;
    const terms = searchTerms(q);
    const raw = q.trim().toLowerCase().replace(/^@/, "");
    if (!terms.length && raw.length < 2) return { items: [], nextCursor: null };
    const like = `%${raw.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const rows = await db
      .select(personFields(me))
      .from(user)
      .leftJoin(profile, eq(profile.userId, user.id))
      .where(
        sql`${visiblePerson(me)} and ${user.id} <> ${me} and (${user.username} ilike ${like} or lower(${user.name}) ilike ${like}
        or unaccent(lower(${user.name})) ilike ${`%${terms.join(" ")}%`})`,
      )
      .orderBy(sql`greatest(similarity(${user.username}, ${raw}), similarity(lower(${user.name}), ${raw})) desc`, user.id)
      .limit(limit + 1)
      .offset(offset);
    const { items, nextCursor } = paginate(rows, limit, () => ({ o: offset + limit }));
    return { items: items.map((r) => ({ ...toSummary(r, env), bio: r.bio, following: r.following })), nextCursor };
  });

  /** Comptes à suivre (onboarding) : ceux dont les recettes ont été le plus tamponnées, hors comptes déjà suivis. */
  app.get("/users/suggested", { schema: { response: { 200: z.object({ items: z.array(personSchema) }) } } }, async (request) => {
    const me = viewerId(request);
    const rows = await db
      .select({ ...personFields(me), score: sql<number>`coalesce(sum(${recipe.stampersCount}), 0)::int` })
      .from(user)
      .leftJoin(profile, eq(profile.userId, user.id))
      .innerJoin(recipe, and(eq(recipe.authorId, user.id), eq(recipe.status, "published"), eq(recipe.visibility, "public")))
      .where(
        sql`${visiblePerson(me)} and ${user.id} <> ${me}
          and not exists (select 1 from follow f where f.follower_id = ${me} and f.followee_id = "user"."id")`,
      )
      .groupBy(user.id, profile.bio)
      .orderBy(sql`coalesce(sum(${recipe.stampersCount}), 0) desc`, sql`count(${recipe.id}) desc`)
      .limit(12);
    return { items: rows.map((r) => ({ ...toSummary(r, env), bio: r.bio, following: r.following })) };
  });

  /** Résout un profil visible par moi ; un blocage dans un sens ou dans l'autre le rend introuvable. */
  async function visibleUser(me: string, username: string) {
    const target = await findUserByUsername(db, username);
    const [blocked] = await db.execute<{ b: boolean }>(sql`select ${blockedBetween(me, sql`${target.id}`)} as b`);
    if (blocked?.b) throw notFound("Ce carnet est introuvable.");
    return target;
  }

  async function assertCanSeeContent(me: string, userId: string) {
    const [row] = await db.execute<{ ok: boolean }>(sql`select ${canSeeProfileContent(me, sql`${userId}`)} as ok`);
    if (!row?.ok) throw forbidden("Ce carnet est privé : abonne-toi pour voir son contenu.");
  }

  app.get("/users/:username", { schema: { params: usernameParamSchema, response: { 200: profileViewSchema } } }, async (request) => {
    const me = viewerId(request);
    const target = await visibleUser(me, request.params.username);
    const [row] = await db.execute<{
      bio: string | null;
      city: string | null;
      is_private: boolean;
      can_see: boolean;
      recipes: number;
      stamps: number;
      followers: number;
      following: number;
      my_follow: "none" | "pending" | "accepted";
      follows_me: boolean;
    }>(sql`
      select p.bio, p.city, coalesce(p.is_private, false) as is_private,
        ${canSeeProfileContent(me, sql`${target.id}`)} as can_see,
        (select count(*)::int from recipe where ${listedRecipe(me)} and recipe.author_id = ${target.id}) as recipes,
        (select count(distinct s.recipe_id)::int from stamp s where s.user_id = ${target.id} and s.hidden_at is null) as stamps,
        (select count(*)::int from follow f where f.followee_id = ${target.id} and f.status = 'accepted') as followers,
        (select count(*)::int from follow f where f.follower_id = ${target.id} and f.status = 'accepted') as following,
        ${followingStatus(me, target.id)} as my_follow,
        exists (select 1 from follow f where f.follower_id = ${target.id} and f.followee_id = ${me} and f.status = 'accepted') as follows_me
      from (select 1) one left join profile p on p.user_id = ${target.id}
    `);
    if (!row) throw notFound();
    return {
      ...toSummary(target, env),
      bio: row.bio,
      city: row.city,
      isPrivate: row.is_private,
      canSeeContent: row.can_see,
      counts: { recipes: row.recipes, stamps: row.stamps, followers: row.followers, following: row.following },
      relationship: { following: row.my_follow, followsMe: row.follows_me, blocked: false, isMe: target.id === me },
      shareUrl: `${shareBase(env)}/u/${encodeURIComponent(target.username ?? "")}`,
    };
  });

  app.get(
    "/users/:username/recipes",
    { schema: { params: usernameParamSchema, querystring: pageQuerySchema, response: { 200: page(recipeCardSchema) } } },
    async (request) => {
      const me = viewerId(request);
      const target = await visibleUser(me, request.params.username);
      await assertCanSeeContent(me, target.id);
      const { limit, cursor } = request.query;
      const c = decodeCursor(cursor, isTimeCursor);
      const rows = await selectCards(
        db,
        sql`${recipe.authorId} = ${target.id} and ${listedRecipe(me)}
          ${c ? sql`and (${recipe.publishedAt}, ${recipe.id}) < (${c.t}::timestamptz, ${c.id}::uuid)` : sql``}`,
        [desc(recipe.publishedAt), desc(recipe.id)],
        limit + 1,
      );
      const { items, nextCursor } = paginate(rows, limit, (r) => ({ t: iso(r.publishedAt ?? r.createdAt), id: r.id }));
      return { items: items.map((r) => toCard(r, env)), nextCursor };
    },
  );

  /** Ce que cette personne a tamponné (seulement les recettes que je peux voir). */
  app.get(
    "/users/:username/stamps",
    { schema: { params: usernameParamSchema, querystring: pageQuerySchema, response: { 200: page(myStampedSchema) } } },
    async (request) => {
      const me = viewerId(request);
      const target = await visibleUser(me, request.params.username);
      await assertCanSeeContent(me, target.id);
      const { limit, cursor } = request.query;
      const c = decodeCursor(cursor, isTimeCursor);
      const theirs = sql`(select s.recipe_id, count(*)::int as n, max(s.created_at) as last_at,
          (array_agg(s.rating order by s.created_at desc) filter (where s.rating is not null))[1] as last_rating
        from stamp s where s.user_id = ${target.id} and s.hidden_at is null group by s.recipe_id)`;
      const rows = await db
        .select({ ...cardFields, n: sql<number>`m.n`, lastAt: sql<string>`m.last_at`, lastRating: sql<number | null>`m.last_rating` })
        .from(recipe)
        .innerJoin(user, eq(user.id, recipe.authorId))
        .innerJoin(sql`${theirs} m`, sql`m.recipe_id = ${recipe.id}`)
        .where(sql`${listedRecipe(me)} ${c ? sql`and (m.last_at, ${recipe.id}) < (${c.t}::timestamptz, ${c.id}::uuid)` : sql``}`)
        .orderBy(sql`m.last_at desc`, desc(recipe.id))
        .limit(limit + 1);
      const { items, nextCursor } = paginate(rows, limit, (r) => ({ t: iso(r.lastAt), id: r.id }));
      return {
        items: items.map((r) => ({ recipe: toCard(r, env), stampCount: r.n, lastStampedAt: iso(r.lastAt), lastRating: r.lastRating })),
        nextCursor,
      };
    },
  );

  for (const direction of ["followers", "following"] as const) {
    app.get(
      `/users/:username/${direction}`,
      { schema: { params: usernameParamSchema, querystring: pageQuerySchema, response: { 200: page(personSchema) } } },
      async (request) => {
        const me = viewerId(request);
        const target = await visibleUser(me, request.params.username);
        await assertCanSeeContent(me, target.id);
        const { limit, cursor } = request.query;
        const c = decodeCursor(cursor, isTimeCursor);
        const [mine, other] = direction === "followers" ? [follow.followeeId, follow.followerId] : [follow.followerId, follow.followeeId];
        const rows = await db
          .select({ ...personFields(me), at: follow.createdAt })
          .from(follow)
          .innerJoin(user, eq(user.id, other))
          .leftJoin(profile, eq(profile.userId, user.id))
          .where(
            sql`${mine} = ${target.id} and ${follow.status} = 'accepted' and ${visiblePerson(me)}
              ${c ? sql`and (${follow.createdAt}, ${user.id}) < (${c.t}::timestamptz, ${c.id})` : sql``}`,
          )
          .orderBy(desc(follow.createdAt), desc(user.id))
          .limit(limit + 1);
        const { items, nextCursor } = paginate(rows, limit, (r) => ({ t: iso(r.at), id: r.id }));
        return { items: items.map((r) => ({ ...toSummary(r, env), bio: r.bio, following: r.following })), nextCursor };
      },
    );
  }

  /** S'abonner : direct pour un compte public, demande pour un compte privé. */
  app.post(
    "/users/:username/follow",
    { config: writeLimit(60), schema: { params: usernameParamSchema, response: { 200: followResultSchema } } },
    async (request) => {
      const me = viewerId(request);
      const target = await visibleUser(me, request.params.username);
      if (target.id === me) throw new HttpError(400, "SELF_FOLLOW", "Tu ne peux pas t'abonner à ton propre carnet.");
      const [p] = await db.select({ isPrivate: profile.isPrivate }).from(profile).where(eq(profile.userId, target.id));
      const status = p?.isPrivate ? ("pending" as const) : ("accepted" as const);
      const inserted = await db
        .insert(follow)
        .values({ followerId: me, followeeId: target.id, status })
        .onConflictDoNothing()
        .returning({ status: follow.status });
      if (!inserted.length) {
        const [existing] = await db
          .select({ status: follow.status })
          .from(follow)
          .where(and(eq(follow.followerId, me), eq(follow.followeeId, target.id)));
        return { status: existing?.status ?? status };
      }
      await notify(deps, { userId: target.id, actorId: me, type: status === "pending" ? "follow_request" : "follow" });
      return { status };
    },
  );

  /** Se désabonner ou annuler une demande. */
  app.delete("/users/:username/follow", { schema: { params: usernameParamSchema, response: { 200: okSchema } } }, async (request) => {
    const me = viewerId(request);
    const target = await findUserByUsername(db, request.params.username);
    await db.delete(follow).where(and(eq(follow.followerId, me), eq(follow.followeeId, target.id)));
    return { ok: true as const };
  });

  /** Bloquer : on ne se voit plus dans les deux sens, et les abonnements mutuels sont supprimés. */
  app.post(
    "/users/:username/block",
    { config: writeLimit(30), schema: { params: usernameParamSchema, response: { 200: okSchema } } },
    async (request) => {
      const me = viewerId(request);
      const target = await findUserByUsername(db, request.params.username);
      if (target.id === me) throw new HttpError(400, "SELF_BLOCK", "Tu ne peux pas te bloquer toi-même.");
      await db.transaction(async (tx) => {
        await tx.insert(block).values({ blockerId: me, blockedId: target.id }).onConflictDoNothing();
        await tx
          .delete(follow)
          .where(
            or(
              and(eq(follow.followerId, me), eq(follow.followeeId, target.id)),
              and(eq(follow.followerId, target.id), eq(follow.followeeId, me)),
            ),
          );
      });
      return { ok: true as const };
    },
  );

  app.delete("/users/:username/block", { schema: { params: usernameParamSchema, response: { 200: okSchema } } }, async (request) => {
    const me = viewerId(request);
    const target = await findUserByUsername(db, request.params.username);
    await db.delete(block).where(and(eq(block.blockerId, me), eq(block.blockedId, target.id)));
    return { ok: true as const };
  });
};
