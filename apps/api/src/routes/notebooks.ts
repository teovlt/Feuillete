import { idParamSchema, notebookInputSchema, notebookSchema, okSchema, page, pageQuerySchema, recipeCardSchema } from "@feuillete/shared";
import { and, desc, eq, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { notebook, notebookRecipe, recipe, savedRecipe, user } from "../db/schema";
import { mediaUrl } from "../deps";
import { decodeCursor, iso, isTimeCursor, paginate } from "../lib/pagination";
import { listedRecipe, notFound, requireVisibleRecipe } from "../services/access";
import { cardFields, toCard } from "../services/recipes";
import { type RouteOptions, viewerId } from "./_shared";

const entryParams = z.object({ id: z.uuid(), recipeId: z.uuid() });

/** Carnets : collections nommées et privées (« Soirs de semaine », « Noël »). Les carnets partagés viendront en v1.1. */
export const notebookRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, { db, env }) => {
  app.addHook("preHandler", app.requireSession);

  async function requireOwnNotebook(me: string, id: string) {
    const [n] = await db
      .select()
      .from(notebook)
      .where(and(eq(notebook.id, id), eq(notebook.ownerId, me)));
    if (!n) throw notFound("Carnet introuvable.");
    return n;
  }

  async function shape(me: string, n: typeof notebook.$inferSelect) {
    const covers = await db.execute<{ key: string }>(sql`
      select (select rp.storage_key from recipe_photo rp where rp.recipe_id = recipe.id order by rp.position limit 1) as key
      from notebook_recipe nr join recipe on recipe.id = nr.recipe_id
      where nr.notebook_id = ${n.id} and ${listedRecipe(me)}
      order by nr.added_at desc limit 4
    `);
    const [{ count } = { count: 0 }] = await db.execute<{ count: number }>(sql`
      select count(*)::int as count from notebook_recipe nr join recipe on recipe.id = nr.recipe_id
      where nr.notebook_id = ${n.id} and ${listedRecipe(me)}
    `);
    return {
      id: n.id,
      name: n.name,
      recipeCount: count,
      covers: covers.map((c) => mediaUrl(env, c.key)).filter((u): u is string => Boolean(u)),
      createdAt: iso(n.createdAt),
    };
  }

  app.get("/me/notebooks", { schema: { response: { 200: z.object({ items: z.array(notebookSchema) }) } } }, async (request) => {
    const me = viewerId(request);
    const rows = await db.select().from(notebook).where(eq(notebook.ownerId, me)).orderBy(desc(notebook.updatedAt));
    return { items: await Promise.all(rows.map((n) => shape(me, n))) };
  });

  app.post("/me/notebooks", { schema: { body: notebookInputSchema, response: { 201: notebookSchema } } }, async (request, reply) => {
    const me = viewerId(request);
    const [n] = await db.insert(notebook).values({ ownerId: me, name: request.body.name }).returning();
    return reply.status(201).send(await shape(me, n!));
  });

  app.patch(
    "/notebooks/:id",
    { schema: { params: idParamSchema, body: notebookInputSchema, response: { 200: notebookSchema } } },
    async (request) => {
      const me = viewerId(request);
      await requireOwnNotebook(me, request.params.id);
      const [n] = await db.update(notebook).set({ name: request.body.name }).where(eq(notebook.id, request.params.id)).returning();
      return shape(me, n!);
    },
  );

  app.delete("/notebooks/:id", { schema: { params: idParamSchema, response: { 200: okSchema } } }, async (request) => {
    await requireOwnNotebook(viewerId(request), request.params.id);
    await db.delete(notebook).where(eq(notebook.id, request.params.id));
    return { ok: true as const };
  });

  app.get(
    "/notebooks/:id/recipes",
    { schema: { params: idParamSchema, querystring: pageQuerySchema, response: { 200: page(recipeCardSchema) } } },
    async (request) => {
      const me = viewerId(request);
      await requireOwnNotebook(me, request.params.id);
      const { limit, cursor } = request.query;
      const c = decodeCursor(cursor, isTimeCursor);
      const rows = await db
        .select({ ...cardFields, addedAt: notebookRecipe.addedAt })
        .from(notebookRecipe)
        .innerJoin(recipe, eq(recipe.id, notebookRecipe.recipeId))
        .innerJoin(user, eq(user.id, recipe.authorId))
        .where(
          sql`${notebookRecipe.notebookId} = ${request.params.id} and ${listedRecipe(me)}
            ${c ? sql`and (${notebookRecipe.addedAt}, ${recipe.id}) < (${c.t}::timestamptz, ${c.id}::uuid)` : sql``}`,
        )
        .orderBy(desc(notebookRecipe.addedAt), desc(recipe.id))
        .limit(limit + 1);
      const { items, nextCursor } = paginate(rows, limit, (r) => ({ t: iso(r.addedAt), id: r.id }));
      return { items: items.map((r) => toCard(r, env)), nextCursor };
    },
  );

  /** Ranger une recette dans un carnet l'enregistre aussi dans mes favoris. */
  app.put("/notebooks/:id/recipes/:recipeId", { schema: { params: entryParams, response: { 200: okSchema } } }, async (request) => {
    const me = viewerId(request);
    await requireOwnNotebook(me, request.params.id);
    await requireVisibleRecipe(db, me, request.params.recipeId);
    await db.transaction(async (tx) => {
      await tx.insert(notebookRecipe).values({ notebookId: request.params.id, recipeId: request.params.recipeId }).onConflictDoNothing();
      await tx.insert(savedRecipe).values({ userId: me, recipeId: request.params.recipeId }).onConflictDoNothing();
      await tx.update(notebook).set({ updatedAt: new Date() }).where(eq(notebook.id, request.params.id));
    });
    return { ok: true as const };
  });

  app.delete("/notebooks/:id/recipes/:recipeId", { schema: { params: entryParams, response: { 200: okSchema } } }, async (request) => {
    await requireOwnNotebook(viewerId(request), request.params.id);
    await db
      .delete(notebookRecipe)
      .where(and(eq(notebookRecipe.notebookId, request.params.id), eq(notebookRecipe.recipeId, request.params.recipeId)));
    return { ok: true as const };
  });
};
