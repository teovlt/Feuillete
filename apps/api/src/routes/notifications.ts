import { markReadSchema, notificationSchema, okSchema, page, pageQuerySchema } from "@feuillete/shared";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { notification, user } from "../db/schema";
import { mediaUrl } from "../deps";
import { decodeCursor, iso, isTimeCursor, paginate } from "../lib/pagination";
import { blockedBetween, visibleRecipe } from "../services/access";
import { notificationText } from "../services/notifications";
import { type RouteOptions, toSummary, viewerId } from "./_shared";

export const notificationRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, { db, env }) => {
  app.addHook("preHandler", app.requireSession);

  /** Mes notifications, avec l'auteur de l'action et la recette concernée (si elle m'est toujours visible). */
  app.get("/notifications", { schema: { querystring: pageQuerySchema, response: { 200: page(notificationSchema) } } }, async (request) => {
    const me = viewerId(request);
    const { limit, cursor } = request.query;
    const c = decodeCursor(cursor, isTimeCursor);
    const rows = await db
      .select({
        n: notification,
        actorName: user.name,
        actorUsername: user.username,
        actorImage: user.image,
        recipeTitle: sql<
          string | null
        >`(select recipe.title from recipe where recipe.id = "notification"."recipe_id" and ${visibleRecipe(me)})`,
        recipeCover: sql<
          string | null
        >`(select rp.storage_key from recipe_photo rp where rp.recipe_id = "notification"."recipe_id" order by rp.position limit 1)`,
      })
      .from(notification)
      .leftJoin(user, eq(user.id, notification.actorId))
      .where(
        sql`${notification.userId} = ${me} and (${notification.actorId} is null or not ${blockedBetween(me, notification.actorId)})
          ${c ? sql`and (${notification.createdAt}, ${notification.id}) < (${c.t}::timestamptz, ${c.id}::uuid)` : sql``}`,
      )
      .orderBy(desc(notification.createdAt), desc(notification.id))
      .limit(limit + 1);
    const { items, nextCursor } = paginate(rows, limit, (r) => ({ t: iso(r.n.createdAt), id: r.n.id }));
    return {
      items: items.map((r) => ({
        id: r.n.id,
        type: r.n.type,
        actor:
          r.n.actorId && r.actorName
            ? toSummary({ id: r.n.actorId, name: r.actorName, username: r.actorUsername, image: r.actorImage }, env)
            : null,
        recipe: r.n.recipeId && r.recipeTitle ? { id: r.n.recipeId, title: r.recipeTitle, cover: mediaUrl(env, r.recipeCover) } : null,
        commentId: r.n.commentId,
        text: notificationText(r.n.type, r.actorName, r.recipeTitle),
        read: r.n.readAt !== null,
        createdAt: iso(r.n.createdAt),
      })),
      nextCursor,
    };
  });

  app.get("/notifications/unread-count", { schema: { response: { 200: z.object({ count: z.number() }) } } }, async (request) => {
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notification)
      .where(and(eq(notification.userId, viewerId(request)), isNull(notification.readAt)));
    return { count: row?.count ?? 0 };
  });

  /** Marquer comme lues : certaines (ids) ou toutes. */
  app.post("/notifications/read", { schema: { body: markReadSchema, response: { 200: okSchema } } }, async (request) => {
    const me = viewerId(request);
    const { ids } = request.body;
    await db
      .update(notification)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notification.userId, me),
          isNull(notification.readAt),
          ...(ids ? [inArray(notification.id, ids.length ? ids : ["00000000-0000-0000-0000-000000000000"])] : []),
        ),
      );
    return { ok: true as const };
  });
};
