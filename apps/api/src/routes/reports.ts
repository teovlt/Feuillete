import { AUTO_HIDE_REPORT_THRESHOLD, okSchema, reportInputSchema, type ReportTarget } from "@feuillete/shared";
import { and, eq, isNull, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { type Db } from "../db/client";
import { comment, recipe, report, stamp, user } from "../db/schema";
import { HttpError } from "../lib/errors";
import { notFound, requireVisibleRecipe } from "../services/access";
import { refreshRecipeStats } from "../services/recipes";
import { type RouteOptions, viewerId, writeLimit } from "./_shared";

const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/** Le contenu signalé doit exister, m'être visible et ne pas être le mien. Renvoie son auteur. */
async function resolveTarget(db: Db, me: string, type: ReportTarget, id: string): Promise<{ recipeId: string | null }> {
  if (type === "user") {
    const [u] = await db.select({ id: user.id }).from(user).where(eq(user.id, id));
    if (!u) throw notFound("Compte introuvable.");
    if (u.id === me) throw new HttpError(400, "SELF_REPORT", "Tu ne peux pas te signaler toi-même.");
    return { recipeId: null };
  }
  if (!isUuid(id)) throw notFound();
  if (type === "recipe") {
    const r = await requireVisibleRecipe(db, me, id);
    if (r.authorId === me) throw new HttpError(400, "SELF_REPORT", "Tu ne peux pas signaler ta propre recette.");
    return { recipeId: r.id };
  }
  const table = type === "comment" ? comment : stamp;
  const owner = type === "comment" ? comment.authorId : stamp.userId;
  const [row] = await db.select({ recipeId: table.recipeId, owner }).from(table).where(eq(table.id, id));
  if (!row) throw notFound();
  await requireVisibleRecipe(db, me, row.recipeId);
  if (row.owner === me) throw new HttpError(400, "SELF_REPORT", "Tu ne peux pas signaler ton propre contenu.");
  return { recipeId: row.recipeId };
}

/** Masque un contenu (décision ou seuil de signalements atteint) et met à jour les compteurs de la recette. */
export async function setHidden(db: Db, type: ReportTarget, id: string, hidden: boolean, recipeId: string | null) {
  const hiddenAt = hidden ? new Date() : null;
  if (type === "recipe") await db.update(recipe).set({ hiddenAt }).where(eq(recipe.id, id));
  if (type === "comment") await db.update(comment).set({ hiddenAt }).where(eq(comment.id, id));
  if (type === "stamp") await db.update(stamp).set({ hiddenAt }).where(eq(stamp.id, id));
  if (recipeId && type !== "recipe") await refreshRecipeStats(db, recipeId);
}

export const reportRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, { db }) => {
  app.addHook("preHandler", app.requireSession);

  /**
   * Signaler une recette, un commentaire, un tampon (avis, photo) ou un profil. La réponse est toujours la même :
   * rien ne révèle qui a signalé ni combien de signalements existent (docs/SPEC.md §8, faille 5 de l'audit).
   * À 3 signalements de comptes distincts, le contenu est masqué en attendant la modération.
   */
  app.post(
    "/reports",
    { config: writeLimit(10), schema: { body: reportInputSchema, response: { 202: okSchema } } },
    async (request, reply) => {
      const me = viewerId(request);
      const { targetType, targetId, reason, details } = request.body;
      const { recipeId } = await resolveTarget(db, me, targetType, targetId);
      await db.insert(report).values({ reporterId: me, targetType, targetId, reason, details }).onConflictDoNothing();

      if (targetType !== "user") {
        const [{ n } = { n: 0 }] = await db
          .select({ n: sql<number>`count(distinct ${report.reporterId})::int` })
          .from(report)
          .where(and(eq(report.targetType, targetType), eq(report.targetId, targetId), eq(report.status, "open")));
        if (n >= AUTO_HIDE_REPORT_THRESHOLD) {
          const table = targetType === "recipe" ? recipe : targetType === "comment" ? comment : stamp;
          const [current] = await db
            .select({ id: table.id })
            .from(table)
            .where(and(eq(table.id, targetId), isNull(table.hiddenAt)));
          if (current) await setHidden(db, targetType, targetId, true, recipeId);
        }
      }
      return reply.status(202).send({ ok: true as const });
    },
  );
};
