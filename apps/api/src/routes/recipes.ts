import {
  fridgeInputSchema,
  fridgeResultSchema,
  idParamSchema,
  ingredientKey,
  okSchema,
  page,
  recipeCardSchema,
  recipeCreateSchema,
  recipeDetailSchema,
  recipeDraftSchema,
  type RecipeDraftInput,
  recipeInputSchema,
  recipeSearchQuerySchema,
  searchTerms,
} from "@feuillete/shared";
import { and, asc, desc, eq, inArray, type SQL, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import {
  ingredient,
  notebook,
  notebookRecipe,
  profile,
  recipe,
  recipeIngredient,
  recipePhoto,
  recipeStep,
  savedRecipe,
  stamp,
  upload,
  user,
} from "../db/schema";
import { mediaUrl, shareBase } from "../deps";
import { HttpError } from "../lib/errors";
import { decodeCursor, iso, isOffsetCursor, paginate } from "../lib/pagination";
import { forbidden, listedRecipe, notFound, requireVisibleRecipe, visibleRecipe } from "../services/access";
import { cardFields, currentMonth, selectCards, toCard, writeRecipe } from "../services/recipes";
import { followingStatus, isAdmin, type RouteOptions, viewerId } from "./_shared";

/** Violation d'unicité Postgres (23505), que l'erreur vienne du pilote ou qu'elle soit enveloppée par Drizzle. */
function isUniqueViolation(error: unknown): boolean {
  for (let e: unknown = error, depth = 0; e && depth < 4; e = (e as { cause?: unknown }).cause, depth++) {
    if ((e as { code?: unknown }).code === "23505") return true;
  }
  return false;
}

const monthQuery = z.object({
  month: z.coerce.number().int().min(1).max(12).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().max(200).optional(),
});

export const recipeRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, { db, env, storage }) => {
  app.addHook("preHandler", app.requireSession);

  /** La fiche complète, avec mon état (enregistrée, fait n fois, tache de café, carnets). 404 si elle m'est invisible. */
  async function loadDetail(me: string, id: string) {
    const [row] = await db
      .select({
        ...cardFields,
        prepMinutes: recipe.prepMinutes,
        cookMinutes: recipe.cookMinutes,
        servings: recipe.servings,
        tip: recipe.tip,
        allergens: recipe.allergens,
        commentCount: recipe.commentCount,
      })
      .from(recipe)
      .innerJoin(user, eq(user.id, recipe.authorId))
      .where(sql`${recipe.id} = ${id} and ${visibleRecipe(me)}`)
      .limit(1);
    if (!row) throw notFound("Recette introuvable.");

    const [photos, ingredients, steps, viewer, notebooks] = await Promise.all([
      db.select().from(recipePhoto).where(eq(recipePhoto.recipeId, id)).orderBy(asc(recipePhoto.position)),
      db
        .select({ line: recipeIngredient, aisle: ingredient.aisle })
        .from(recipeIngredient)
        .leftJoin(ingredient, eq(ingredient.id, recipeIngredient.ingredientId))
        .where(eq(recipeIngredient.recipeId, id))
        .orderBy(asc(recipeIngredient.position)),
      db.select().from(recipeStep).where(eq(recipeStep.recipeId, id)).orderBy(asc(recipeStep.position)),
      db.execute<{ saved: boolean; n: number; last_rating: number | null; following: "none" | "pending" | "accepted" }>(sql`
        select exists (select 1 from saved_recipe sr where sr.user_id = ${me} and sr.recipe_id = ${id}) as saved,
          ${followingStatus(me, row.authorId)} as following,
          (select count(*)::int from stamp s where s.user_id = ${me} and s.recipe_id = ${id}) as n,
          (select s.rating from stamp s where s.user_id = ${me} and s.recipe_id = ${id} and s.rating is not null order by s.created_at desc limit 1) as last_rating
      `),
      db
        .select({ id: notebook.id })
        .from(notebookRecipe)
        .innerJoin(notebook, eq(notebook.id, notebookRecipe.notebookId))
        .where(and(eq(notebook.ownerId, me), eq(notebookRecipe.recipeId, id))),
    ]);
    const v = viewer[0] ?? { saved: false, n: 0, last_rating: null, following: "none" as const };

    return {
      ...toCard(row, env),
      prepMinutes: row.prepMinutes,
      cookMinutes: row.cookMinutes,
      servings: row.servings,
      tip: row.tip,
      seasonMonths: row.seasonMonths,
      allergens: row.allergens,
      commentCount: row.commentCount,
      photos: photos.map((p) => ({ key: p.storageKey, url: mediaUrl(env, p.storageKey)!, width: p.width, height: p.height })),
      ingredients: ingredients.map(({ line, aisle }) => ({
        id: line.id,
        ingredientId: line.ingredientId,
        name: line.name,
        quantity: line.quantity,
        unit: line.unit,
        note: line.note,
        group: line.groupLabel,
        isMain: line.isMain,
        aisle: aisle ?? "misc",
      })),
      steps: steps.map((s) => ({
        id: s.id,
        text: s.text,
        timerSeconds: s.timerSeconds,
        photoKey: s.photoKey,
        photo: mediaUrl(env, s.photoKey),
      })),
      viewer: {
        isAuthor: row.authorId === me,
        saved: v.saved,
        stampCount: v.n,
        lastRating: v.last_rating,
        coffeeStain: v.n >= 5,
        notebookIds: notebooks.map((n) => n.id),
        followingAuthor: v.following,
      },
      shareUrl: `${shareBase(env)}/r/${row.id}`,
      createdAt: iso(row.createdAt),
    };
  }

  /** Recette à moi, sinon 404 (invisible) ou 403 (visible mais pas à moi). */
  async function requireOwn(me: string, id: string, allowAdmin = false) {
    const [row] = await db.select({ authorId: recipe.authorId, status: recipe.status }).from(recipe).where(eq(recipe.id, id));
    if (!row) throw notFound("Recette introuvable.");
    if (row.authorId !== me && !allowAdmin) {
      await requireVisibleRecipe(db, me, id);
      throw forbidden("Seul l'auteur peut modifier cette recette.");
    }
    return row;
  }

  /** Une recette publiée qui est sauvegardée doit rester complète. */
  function validateFor(status: "draft" | "published", body: RecipeDraftInput) {
    if (status === "draft") return body;
    const strict = recipeInputSchema.safeParse(body);
    if (!strict.success) {
      // Le chemin de chaque manque (« steps », « ingredients.2.name ») permet à l'app d'afficher l'erreur sous le bon champ.
      const issues = strict.error.issues.map((i) => ({ path: i.path.map(String), message: i.message }));
      throw new HttpError(400, "RECIPE_INCOMPLETE", issues[0]?.message ?? "Recette incomplète.", issues);
    }
    return strict.data;
  }

  /* ───────────── Créer, modifier, publier, supprimer ───────────── */

  /**
   * Créer un brouillon. Avec un `id` choisi par l'app, la création est idempotente : la rejouer renvoie le
   * brouillon déjà créé (200) au lieu d'en créer un second ; un identifiant pris par quelqu'un d'autre est refusé.
   */
  app.post(
    "/recipes",
    { schema: { body: recipeCreateSchema, response: { 200: recipeDetailSchema, 201: recipeDetailSchema } } },
    async (request, reply) => {
      const me = viewerId(request);
      const { id: clientId, ...body } = request.body;
      const replay = async () => {
        if (!clientId) return null;
        const [row] = await db.select({ authorId: recipe.authorId }).from(recipe).where(eq(recipe.id, clientId));
        if (!row) return null;
        if (row.authorId !== me) throw new HttpError(409, "RECIPE_ID_TAKEN", "Cet identifiant de recette est déjà utilisé.");
        return reply.status(200).send(await loadDetail(me, clientId));
      };
      const existing = await replay();
      if (existing) return existing;
      let id: string;
      try {
        id = await writeRecipe(db, me, body, { status: "draft", newId: clientId });
      } catch (error) {
        // Deux envois simultanés du même brouillon : le second trouve la recette créée par le premier.
        if (clientId && isUniqueViolation(error)) {
          const raced = await replay();
          if (raced) return raced;
        }
        throw error;
      }
      return reply.status(201).send(await loadDetail(me, id));
    },
  );

  app.get("/recipes/:id", { schema: { params: idParamSchema, response: { 200: recipeDetailSchema } } }, (request) =>
    loadDetail(viewerId(request), request.params.id),
  );

  app.put(
    "/recipes/:id",
    { schema: { params: idParamSchema, body: recipeDraftSchema, response: { 200: recipeDetailSchema } } },
    async (request) => {
      const me = viewerId(request);
      const { status } = await requireOwn(me, request.params.id);
      await writeRecipe(db, me, validateFor(status, request.body), { recipeId: request.params.id });
      return loadDetail(me, request.params.id);
    },
  );

  app.post("/recipes/:id/publish", { schema: { params: idParamSchema, response: { 200: recipeDetailSchema } } }, async (request) => {
    const me = viewerId(request);
    const id = request.params.id;
    await requireOwn(me, id);
    const detail = await loadDetail(me, id);
    validateFor("published", {
      title: detail.title,
      prepMinutes: detail.prepMinutes,
      cookMinutes: detail.cookMinutes,
      servings: detail.servings,
      difficulty: detail.difficulty,
      budget: detail.budget as 1 | 2 | 3,
      dishType: detail.dishType,
      diets: detail.diets as RecipeDraftInput["diets"],
      visibility: detail.visibility,
      tip: detail.tip,
      photos: detail.photos.map((p) => p.key),
      ingredients: detail.ingredients.map((l) => ({
        ingredientId: l.ingredientId,
        name: l.name,
        quantity: l.quantity,
        unit: l.unit,
        note: l.note,
        group: l.group,
        isMain: l.isMain,
      })),
      steps: detail.steps.map((s) => ({ text: s.text, timerSeconds: s.timerSeconds, photoKey: s.photoKey })),
    });
    await db
      .update(recipe)
      .set({ status: "published", publishedAt: sql`coalesce(${recipe.publishedAt}, now())` })
      .where(eq(recipe.id, id));
    return loadDetail(me, id);
  });

  /** Supprimer : tampons, commentaires, favoris et notifications partent avec (cascade), puis les photos. */
  app.delete("/recipes/:id", { schema: { params: idParamSchema, response: { 200: okSchema } } }, async (request) => {
    const me = viewerId(request);
    const id = request.params.id;
    await requireOwn(me, id, isAdmin(request));
    const keys = [
      ...(await db.select({ k: recipePhoto.storageKey }).from(recipePhoto).where(eq(recipePhoto.recipeId, id))).map((r) => r.k),
      ...(await db.select({ k: recipeStep.photoKey }).from(recipeStep).where(eq(recipeStep.recipeId, id))).map((r) => r.k),
      ...(await db.select({ k: stamp.photoKey }).from(stamp).where(eq(stamp.recipeId, id))).map((r) => r.k),
    ].filter((k): k is string => Boolean(k));
    await db.delete(recipe).where(eq(recipe.id, id));
    if (keys.length) {
      await db.delete(upload).where(inArray(upload.key, keys));
      await Promise.all(keys.map((k) => storage.delete(k)));
    }
    return { ok: true as const };
  });

  /* ───────────── Enregistrer (marque-page) ───────────── */

  app.put("/recipes/:id/save", { schema: { params: idParamSchema, response: { 200: okSchema } } }, async (request) => {
    const me = viewerId(request);
    await requireVisibleRecipe(db, me, request.params.id);
    await db.insert(savedRecipe).values({ userId: me, recipeId: request.params.id }).onConflictDoNothing();
    return { ok: true as const };
  });

  app.delete("/recipes/:id/save", { schema: { params: idParamSchema, response: { 200: okSchema } } }, async (request) => {
    await db.delete(savedRecipe).where(and(eq(savedRecipe.userId, viewerId(request)), eq(savedRecipe.recipeId, request.params.id)));
    return { ok: true as const };
  });

  /* ───────────── Découvrir ───────────── */

  /** Recherche plein texte (titre, ingrédients, auteur) et filtres. Saisie traitée comme du texte, jamais comme une regex. */
  app.get(
    "/recipes/search",
    { schema: { querystring: recipeSearchQuerySchema, response: { 200: page(recipeCardSchema) } } },
    async (request) => {
      const me = viewerId(request);
      const q = request.query;
      const offset = decodeCursor(q.cursor, isOffsetCursor)?.o ?? 0;
      const terms = searchTerms(q.q ?? "").map(ingredientKey);
      const like = (t: string) => `%${t.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      const filters: SQL[] = [listedRecipe(me)];
      for (const t of terms)
        filters.push(
          sql`(${recipe.searchText} like ${like(t)} or ${user.username} like ${like(t)} or unaccent(lower(${user.name})) like ${like(t)})`,
        );
      if (q.maxMinutes) filters.push(sql`${recipe.totalMinutes} <= ${q.maxMinutes}`);
      if (q.budget) filters.push(sql`${recipe.budget} <= ${q.budget}`);
      if (q.difficulty) filters.push(sql`${recipe.difficulty} = ${q.difficulty}`);
      if (q.dishType) filters.push(sql`${recipe.dishType} = ${q.dishType}`);
      if (q.diets?.length) filters.push(sql`${recipe.diets} @> ${sql.param(q.diets)}::text[]`);
      if (q.excludeAllergens?.length) filters.push(sql`not (${recipe.allergens} && ${sql.param(q.excludeAllergens)}::text[])`);
      if (q.seasonal) filters.push(sql`${currentMonth()} = any(${recipe.seasonMonths})`);

      const joined = terms.join(" ");
      const order: Record<typeof q.sort, SQL[]> = {
        relevance: joined
          ? [sql`word_similarity(${joined}, ${recipe.searchText}) desc`, desc(recipe.stampersCount), desc(recipe.id)]
          : [desc(recipe.stampersCount), desc(recipe.publishedAt), desc(recipe.id)],
        recent: [desc(recipe.publishedAt), desc(recipe.id)],
        popular: [desc(recipe.stampersCount), sql`${recipe.ratingAvg} desc nulls last`, desc(recipe.id)],
        quickest: [asc(recipe.totalMinutes), desc(recipe.stampersCount), desc(recipe.id)],
      };
      const rows = await selectCards(db, sql.join(filters, sql` and `), order[q.sort], q.limit + 1, offset);
      const { items, nextCursor } = paginate(rows, q.limit, () => ({ o: offset + q.limit }));
      return { items: items.map((r) => toCard(r, env)), nextCursor };
    },
  );

  /**
   * Dans mon frigo (docs/SPEC.md §8) : recettes faisables avec ce que j'ai, triées par ingrédients manquants
   * puis par temps total. Mes ingrédients de base et les « à volonté » ne comptent jamais comme manquants.
   */
  app.post("/recipes/fridge", { schema: { body: fridgeInputSchema, response: { 200: fridgeResultSchema } } }, async (request) => {
    const me = viewerId(request);
    const have = [...new Set(request.body.have.map(ingredientKey).filter(Boolean))];
    const [p] = await db.select({ staples: profile.pantryStaples }).from(profile).where(eq(profile.userId, me));
    const staples = [...new Set((p?.staples ?? []).map(ingredientKey))];

    // Une ligne « huile d'olive » est couverte par « huile » ; « lardons fumés » par « lardons ».
    const covered = (list: string[]) =>
      sql`exists (select 1 from unnest(${sql.param(list)}::text[]) h(k) where line.k = h.k or line.k like h.k || ' %')`;
    const scored = await db.execute<{ id: string; missing_count: number; missing: string[] }>(sql`
      with line as (
        select ri.recipe_id, ri.position, ri.name, ri.unit, coalesce(i.key, lower(ri.name)) as k
        from recipe_ingredient ri left join ingredient i on i.id = ri.ingredient_id
      ), scored as (
        select line.recipe_id,
          count(*) filter (where ${covered(have)}) as matched,
          count(*) filter (where not ${covered(have)} and not ${covered(staples)} and line.unit is distinct from 'to_taste') as missing_count,
          (array_agg(line.name order by line.position) filter (where not ${covered(have)} and not ${covered(staples)} and line.unit is distinct from 'to_taste'))[1:3] as missing
        from line group by line.recipe_id
      )
      select recipe.id, scored.missing_count::int, coalesce(scored.missing, '{}') as missing
      from scored join recipe on recipe.id = scored.recipe_id
      where scored.matched > 0 and scored.missing_count <= ${request.body.maxMissing} and ${listedRecipe(me)}
      order by scored.missing_count, recipe.total_minutes, recipe.stampers_count desc
      limit 50
    `);
    if (!scored.length) return { items: [] };
    const cards = await selectCards(
      db,
      inArray(
        recipe.id,
        scored.map((s) => s.id),
      ),
      [asc(recipe.id)],
      50,
    );
    const byId = new Map(cards.map((c) => [c.id, c]));
    return {
      items: scored
        .filter((s) => byId.has(s.id))
        .map((s) => ({ recipe: toCard(byId.get(s.id)!, env), missingCount: s.missing_count, missing: s.missing })),
    };
  });

  /** Recettes de saison (mois courant par défaut), les plus tamponnées d'abord. */
  app.get("/recipes/seasonal", { schema: { querystring: monthQuery, response: { 200: page(recipeCardSchema) } } }, async (request) => {
    const me = viewerId(request);
    const { limit, cursor } = request.query;
    const month = request.query.month ?? currentMonth();
    const offset = decodeCursor(cursor, isOffsetCursor)?.o ?? 0;
    const rows = await selectCards(
      db,
      sql`${listedRecipe(me)} and ${month} = any(${recipe.seasonMonths})`,
      [desc(recipe.stampersCount), desc(recipe.publishedAt), desc(recipe.id)],
      limit + 1,
      offset,
    );
    const { items, nextCursor } = paginate(rows, limit, () => ({ o: offset + limit }));
    return { items: items.map((r) => toCard(r, env, month)), nextCursor };
  });

  /** Tendances : les plus tamponnées sur les 14 derniers jours. */
  app.get(
    "/recipes/trending",
    { schema: { querystring: monthQuery.omit({ month: true }), response: { 200: page(recipeCardSchema) } } },
    async (request) => {
      const me = viewerId(request);
      const { limit, cursor } = request.query;
      const offset = decodeCursor(cursor, isOffsetCursor)?.o ?? 0;
      const recent = sql`(select count(distinct s.user_id) from stamp s where s.recipe_id = "recipe"."id" and s.hidden_at is null and s.created_at > now() - interval '14 days')`;
      const rows = await selectCards(
        db,
        listedRecipe(me),
        [sql`${recent} desc`, desc(recipe.stampersCount), desc(recipe.id)],
        limit + 1,
        offset,
      );
      const { items, nextCursor } = paginate(rows, limit, () => ({ o: offset + limit }));
      return { items: items.map((r) => toCard(r, env)), nextCursor };
    },
  );
};
