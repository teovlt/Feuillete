import {
  AISLE_LABELS,
  AISLES,
  idParamSchema,
  ingredientKey,
  mergeAmounts,
  okSchema,
  readableAmount,
  scaleQuantity,
  shoppingAddRecipeSchema,
  shoppingItemInputSchema,
  shoppingItemPatchSchema,
  shoppingItemSchema,
  shoppingListSchema,
  type Unit,
} from "@feuillete/shared";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { ingredient, profile, recipe, recipeIngredient, shoppingItem } from "../db/schema";
import { HttpError } from "../lib/errors";
import { iso } from "../lib/pagination";
import { listedRecipe, notFound, requireVisibleRecipe } from "../services/access";
import { type RouteOptions, viewerId } from "./_shared";

type Item = typeof shoppingItem.$inferSelect;
const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase("fr") + s.slice(1);

export const shoppingRoutes: FastifyPluginAsyncZod<RouteOptions> = async (app, { db }) => {
  app.addHook("preHandler", app.requireSession);

  async function titles(me: string, items: Item[]) {
    const ids = [...new Set(items.flatMap((i) => i.sources.map((s) => s.recipeId)))];
    if (!ids.length) return new Map<string, string>();
    const rows = await db
      .select({ id: recipe.id, title: recipe.title })
      .from(recipe)
      .where(sql`${inArray(recipe.id, ids)} and ${listedRecipe(me)}`);
    return new Map(rows.map((r) => [r.id, r.title]));
  }

  const toItem = (i: Item, t: Map<string, string>) => ({
    id: i.id,
    label: i.label,
    quantity: i.quantity,
    unit: i.unit,
    aisle: i.aisle,
    checked: i.checked,
    sources: i.sources.map((s) => ({ recipeId: s.recipeId, title: t.get(s.recipeId) ?? null, servings: s.servings })),
    updatedAt: iso(i.updatedAt),
  });

  /** La liste, par rayon dans l'ordre fixe du MVP (docs/SPEC.md §8), cochés en bas de chaque rayon. */
  async function list(me: string) {
    const items = await db
      .select()
      .from(shoppingItem)
      .where(eq(shoppingItem.userId, me))
      .orderBy(asc(shoppingItem.checked), asc(shoppingItem.label));
    const t = await titles(me, items);
    return {
      aisles: AISLES.map((aisle) => ({
        aisle,
        label: AISLE_LABELS[aisle],
        items: items.filter((i) => i.aisle === aisle).map((i) => toItem(i, t)),
      })).filter((a) => a.items.length),
      total: items.length,
      checked: items.filter((i) => i.checked).length,
    };
  }

  app.get("/shopping", { schema: { response: { 200: shoppingListSchema } } }, (request) => list(viewerId(request)));

  /**
   * Ajouter les ingrédients d'une recette pour n portions : quantités recalculées, puis fusionnées avec les articles
   * non cochés du même ingrédient quand les unités sont compatibles (3 + 3 poireaux = 6 ; 800 g + 0,5 kg = 1,3 kg).
   */
  app.post("/shopping/recipes", { schema: { body: shoppingAddRecipeSchema, response: { 200: shoppingListSchema } } }, async (request) => {
    const me = viewerId(request);
    const { recipeId, servings, ingredientIds } = request.body;
    const r = await requireVisibleRecipe(db, me, recipeId);
    const lines = await db
      .select({ line: recipeIngredient, aisle: ingredient.aisle, key: ingredient.key })
      .from(recipeIngredient)
      .leftJoin(ingredient, eq(ingredient.id, recipeIngredient.ingredientId))
      .where(
        and(
          eq(recipeIngredient.recipeId, recipeId),
          ...(ingredientIds
            ? [inArray(recipeIngredient.id, ingredientIds.length ? ingredientIds : ["00000000-0000-0000-0000-000000000000"])]
            : []),
        ),
      )
      .orderBy(asc(recipeIngredient.position));

    // Sans sélection explicite, on laisse de côté ce que la personne a toujours chez elle (sel, huile…),
    // comme la feuille « Ajouter aux courses » qui les décoche par défaut. « huile d'olive » est couverte par « huile ».
    let wanted = lines;
    if (!ingredientIds) {
      const [p] = await db.select({ staples: profile.pantryStaples }).from(profile).where(eq(profile.userId, me));
      const staples = (p?.staples ?? []).map(ingredientKey);
      const isStaple = (name: string) => {
        const key = ingredientKey(name);
        return staples.some((s) => key === s || key.startsWith(`${s} `));
      };
      wanted = lines.filter(({ line }) => !isStaple(line.name));
    }

    await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(shoppingItem)
        .where(and(eq(shoppingItem.userId, me), eq(shoppingItem.checked, false)));
      const keyOf = (ingredientId: string | null, label: string) => ingredientId ?? `label:${ingredientKey(label)}`;

      for (const { line, aisle } of wanted) {
        const quantity = scaleQuantity(line.quantity, line.unit, r.servings, servings);
        const amount = quantity !== null && line.unit ? readableAmount(quantity, line.unit) : { quantity, unit: line.unit };
        const source = { recipeId, servings };
        const key = keyOf(line.ingredientId, line.name);

        let merged = false;
        for (const item of existing.filter((i) => keyOf(i.ingredientId, i.label) === key)) {
          const sum = mergeAmounts({ quantity: item.quantity, unit: item.unit }, amount);
          if (!sum) continue;
          const [updated] = await tx
            .update(shoppingItem)
            .set({ quantity: sum.quantity, unit: sum.unit, sources: [...item.sources, source] })
            .where(eq(shoppingItem.id, item.id))
            .returning();
          Object.assign(item, updated);
          merged = true;
          break;
        }
        if (!merged) {
          const [created] = await tx
            .insert(shoppingItem)
            .values({
              userId: me,
              ingredientId: line.ingredientId,
              label: capitalize(line.name),
              quantity: amount.quantity,
              unit: amount.unit as Unit | null,
              aisle: aisle ?? "misc",
              sources: [source],
            })
            .returning();
          if (created) existing.push(created);
        }
      }
    });
    return list(me);
  });

  /**
   * Retirer d'un coup les articles venus d'une recette (le « Gratin » ne se fera pas cette semaine). Un article qui
   * ne vient que d'elle disparaît ; un article fusionné avec d'autres recettes perd seulement sa part
   * (6 poireaux pour Gratin + Quiche → 3 pour la Quiche). Si sa part ne peut plus être calculée (recette modifiée
   * ou supprimée, quantité changée à la main), la quantité reste telle quelle et seule l'origine est retirée.
   * Idempotent : rejouer la demande après une coupure ne retire rien de plus.
   */
  app.delete(
    "/shopping/recipes/:id",
    { schema: { params: idParamSchema, response: { 200: shoppingListSchema } } },
    async (request) => {
      const me = viewerId(request);
      const recipeId = request.params.id;
      await db.transaction(async (tx) => {
        const items = await tx
          .select()
          .from(shoppingItem)
          .where(and(eq(shoppingItem.userId, me), sql`${shoppingItem.sources} @> ${JSON.stringify([{ recipeId }])}::jsonb`));
        if (!items.length) return;

        // Les lignes de la recette, lues sans contrôle de visibilité : elles ne servent qu'au calcul, rien n'est renvoyé.
        const [r] = await tx.select({ servings: recipe.servings }).from(recipe).where(eq(recipe.id, recipeId));
        const lines = r
          ? await tx.select().from(recipeIngredient).where(eq(recipeIngredient.recipeId, recipeId)).orderBy(asc(recipeIngredient.position))
          : [];
        const keyOf = (ingredientId: string | null, label: string) => ingredientId ?? `label:${ingredientKey(label)}`;

        for (const item of items) {
          const mine = item.sources.filter((s) => s.recipeId === recipeId);
          const others = item.sources.filter((s) => s.recipeId !== recipeId);
          if (!others.length) {
            await tx.delete(shoppingItem).where(eq(shoppingItem.id, item.id));
            continue;
          }
          let amount: { quantity: number | null; unit: Unit | null } = { quantity: item.quantity, unit: item.unit };
          const line = lines.find((l) => keyOf(l.ingredientId, l.name) === keyOf(item.ingredientId, item.label));
          if (r && line && line.quantity !== null && line.unit !== null && line.unit !== "to_taste") {
            for (const source of mine) {
              const part = scaleQuantity(line.quantity, line.unit, r.servings, source.servings);
              const rest = part === null ? null : mergeAmounts(amount, { quantity: -part, unit: line.unit });
              if (rest) amount = rest;
            }
          }
          if (amount.quantity !== null && amount.quantity <= 0.001) {
            await tx.delete(shoppingItem).where(eq(shoppingItem.id, item.id));
            continue;
          }
          await tx
            .update(shoppingItem)
            .set({ quantity: amount.quantity, unit: amount.unit, sources: others })
            .where(eq(shoppingItem.id, item.id));
        }
      });
      return list(me);
    },
  );

  /** Article ajouté à la main. L'app peut fournir l'identifiant : rejouer l'ajout après une coupure ne crée pas de doublon. */
  app.post(
    "/shopping/items",
    { schema: { body: shoppingItemInputSchema, response: { 201: shoppingItemSchema } } },
    async (request, reply) => {
      const me = viewerId(request);
      const { id, label, quantity, unit } = request.body;
      const [match] = await db
        .select({ id: ingredient.id, aisle: ingredient.aisle })
        .from(ingredient)
        .where(eq(ingredient.key, ingredientKey(label)));
      const [inserted] = await db
        .insert(shoppingItem)
        .values({
          ...(id && { id }),
          userId: me,
          label: capitalize(label),
          quantity,
          unit,
          ingredientId: match?.id ?? null,
          aisle: match?.aisle ?? "misc",
        })
        .onConflictDoNothing()
        .returning();
      const [item] = inserted
        ? [inserted]
        : id
          ? await db
              .select()
              .from(shoppingItem)
              .where(and(eq(shoppingItem.id, id), eq(shoppingItem.userId, me)))
          : [];
      if (!item) throw new HttpError(409, "ID_CONFLICT", "Identifiant déjà utilisé.");
      return reply.status(201).send(toItem(item, new Map()));
    },
  );

  app.patch(
    "/shopping/items/:id",
    { schema: { params: idParamSchema, body: shoppingItemPatchSchema, response: { 200: shoppingItemSchema } } },
    async (request) => {
      const me = viewerId(request);
      const [item] = await db
        .update(shoppingItem)
        .set({ ...request.body, ...(request.body.label && { label: capitalize(request.body.label) }) })
        .where(and(eq(shoppingItem.id, request.params.id), eq(shoppingItem.userId, me)))
        .returning();
      if (!item) throw notFound("Article introuvable.");
      return toItem(item, await titles(me, [item]));
    },
  );

  app.delete("/shopping/items/:id", { schema: { params: idParamSchema, response: { 200: okSchema } } }, async (request) => {
    // Idempotent : supprimer deux fois (rejeu hors ligne) ne renvoie pas d'erreur.
    await db.delete(shoppingItem).where(and(eq(shoppingItem.id, request.params.id), eq(shoppingItem.userId, viewerId(request))));
    return { ok: true as const };
  });

  /** Vider les articles cochés (par défaut) ou toute la liste. */
  app.delete(
    "/shopping/items",
    {
      schema: {
        querystring: z.object({ scope: z.enum(["checked", "all"]).default("checked") }),
        response: { 200: shoppingListSchema },
      },
    },
    async (request) => {
      const me = viewerId(request);
      await db
        .delete(shoppingItem)
        .where(and(eq(shoppingItem.userId, me), ...(request.query.scope === "checked" ? [eq(shoppingItem.checked, true)] : [])));
      return list(me);
    },
  );
};
