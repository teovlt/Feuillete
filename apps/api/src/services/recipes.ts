import { ingredientKey, type RecipeCard, type RecipeDraftInput } from "@feuillete/shared";
import { and, eq, inArray, type SQL, sql } from "drizzle-orm";

import { type Db } from "../db/client";
import { ingredient, recipe, recipeIngredient, recipePhoto, recipeStep, upload, user } from "../db/schema";
import { mediaUrl } from "../deps";
import { type Env } from "../env";
import { HttpError } from "../lib/errors";
import { iso } from "../lib/pagination";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Executor = Db | Tx;

/* ───────────── Cartes recette ───────────── */

export const cardFields = {
  id: recipe.id,
  title: recipe.title,
  totalMinutes: recipe.totalMinutes,
  difficulty: recipe.difficulty,
  budget: recipe.budget,
  dishType: recipe.dishType,
  diets: recipe.diets,
  visibility: recipe.visibility,
  status: recipe.status,
  seasonMonths: recipe.seasonMonths,
  hiddenAt: recipe.hiddenAt,
  stampersCount: recipe.stampersCount,
  ratingAvg: recipe.ratingAvg,
  ratingCount: recipe.ratingCount,
  publishedAt: recipe.publishedAt,
  updatedAt: recipe.updatedAt,
  createdAt: recipe.createdAt,
  // Colonnes externes écrites en entier : sans jointure, Drizzle omet le nom de table et « "id" » viserait la sous-requête.
  cover: sql<string | null>`(select rp.storage_key from recipe_photo rp where rp.recipe_id = "recipe"."id" order by rp.position limit 1)`,
  authorId: user.id,
  authorName: user.name,
  authorUsername: user.username,
  authorImage: user.image,
};

const cardQuery = (db: Executor) => db.select(cardFields).from(recipe).innerJoin(user, eq(user.id, recipe.authorId)).$dynamic();
export type CardRow = Awaited<ReturnType<typeof cardQuery>>[number];

/** Mois courant (1 à 12), heure de Paris. */
export const currentMonth = (now = new Date()) =>
  Number(new Intl.DateTimeFormat("fr-FR", { month: "numeric", timeZone: "Europe/Paris" }).format(now));

export function toCard(row: CardRow, env: Env, month = currentMonth()): RecipeCard {
  return {
    id: row.id,
    title: row.title,
    cover: mediaUrl(env, row.cover),
    totalMinutes: row.totalMinutes,
    difficulty: row.difficulty,
    budget: row.budget,
    dishType: row.dishType,
    diets: row.diets,
    visibility: row.visibility,
    status: row.status,
    seasonal: row.seasonMonths.includes(month),
    hidden: row.hiddenAt !== null,
    stampersCount: row.stampersCount,
    ratingAvg: row.ratingAvg === null ? null : Number(row.ratingAvg),
    ratingCount: row.ratingCount,
    author: { id: row.authorId, name: row.authorName, username: row.authorUsername, image: mediaUrl(env, row.authorImage) },
    publishedAt: row.publishedAt ? iso(row.publishedAt) : null,
    updatedAt: iso(row.updatedAt),
  };
}

/** Sélection de cartes : jointure auteur, filtre, tri, pagination par décalage ou curseur. */
export function selectCards(db: Executor, where: SQL, orderBy: SQL[], limit: number, offset = 0) {
  return cardQuery(db)
    .where(where)
    .orderBy(...orderBy)
    .limit(limit)
    .offset(offset);
}

/* ───────────── Enregistrement ───────────── */

/** Vérifie que chaque photo a été envoyée par cet utilisateur (pas de photo d'autrui, pas d'URL externe). */
export async function assertOwnUploads(db: Executor, userId: string, keys: (string | null | undefined)[]) {
  const wanted = [...new Set(keys.filter((k): k is string => Boolean(k)))];
  if (!wanted.length) return new Map<string, { width: number; height: number }>();
  const rows = await db
    .select({ key: upload.key, width: upload.width, height: upload.height })
    .from(upload)
    .where(and(eq(upload.userId, userId), inArray(upload.key, wanted)));
  if (rows.length !== wanted.length) throw new HttpError(400, "INVALID_PHOTO", "Une des photos est introuvable : envoie-la à nouveau.");
  return new Map(rows.map((r) => [r.key, { width: r.width, height: r.height }]));
}

type ResolvedIngredient = { id: string; aisle: string; seasonMonths: number[]; allergens: string[] };

/**
 * Rattache chaque ligne au référentiel : par identifiant, sinon par nom rapproché (« Œufs » = « oeuf »).
 * Un ingrédient inconnu est créé « en attente » (rayon Divers) pour la modération (docs/SPEC.md §8).
 */
async function resolveIngredients(tx: Tx, userId: string, lines: RecipeDraftInput["ingredients"]) {
  const ids = [...new Set(lines.map((l) => l.ingredientId).filter((v): v is string => Boolean(v)))];
  const keys = [...new Set(lines.filter((l) => !l.ingredientId).map((l) => ingredientKey(l.name)))].filter(Boolean);
  const fields = {
    id: ingredient.id,
    key: ingredient.key,
    aisle: ingredient.aisle,
    seasonMonths: ingredient.seasonMonths,
    allergens: ingredient.allergens,
  };

  const byId = new Map<string, ResolvedIngredient>();
  const byKey = new Map<string, ResolvedIngredient>();
  if (ids.length) for (const r of await tx.select(fields).from(ingredient).where(inArray(ingredient.id, ids))) byId.set(r.id, r);
  if (ids.some((id) => !byId.has(id))) throw new HttpError(400, "UNKNOWN_INGREDIENT", "Un ingrédient du référentiel est introuvable.");

  if (keys.length) {
    for (const r of await tx.select(fields).from(ingredient).where(inArray(ingredient.key, keys))) byKey.set(r.key, r);
    const missing = lines.filter((l) => !l.ingredientId && !byKey.has(ingredientKey(l.name)));
    if (missing.length) {
      const seen = new Set<string>();
      const values = missing
        .filter((l) => {
          const k = ingredientKey(l.name);
          return !seen.has(k) && seen.add(k);
        })
        .map((l) => ({ name: l.name.toLowerCase(), key: ingredientKey(l.name), status: "pending" as const, createdBy: userId }));
      await tx.insert(ingredient).values(values).onConflictDoNothing();
      for (const r of await tx
        .select(fields)
        .from(ingredient)
        .where(inArray(ingredient.key, [...seen])))
        byKey.set(r.key, r);
    }
  }

  return lines.map((l) => (l.ingredientId ? byId.get(l.ingredientId)! : byKey.get(ingredientKey(l.name))!));
}

/**
 * Mois où la recette est « de saison » : intersection des saisons de ses fruits et légumes marqués principaux.
 * Ceux disponibles toute l'année sont neutres. Sans ingrédient principal de saison (ou sans ingrédient principal),
 * la liste est vide : un zeste de citron ou un peu de ciboulette ne rendent pas une recette « de saison ».
 */
export function computeSeasonMonths(lines: { isMain: boolean; resolved: { aisle: string; seasonMonths: number[] } }[]): number[] {
  const seasonal = lines
    .filter((l) => l.isMain && l.resolved.aisle === "produce")
    .map((l) => l.resolved.seasonMonths)
    .filter((m) => m.length > 0);
  if (!seasonal.length) return [];
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((m) => seasonal.every((months) => months.includes(m)));
}

export async function writeRecipe(
  db: Db,
  authorId: string,
  input: RecipeDraftInput,
  /** recipeId : modifier cette recette ; newId : identifiant choisi par l'app pour une création. */
  opts: { recipeId?: string; newId?: string; status?: "draft" | "published" } = {},
): Promise<string> {
  const photoMeta = await assertOwnUploads(db, authorId, [...input.photos, ...input.steps.map((s) => s.photoKey)]);

  return db.transaction(async (tx) => {
    const resolved = await resolveIngredients(tx, authorId, input.ingredients);
    const lines = input.ingredients.map((l, i) => ({ ...l, resolved: resolved[i]! }));
    const values = {
      title: input.title,
      tip: input.tip,
      prepMinutes: input.prepMinutes,
      cookMinutes: input.cookMinutes,
      servings: input.servings,
      difficulty: input.difficulty,
      budget: input.budget,
      dishType: input.dishType,
      diets: input.diets,
      visibility: input.visibility,
      seasonMonths: computeSeasonMonths(lines),
      allergens: [...new Set(lines.flatMap((l) => l.resolved.allergens))].sort(),
      searchText: ingredientKey([input.title, ...input.ingredients.map((l) => l.name)].join(" ")),
    };

    let id = opts.recipeId;
    if (id) {
      await tx.update(recipe).set(values).where(eq(recipe.id, id));
      await tx.delete(recipeIngredient).where(eq(recipeIngredient.recipeId, id));
      await tx.delete(recipeStep).where(eq(recipeStep.recipeId, id));
      await tx.delete(recipePhoto).where(eq(recipePhoto.recipeId, id));
    } else {
      const status = opts.status ?? "draft";
      [{ id } = { id: "" }] = await tx
        .insert(recipe)
        .values({
          ...values,
          ...(opts.newId && { id: opts.newId }),
          authorId,
          status,
          publishedAt: status === "published" ? new Date() : null,
        })
        .returning({ id: recipe.id });
    }
    const recipeId = id!;

    if (lines.length)
      await tx.insert(recipeIngredient).values(
        lines.map((l, position) => ({
          recipeId,
          position,
          groupLabel: l.group,
          ingredientId: l.resolved.id,
          name: l.name,
          quantity: l.quantity,
          unit: l.unit,
          note: l.note,
          isMain: l.isMain,
        })),
      );
    if (input.steps.length)
      await tx
        .insert(recipeStep)
        .values(
          input.steps.map((s, position) => ({ recipeId, position, text: s.text, timerSeconds: s.timerSeconds, photoKey: s.photoKey })),
        );
    if (input.photos.length)
      await tx
        .insert(recipePhoto)
        .values(input.photos.map((storageKey, position) => ({ recipeId, position, storageKey, ...photoMeta.get(storageKey) })));
    return recipeId;
  });
}

/** Recalcule compteurs et note moyenne (dernière note de chaque personne ; tampons masqués exclus). */
export async function refreshRecipeStats(db: Executor, recipeId: string) {
  await db.execute(sql`
    update recipe set
      stampers_count = (select count(distinct s.user_id) from stamp s where s.recipe_id = ${recipeId} and s.hidden_at is null),
      rating_count = r.n,
      rating_avg = r.avg,
      comment_count = (select count(*) from comment c where c.recipe_id = ${recipeId} and c.hidden_at is null)
    from (
      select count(*)::int as n, round(avg(last.rating), 2) as avg from (
        select distinct on (s.user_id) s.rating from stamp s
        where s.recipe_id = ${recipeId} and s.hidden_at is null and s.rating is not null
        order by s.user_id, s.created_at desc
      ) last
    ) r
    where recipe.id = ${recipeId}
  `);
}

/** Recalcule saison et allergènes des recettes qui utilisent ces ingrédients (après une correction du référentiel). */
export async function refreshRecipesUsing(db: Db, ingredientIds: string[]) {
  if (!ingredientIds.length) return;
  const recipes = await db
    .selectDistinct({ id: recipeIngredient.recipeId })
    .from(recipeIngredient)
    .where(inArray(recipeIngredient.ingredientId, ingredientIds));
  for (const { id } of recipes) {
    const rows = await db
      .select({
        isMain: recipeIngredient.isMain,
        aisle: ingredient.aisle,
        seasonMonths: ingredient.seasonMonths,
        allergens: ingredient.allergens,
      })
      .from(recipeIngredient)
      .leftJoin(ingredient, eq(ingredient.id, recipeIngredient.ingredientId))
      .where(eq(recipeIngredient.recipeId, id));
    const lines = rows.map((r) => ({ isMain: r.isMain, resolved: { aisle: r.aisle ?? "misc", seasonMonths: r.seasonMonths ?? [] } }));
    await db
      .update(recipe)
      .set({ seasonMonths: computeSeasonMonths(lines), allergens: [...new Set(rows.flatMap((r) => r.allergens ?? []))].sort() })
      .where(eq(recipe.id, id));
  }
}
