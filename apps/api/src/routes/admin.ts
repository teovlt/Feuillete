import {
  adminDecisionSchema,
  adminIngredientSchema,
  adminIngredientUpdateSchema,
  adminReportSchema,
  idParamSchema,
  ingredientKey,
  okSchema,
  REPORT_STATUSES,
  REPORT_TARGETS,
  type ReportTarget,
} from "@feuillete/shared";
import { and, eq, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { comment, ingredient, recipe, report, stamp, user } from "../db/schema";
import { HttpError } from "../lib/errors";
import { iso } from "../lib/pagination";
import { forbidden, notFound } from "../services/access";
import { refreshRecipesUsing } from "../services/recipes";
import { isAdmin, type RouteOptions, summaryFields, toSummary } from "./_shared";
import { setHidden } from "./reports";

/**
 * Back-office (rôle admin uniquement) : signalements, masquage, référentiel d'ingrédients.
 * La suspension d'un compte passe par Better Auth : POST /api/auth/admin/ban-user (et unban-user).
 * Le rôle admin ne s'attribue qu'en ligne de commande (pnpm --filter @feuillete/api admin:grant <email>).
 */
export const adminRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, { db, env }) => {
  app.addHook("preHandler", app.requireSession);
  app.addHook("preHandler", async (request) => {
    if (!isAdmin(request)) throw forbidden("Réservé à l'équipe de modération.");
  });

  async function preview(type: ReportTarget, id: string) {
    const by = async (userId: string | null) => {
      if (!userId) return null;
      const [u] = await db.select(summaryFields).from(user).where(eq(user.id, userId));
      return u ? toSummary(u, env) : null;
    };
    if (type === "user") {
      const [u] = await db.select(summaryFields).from(user).where(eq(user.id, id));
      return {
        title: u ? `@${u.username ?? u.name}` : "Compte supprimé",
        excerpt: u?.name ?? null,
        author: u ? toSummary(u, env) : null,
        hidden: false,
        recipeId: null,
      };
    }
    if (type === "recipe") {
      const [r] = await db
        .select({ title: recipe.title, tip: recipe.tip, authorId: recipe.authorId, hiddenAt: recipe.hiddenAt })
        .from(recipe)
        .where(eq(recipe.id, id));
      return {
        title: r?.title ?? "Recette supprimée",
        excerpt: r?.tip ?? null,
        author: await by(r?.authorId ?? null),
        hidden: Boolean(r?.hiddenAt),
        recipeId: r ? id : null,
      };
    }
    if (type === "comment") {
      const [c] = await db
        .select({ body: comment.body, authorId: comment.authorId, hiddenAt: comment.hiddenAt, recipeId: comment.recipeId })
        .from(comment)
        .where(eq(comment.id, id));
      return {
        title: "Commentaire",
        excerpt: c?.body ?? null,
        author: await by(c?.authorId ?? null),
        hidden: Boolean(c?.hiddenAt),
        recipeId: c?.recipeId ?? null,
      };
    }
    const [s] = await db
      .select({
        comment: stamp.comment,
        userId: stamp.userId,
        hiddenAt: stamp.hiddenAt,
        recipeId: stamp.recipeId,
        photoKey: stamp.photoKey,
      })
      .from(stamp)
      .where(eq(stamp.id, id));
    return {
      title: s?.photoKey ? "Tampon avec photo" : "Tampon",
      excerpt: s?.comment ?? null,
      author: await by(s?.userId ?? null),
      hidden: Boolean(s?.hiddenAt),
      recipeId: s?.recipeId ?? null,
    };
  }

  /** Signalements regroupés par contenu, les plus signalés d'abord. Jamais l'identité des personnes qui signalent. */
  app.get(
    "/admin/reports",
    {
      schema: {
        querystring: z.object({ status: z.enum(REPORT_STATUSES).default("open") }),
        response: { 200: z.object({ items: z.array(adminReportSchema) }) },
      },
    },
    async (request) => {
      const groups = await db
        .select({
          targetType: report.targetType,
          targetId: report.targetId,
          count: sql<number>`count(*)::int`,
          reasons: sql<string[]>`array_agg(distinct ${report.reason}::text)`,
          details: sql<(string | null)[]>`array_agg(${report.details})`,
          first: sql<string>`min(${report.createdAt})`,
        })
        .from(report)
        .where(eq(report.status, request.query.status))
        .groupBy(report.targetType, report.targetId)
        .orderBy(sql`count(*) desc`, sql`min(${report.createdAt})`)
        .limit(100);
      const items = await Promise.all(
        groups.map(async (g) => {
          const p = await preview(g.targetType, g.targetId);
          return {
            targetType: g.targetType,
            targetId: g.targetId,
            status: request.query.status,
            reportCount: g.count,
            reasons: g.reasons as (typeof adminReportSchema)["_zod"]["output"]["reasons"],
            details: g.details.filter((d): d is string => Boolean(d)),
            hidden: p.hidden,
            preview: { title: p.title, excerpt: p.excerpt, author: p.author },
            firstReportedAt: iso(g.first),
          };
        }),
      );
      return { items };
    },
  );

  /** Décision : masquer (signalements traités), rétablir le contenu, ou classer sans suite (et rétablir). */
  app.post(
    "/admin/reports/:targetType/:targetId/decision",
    {
      schema: {
        params: z.object({ targetType: z.enum(REPORT_TARGETS), targetId: z.string().min(1).max(64) }),
        body: adminDecisionSchema,
        response: { 200: okSchema },
      },
    },
    async (request) => {
      const { targetType, targetId } = request.params;
      const { action } = request.body;
      const p = await preview(targetType, targetId);
      if (targetType === "user" && action === "hide") {
        throw new HttpError(400, "USE_BAN", "Pour un compte, utilise la suspension (POST /api/auth/admin/ban-user).");
      }
      if (targetType !== "user") await setHidden(db, targetType, targetId, action === "hide", p.recipeId);
      if (action !== "restore") {
        await db
          .update(report)
          .set({ status: action === "hide" ? "resolved" : "dismissed", resolvedBy: request.session!.user.id, resolvedAt: new Date() })
          .where(and(eq(report.targetType, targetType), eq(report.targetId, targetId), eq(report.status, "open")));
      }
      return { ok: true as const };
    },
  );

  /** Ingrédients proposés depuis les recettes (texte libre), à valider : rayon, saison, allergènes. */
  app.get(
    "/admin/ingredients",
    {
      schema: {
        querystring: z.object({ status: z.enum(["approved", "pending"]).default("pending") }),
        response: { 200: z.object({ items: z.array(adminIngredientSchema) }) },
      },
    },
    async (request) => {
      const rows = await db
        .select({
          id: ingredient.id,
          name: ingredient.name,
          plural: ingredient.plural,
          aisle: ingredient.aisle,
          status: ingredient.status,
          seasonMonths: ingredient.seasonMonths,
          allergens: ingredient.allergens,
          usageCount: sql<number>`(select count(*)::int from recipe_ingredient ri where ri.ingredient_id = "ingredient"."id")`,
        })
        .from(ingredient)
        .where(eq(ingredient.status, request.query.status))
        .orderBy(sql`(select count(*) from recipe_ingredient ri where ri.ingredient_id = "ingredient"."id") desc`, ingredient.name)
        .limit(200);
      return { items: rows };
    },
  );

  app.patch(
    "/admin/ingredients/:id",
    { schema: { params: idParamSchema, body: adminIngredientUpdateSchema, response: { 200: adminIngredientSchema } } },
    async (request) => {
      const { name, ...rest } = request.body;
      const patch = { ...rest, ...(name && { name: name.toLowerCase(), key: ingredientKey(name) }) };
      let updated;
      try {
        [updated] = await db.update(ingredient).set(patch).where(eq(ingredient.id, request.params.id)).returning();
      } catch {
        throw new HttpError(409, "INGREDIENT_EXISTS", "Un ingrédient porte déjà ce nom.");
      }
      if (!updated) throw notFound("Ingrédient introuvable.");
      await refreshRecipesUsing(db, [updated.id]);
      const [{ n } = { n: 0 }] = await db.execute<{ n: number }>(
        sql`select count(*)::int as n from recipe_ingredient where ingredient_id = ${updated.id}`,
      );
      return { ...updated, usageCount: n };
    },
  );
};
