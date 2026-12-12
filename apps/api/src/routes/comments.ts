import { commentEditSchema, commentInputSchema, commentSchema, idParamSchema, okSchema, page, pageQuerySchema } from "@feuillete/shared";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { comment, recipe, user } from "../db/schema";
import { HttpError } from "../lib/errors";
import { decodeCursor, iso, isTimeCursor, paginate } from "../lib/pagination";
import { blockedBetween, forbidden, isBanned, notFound, requireVisibleRecipe } from "../services/access";
import { notify } from "../services/notifications";
import { refreshRecipeStats } from "../services/recipes";
import { isAdmin, type RouteOptions, summaryFields, toSummary, viewerId, writeLimit } from "./_shared";

export const commentRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, deps) => {
  const { db, env } = deps;
  app.addHook("preHandler", app.requireSession);

  /** Commentaires d'une recette visible : racines paginées, réponses incluses (un seul niveau). */
  app.get(
    "/recipes/:id/comments",
    { schema: { params: idParamSchema, querystring: pageQuerySchema, response: { 200: page(commentSchema) } } },
    async (request) => {
      const me = viewerId(request);
      const r = await requireVisibleRecipe(db, me, request.params.id);
      const { limit, cursor } = request.query;
      const c = decodeCursor(cursor, isTimeCursor);
      const visible = sql`${comment.hiddenAt} is null and not ${blockedBetween(me, comment.authorId)} and not ${isBanned(comment.authorId)}`;
      const roots = await db
        .select({ c: comment, author: summaryFields })
        .from(comment)
        .innerJoin(user, eq(user.id, comment.authorId))
        .where(
          sql`${comment.recipeId} = ${r.id} and ${comment.parentId} is null and ${visible}
            ${c ? sql`and (${comment.createdAt}, ${comment.id}) > (${c.t}::timestamptz, ${c.id}::uuid)` : sql``}`,
        )
        .orderBy(asc(comment.createdAt), asc(comment.id))
        .limit(limit + 1);
      const { items, nextCursor } = paginate(roots, limit, (row) => ({ t: iso(row.c.createdAt), id: row.c.id }));
      const replies = items.length
        ? await db
            .select({ c: comment, author: summaryFields })
            .from(comment)
            .innerJoin(user, eq(user.id, comment.authorId))
            .where(
              sql`${inArray(
                comment.parentId,
                items.map((i) => i.c.id),
              )} and ${visible}`,
            )
            .orderBy(asc(comment.createdAt))
        : [];

      const shape = (row: (typeof roots)[number]) => ({
        id: row.c.id,
        recipeId: row.c.recipeId,
        parentId: row.c.parentId,
        author: toSummary(row.author, env),
        body: row.c.body,
        edited: row.c.editedAt !== null,
        createdAt: iso(row.c.createdAt),
        canDelete: row.c.authorId === me || r.authorId === me || isAdmin(request),
      });
      return {
        items: items.map((row) => ({ ...shape(row), replies: replies.filter((rep) => rep.c.parentId === row.c.id).map(shape) })),
        nextCursor,
      };
    },
  );

  /** Commenter ou répondre. Une réponse à une réponse est rattachée à son commentaire racine. */
  app.post(
    "/recipes/:id/comments",
    { config: writeLimit(20), schema: { params: idParamSchema, body: commentInputSchema, response: { 201: commentSchema } } },
    async (request, reply) => {
      const me = viewerId(request);
      const r = await requireVisibleRecipe(db, me, request.params.id);
      if (r.status !== "published") throw new HttpError(400, "NOT_PUBLISHED", "Cette recette n'est pas encore publiée.");

      let parent: { id: string; authorId: string } | null = null;
      if (request.body.parentId) {
        const [p] = await db
          .select({
            id: comment.id,
            parentId: comment.parentId,
            authorId: comment.authorId,
            recipeId: comment.recipeId,
            hiddenAt: comment.hiddenAt,
          })
          .from(comment)
          .where(eq(comment.id, request.body.parentId));
        if (!p || p.recipeId !== r.id || p.hiddenAt) throw notFound("Commentaire introuvable.");
        parent = p.parentId ? { id: p.parentId, authorId: p.authorId } : { id: p.id, authorId: p.authorId };
      }

      const [created] = await db.transaction(async (tx) => {
        const rows = await tx
          .insert(comment)
          .values({ recipeId: r.id, authorId: me, parentId: parent?.id ?? null, body: request.body.body })
          .returning();
        await refreshRecipeStats(tx, r.id);
        return rows;
      });
      if (!created) throw new Error("Commentaire non créé");

      if (parent) await notify(deps, { userId: parent.authorId, actorId: me, type: "reply", recipeId: r.id, commentId: created.id });
      if (!parent || parent.authorId !== r.authorId)
        await notify(deps, { userId: r.authorId, actorId: me, type: "comment", recipeId: r.id, commentId: created.id });

      const [author] = await db.select(summaryFields).from(user).where(eq(user.id, me));
      return reply.status(201).send({
        id: created.id,
        recipeId: r.id,
        parentId: created.parentId,
        author: toSummary(author!, env),
        body: created.body,
        edited: false,
        createdAt: iso(created.createdAt),
        canDelete: true,
        replies: [],
      });
    },
  );

  app.patch(
    "/comments/:id",
    { schema: { params: idParamSchema, body: commentEditSchema, response: { 200: okSchema } } },
    async (request) => {
      const [c] = await db.select({ authorId: comment.authorId }).from(comment).where(eq(comment.id, request.params.id));
      if (!c) throw notFound("Commentaire introuvable.");
      if (c.authorId !== viewerId(request)) throw forbidden("Seul l'auteur peut modifier ce commentaire.");
      await db.update(comment).set({ body: request.body.body, editedAt: new Date() }).where(eq(comment.id, request.params.id));
      return { ok: true as const };
    },
  );

  /** Supprimer : l'auteur du commentaire, l'auteur de la recette ou un modérateur. */
  app.delete("/comments/:id", { schema: { params: idParamSchema, response: { 200: okSchema } } }, async (request) => {
    const me = viewerId(request);
    const [c] = await db
      .select({ authorId: comment.authorId, recipeId: comment.recipeId, recipeAuthor: recipe.authorId })
      .from(comment)
      .innerJoin(recipe, eq(recipe.id, comment.recipeId))
      .where(eq(comment.id, request.params.id));
    if (!c) throw notFound("Commentaire introuvable.");
    if (c.authorId !== me && c.recipeAuthor !== me && !isAdmin(request)) throw forbidden();
    await db.transaction(async (tx) => {
      await tx.delete(comment).where(eq(comment.id, request.params.id));
      await refreshRecipeStats(tx, c.recipeId);
    });
    return { ok: true as const };
  });
};
