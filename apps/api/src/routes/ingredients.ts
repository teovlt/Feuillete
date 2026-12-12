import { ingredientKey, ingredientSuggestionSchema, parsedLineSchema, parseIngredientLine, parseLinesInputSchema } from "@feuillete/shared";
import { inArray, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { ingredient } from "../db/schema";
import { type RouteOptions } from "./_shared";

export const ingredientRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, { db }) => {
  app.addHook("preHandler", app.requireSession);

  /** Suggestions pendant la saisie (référentiel validé uniquement) : début de mot d'abord, puis ressemblance. */
  app.get(
    "/ingredients",
    {
      schema: {
        querystring: z.object({ q: z.string().trim().min(1).max(60), limit: z.coerce.number().int().min(1).max(20).default(8) }),
        response: { 200: z.object({ items: z.array(ingredientSuggestionSchema) }) },
      },
    },
    async (request) => {
      const key = ingredientKey(request.query.q);
      if (!key) return { items: [] };
      const escaped = key.replace(/[\\%_]/g, (c) => `\\${c}`);
      const rows = await db
        .select({ id: ingredient.id, name: ingredient.name, plural: ingredient.plural, aisle: ingredient.aisle })
        .from(ingredient)
        .where(
          sql`${ingredient.status} = 'approved' and (${ingredient.key} ilike ${`%${escaped}%`} or similarity(${ingredient.key}, ${key}) > 0.35)`,
        )
        .orderBy(
          sql`(${ingredient.key} ilike ${`${escaped}%`}) desc`,
          sql`similarity(${ingredient.key}, ${key}) desc`,
          sql`length(${ingredient.name})`,
        )
        .limit(request.query.limit);
      return { items: rows };
    },
  );

  /**
   * Analyse des lignes collées ou tapées (« 200 g de farine ») et rattachement au référentiel.
   * Sert à la saisie rapide de l'écran Créer (docs/SPEC.md, parcours P4).
   */
  app.post(
    "/ingredients/parse",
    { schema: { body: parseLinesInputSchema, response: { 200: z.object({ items: z.array(parsedLineSchema) }) } } },
    async (request) => {
      const parsed = request.body.lines.map((input) => ({ input, ...parseIngredientLine(input) })).filter((l) => l.name);
      const keys = [...new Set(parsed.map((l) => ingredientKey(l.name)))];
      const known = keys.length
        ? await db
            .select({ id: ingredient.id, key: ingredient.key, aisle: ingredient.aisle, status: ingredient.status })
            .from(ingredient)
            .where(inArray(ingredient.key, keys))
        : [];
      const byKey = new Map(known.map((k) => [k.key, k]));
      return {
        items: parsed.map((l) => {
          const match = byKey.get(ingredientKey(l.name));
          return {
            input: l.input,
            ingredientId: match?.status === "approved" ? match.id : null,
            name: l.name,
            quantity: l.quantity,
            unit: l.unit,
            note: l.note,
            aisle: match?.aisle ?? "misc",
          };
        }),
      };
    },
  );
};
