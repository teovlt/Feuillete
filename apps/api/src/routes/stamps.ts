import {
  idParamSchema,
  LIMITS,
  okSchema,
  page,
  pageQuerySchema,
  stampInputSchema,
  stampResultSchema,
  stampSchema,
} from "@feuillete/shared";
import { and, desc, eq, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { stamp, user } from "../db/schema";
import { mediaUrl } from "../deps";
import { HttpError } from "../lib/errors";
import { decodeCursor, iso, isTimeCursor, paginate } from "../lib/pagination";
import { blockedBetween, forbidden, isBanned, notFound, requireVisibleRecipe } from "../services/access";
import { notify } from "../services/notifications";
import { assertOwnUploads, refreshRecipeStats } from "../services/recipes";
import { isAdmin, type RouteOptions, summaryFields, toSummary, viewerId, writeLimit } from "./_shared";

export const stampRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, deps) => {
  const { db, env } = deps;
  app.addHook("preHandler", app.requireSession);

  /**
   * « Je l'ai fait » : la note n'existe qu'avec un tampon ; l'auteur ne peut ni tamponner ni noter sa recette ;
   * on peut recommencer (la dernière note compte, le compteur « fait n fois » augmente). docs/SPEC.md §8.
   */
  app.post(
    "/recipes/:id/stamps",
    { config: writeLimit(20), schema: { params: idParamSchema, body: stampInputSchema, response: { 201: stampResultSchema } } },
    async (request, reply) => {
      const me = viewerId(request);
      const r = await requireVisibleRecipe(db, me, request.params.id);
      if (r.status !== "published") throw new HttpError(400, "NOT_PUBLISHED", "Cette recette n'est pas encore publiée.");
      if (r.authorId === me) throw forbidden("Tu ne peux pas tamponner ta propre recette.");
      await assertOwnUploads(db, me, [request.body.photoKey]);

      const [created] = await db.transaction(async (tx) => {
        const rows = await tx
          .insert(stamp)
          .values({ recipeId: r.id, userId: me, ...request.body })
          .returning();
        await refreshRecipeStats(tx, r.id);
        return rows;
      });
      if (!created) throw new Error("Tampon non créé");
      const [{ n } = { n: 0 }] = await db
        .select({ n: sql<number>`count(*)::int` })
        .from(stamp)
        .where(and(eq(stamp.userId, me), eq(stamp.recipeId, r.id)));
      if (request.body.notifyAuthor) await notify(deps, { userId: r.authorId, actorId: me, type: "stamp", recipeId: r.id });

      const [author] = await db.select(summaryFields).from(user).where(eq(user.id, me));
      return reply.status(201).send({
        stamp: {
          id: created.id,
          recipeId: r.id,
          user: toSummary(author!, env),
          rating: created.rating,
          comment: created.comment,
          tip: created.tip,
          photo: mediaUrl(env, created.photoKey),
          createdAt: iso(created.createdAt),
        },
        stampCount: n,
        coffeeStain: n >= LIMITS.stampHeavyUseThreshold,
      });
    },
  );

  /** Les tampons d'une recette (photos et avis « Je l'ai fait »), hors comptes bloqués et tampons masqués. */
  app.get(
    "/recipes/:id/stamps",
    { schema: { params: idParamSchema, querystring: pageQuerySchema, response: { 200: page(stampSchema) } } },
    async (request) => {
      const me = viewerId(request);
      await requireVisibleRecipe(db, me, request.params.id);
      const { limit, cursor } = request.query;
      const c = decodeCursor(cursor, isTimeCursor);
      const rows = await db
        .select({ s: stamp, author: summaryFields })
        .from(stamp)
        .innerJoin(user, eq(user.id, stamp.userId))
        .where(
          sql`${stamp.recipeId} = ${request.params.id} and ${stamp.hiddenAt} is null
            and not ${blockedBetween(me, stamp.userId)} and not ${isBanned(stamp.userId)}
            ${c ? sql`and (${stamp.createdAt}, ${stamp.id}) < (${c.t}::timestamptz, ${c.id}::uuid)` : sql``}`,
        )
        .orderBy(desc(stamp.createdAt), desc(stamp.id))
        .limit(limit + 1);
      const { items, nextCursor } = paginate(rows, limit, (r) => ({ t: iso(r.s.createdAt), id: r.s.id }));
      return {
        items: items.map(({ s, author }) => ({
          id: s.id,
          recipeId: s.recipeId,
          user: toSummary(author, env),
          rating: s.rating,
          comment: s.comment,
          tip: s.tip,
          photo: mediaUrl(env, s.photoKey),
          createdAt: iso(s.createdAt),
        })),
        nextCursor,
      };
    },
  );

  app.delete("/stamps/:id", { schema: { params: idParamSchema, response: { 200: okSchema } } }, async (request) => {
    const me = viewerId(request);
    const [s] = await db.select({ userId: stamp.userId, recipeId: stamp.recipeId }).from(stamp).where(eq(stamp.id, request.params.id));
    if (!s) throw notFound("Tampon introuvable.");
    if (s.userId !== me && !isAdmin(request)) throw forbidden();
    await db.transaction(async (tx) => {
      await tx.delete(stamp).where(eq(stamp.id, request.params.id));
      await refreshRecipeStats(tx, s.recipeId);
    });
    return { ok: true as const };
  });
};
