import {
  DEFAULT_NOTIFICATION_PREFS,
  meSchema,
  myRecipesQuerySchema,
  myStampedSchema,
  okSchema,
  onboardingSchema,
  page,
  pageQuerySchema,
  personSchema,
  preferencesUpdateSchema,
  profileUpdateSchema,
  pushTokenInputSchema,
  recipeCardSchema,
  userSummarySchema,
} from "@feuillete/shared";
import { and, desc, eq, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { block, follow, profile, pushToken, recipe, savedRecipe, user } from "../db/schema";
import { HttpError } from "../lib/errors";
import { decodeCursor, iso, isTimeCursor, paginate } from "../lib/pagination";
import { listedRecipe, notFound } from "../services/access";
import { assertOwnUploads, cardFields, selectCards, toCard } from "../services/recipes";
import { type RouteOptions, summaryFields, toSummary, viewerId } from "./_shared";

const userIdParam = z.object({ userId: z.string().min(1).max(64) });

export const meRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, { db, env }) => {
  app.addHook("preHandler", app.requireSession);

  async function loadMe(id: string) {
    let [p] = await db.select().from(profile).where(eq(profile.userId, id));
    if (!p) {
      // Filet de sécurité : le profil est normalement créé à l'inscription.
      await db.insert(profile).values({ userId: id }).onConflictDoNothing();
      [p] = await db.select().from(profile).where(eq(profile.userId, id));
    }
    const [u] = await db.select().from(user).where(eq(user.id, id));
    const [counts] = await db.execute<{ recipes: number; stamps: number; followers: number; following: number; pending: number }>(sql`
      select
        (select count(*)::int from recipe r where r.author_id = ${id} and r.status = 'published') as recipes,
        (select count(distinct s.recipe_id)::int from stamp s where s.user_id = ${id} and s.hidden_at is null) as stamps,
        (select count(*)::int from follow f where f.followee_id = ${id} and f.status = 'accepted') as followers,
        (select count(*)::int from follow f where f.follower_id = ${id} and f.status = 'accepted') as following,
        (select count(*)::int from follow f where f.followee_id = ${id} and f.status = 'pending') as pending
    `);
    if (!u || !p) throw notFound();
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      username: u.username,
      image: toSummary(u, env).image,
      role: u.role,
      profile: { bio: p.bio, city: p.city, isPrivate: p.isPrivate, onboarded: Boolean(p.onboardedAt) },
      preferences: {
        diets: p.diets,
        allergies: p.allergies,
        cravings: p.cravings,
        pantryStaples: p.pantryStaples,
        notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS, ...p.notificationPrefs },
      },
      counts: {
        recipes: counts?.recipes ?? 0,
        stamps: counts?.stamps ?? 0,
        followers: counts?.followers ?? 0,
        following: counts?.following ?? 0,
        pendingRequests: counts?.pending ?? 0,
      },
    };
  }

  app.get("/me", { schema: { response: { 200: meSchema } } }, (request) => loadMe(viewerId(request)));

  /** Modifier mon profil. Seuls ces champs sont acceptés : ni rôle, ni email, ni compteurs (faille 2 de l'audit). */
  app.patch("/me", { schema: { body: profileUpdateSchema, response: { 200: meSchema } } }, async (request) => {
    const id = viewerId(request);
    const { name, username, avatarKey, bio, city, isPrivate } = request.body;

    if (avatarKey) await assertOwnUploads(db, id, [avatarKey]);
    if (username !== undefined) {
      const [taken] = await db
        .select({ id: user.id })
        .from(user)
        .where(and(eq(user.username, username), sql`${user.id} <> ${id}`));
      if (taken) throw new HttpError(409, "USERNAME_TAKEN", "Ce pseudo est déjà pris.");
    }

    await db.transaction(async (tx) => {
      const userPatch = {
        ...(name !== undefined && { name }),
        ...(username !== undefined && { username, displayUsername: username }),
        ...(avatarKey !== undefined && { image: avatarKey }),
      };
      if (Object.keys(userPatch).length) await tx.update(user).set(userPatch).where(eq(user.id, id));

      const profilePatch = {
        ...(bio !== undefined && { bio }),
        ...(city !== undefined && { city }),
        ...(isPrivate !== undefined && { isPrivate }),
      };
      if (Object.keys(profilePatch).length) await tx.update(profile).set(profilePatch).where(eq(profile.userId, id));
      // Repasser en public accepte les demandes en attente.
      if (isPrivate === false)
        await tx
          .update(follow)
          .set({ status: "accepted" })
          .where(and(eq(follow.followeeId, id), eq(follow.status, "pending")));
    });
    return loadMe(id);
  });

  app.patch("/me/preferences", { schema: { body: preferencesUpdateSchema, response: { 200: meSchema } } }, async (request) => {
    const id = viewerId(request);
    const { notificationPrefs, ...rest } = request.body;
    const [current] = await db.select({ prefs: profile.notificationPrefs }).from(profile).where(eq(profile.userId, id));
    await db
      .update(profile)
      .set({
        ...rest,
        ...(rest.pantryStaples && { pantryStaples: [...new Set(rest.pantryStaples.map((s) => s.toLowerCase()))] }),
        ...(notificationPrefs && { notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS, ...current?.prefs, ...notificationPrefs } }),
      })
      .where(eq(profile.userId, id));
    return loadMe(id);
  });

  /** Fin de l'onboarding (régimes, allergies, envies) : on peut tout passer, les listes vides sont acceptées. */
  app.post("/me/onboarding", { schema: { body: onboardingSchema, response: { 200: meSchema } } }, async (request) => {
    const id = viewerId(request);
    await db
      .update(profile)
      .set({ ...request.body, onboardedAt: new Date() })
      .where(eq(profile.userId, id));
    return loadMe(id);
  });

  /* ───────────── Mon carnet ───────────── */

  app.get("/me/recipes", { schema: { querystring: myRecipesQuerySchema, response: { 200: page(recipeCardSchema) } } }, async (request) => {
    const id = viewerId(request);
    const { limit, cursor, status } = request.query;
    const c = decodeCursor(cursor, isTimeCursor);
    const where = sql`${recipe.authorId} = ${id}
        ${status ? sql`and ${recipe.status} = ${status}` : sql``}
        ${c ? sql`and (${recipe.updatedAt}, ${recipe.id}) < (${c.t}::timestamptz, ${c.id}::uuid)` : sql``}`;
    const rows = await selectCards(db, where, [desc(recipe.updatedAt), desc(recipe.id)], limit + 1);
    const { items, nextCursor } = paginate(rows, limit, (r) => ({ t: iso(r.updatedAt), id: r.id }));
    return { items: items.map((r) => toCard(r, env)), nextCursor };
  });

  /** Tamponnées : les recettes que j'ai faites, avec mon compteur « fait n fois ». */
  app.get("/me/stamps", { schema: { querystring: pageQuerySchema, response: { 200: page(myStampedSchema) } } }, async (request) => {
    const id = viewerId(request);
    const { limit, cursor } = request.query;
    const c = decodeCursor(cursor, isTimeCursor);
    const mine = sql`(select s.recipe_id, count(*)::int as n, max(s.created_at) as last_at,
        (array_agg(s.rating order by s.created_at desc) filter (where s.rating is not null))[1] as last_rating
      from stamp s where s.user_id = ${id} group by s.recipe_id)`;
    const rows = await db
      .select({
        ...cardFields,
        stampCount: sql<number>`m.n`,
        lastAt: sql<string>`m.last_at`,
        lastRating: sql<number | null>`m.last_rating`,
      })
      .from(recipe)
      .innerJoin(user, eq(user.id, recipe.authorId))
      .innerJoin(sql`${mine} m`, sql`m.recipe_id = ${recipe.id}`)
      .where(sql`${listedRecipe(id)} ${c ? sql`and (m.last_at, ${recipe.id}) < (${c.t}::timestamptz, ${c.id}::uuid)` : sql``}`)
      .orderBy(sql`m.last_at desc`, desc(recipe.id))
      .limit(limit + 1);
    const { items, nextCursor } = paginate(rows, limit, (r) => ({ t: iso(r.lastAt), id: r.id }));
    return {
      items: items.map((r) => ({
        recipe: toCard(r, env),
        stampCount: r.stampCount,
        lastStampedAt: iso(r.lastAt),
        lastRating: r.lastRating,
      })),
      nextCursor,
    };
  });

  /** Favoris : recettes enregistrées, tant qu'elles me restent visibles. */
  app.get("/me/saved", { schema: { querystring: pageQuerySchema, response: { 200: page(recipeCardSchema) } } }, async (request) => {
    const id = viewerId(request);
    const { limit, cursor } = request.query;
    const c = decodeCursor(cursor, isTimeCursor);
    const rows = await db
      .select({ ...cardFields, savedAt: savedRecipe.createdAt })
      .from(savedRecipe)
      .innerJoin(recipe, eq(recipe.id, savedRecipe.recipeId))
      .innerJoin(user, eq(user.id, recipe.authorId))
      .where(
        sql`${savedRecipe.userId} = ${id} and ${listedRecipe(id)}
          ${c ? sql`and (${savedRecipe.createdAt}, ${recipe.id}) < (${c.t}::timestamptz, ${c.id}::uuid)` : sql``}`,
      )
      .orderBy(desc(savedRecipe.createdAt), desc(recipe.id))
      .limit(limit + 1);
    const { items, nextCursor } = paginate(rows, limit, (r) => ({ t: iso(r.savedAt), id: r.id }));
    return { items: items.map((r) => toCard(r, env)), nextCursor };
  });

  /* ───────────── Abonnés ───────────── */

  app.get(
    "/me/follow-requests",
    { schema: { querystring: pageQuerySchema, response: { 200: page(userSummarySchema) } } },
    async (request) => {
      const id = viewerId(request);
      const rows = await db
        .select(summaryFields)
        .from(follow)
        .innerJoin(user, eq(user.id, follow.followerId))
        .where(and(eq(follow.followeeId, id), eq(follow.status, "pending")))
        .orderBy(desc(follow.createdAt))
        .limit(request.query.limit);
      return { items: rows.map((r) => toSummary(r, env)), nextCursor: null };
    },
  );

  app.post("/me/follow-requests/:userId/accept", { schema: { params: userIdParam, response: { 200: okSchema } } }, async (request) => {
    const id = viewerId(request);
    const updated = await db
      .update(follow)
      .set({ status: "accepted" })
      .where(and(eq(follow.followeeId, id), eq(follow.followerId, request.params.userId), eq(follow.status, "pending")))
      .returning({ followerId: follow.followerId });
    if (!updated.length) throw notFound("Demande introuvable.");
    return { ok: true as const };
  });

  /** Refuser une demande ou retirer un abonné. */
  app.delete("/me/followers/:userId", { schema: { params: userIdParam, response: { 200: okSchema } } }, async (request) => {
    await db.delete(follow).where(and(eq(follow.followeeId, viewerId(request)), eq(follow.followerId, request.params.userId)));
    return { ok: true as const };
  });

  app.get("/me/blocks", { schema: { response: { 200: z.object({ items: z.array(personSchema) }) } } }, async (request) => {
    const rows = await db
      .select({ ...summaryFields, bio: profile.bio })
      .from(block)
      .innerJoin(user, eq(user.id, block.blockedId))
      .leftJoin(profile, eq(profile.userId, user.id))
      .where(eq(block.blockerId, viewerId(request)))
      .orderBy(desc(block.createdAt));
    return { items: rows.map((r) => ({ ...toSummary(r, env), bio: r.bio, following: "none" as const })) };
  });

  /* ───────────── Notifications push ───────────── */

  app.post("/me/push-tokens", { schema: { body: pushTokenInputSchema, response: { 200: okSchema } } }, async (request) => {
    const id = viewerId(request);
    // Un jeton appartient à un seul appareil : s'il change de compte, il suit le dernier connecté.
    await db
      .insert(pushToken)
      .values({ userId: id, token: request.body.token, platform: request.body.platform })
      .onConflictDoUpdate({ target: pushToken.token, set: { userId: id, platform: request.body.platform, lastSeenAt: new Date() } });
    return { ok: true as const };
  });

  app.delete(
    "/me/push-tokens",
    { schema: { body: pushTokenInputSchema.pick({ token: true }), response: { 200: okSchema } } },
    async (request) => {
      await db.delete(pushToken).where(and(eq(pushToken.userId, viewerId(request)), eq(pushToken.token, request.body.token)));
      return { ok: true as const };
    },
  );
};
