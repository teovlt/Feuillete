import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { type Diet, ingredientKey, parseIngredientLine, detectTimer, type RecipeDraftInput } from "@feuillete/shared";
import { and, eq, sql } from "drizzle-orm";
import sharp from "sharp";

import { type Storage } from "../../lib/storage";
import { writeRecipe } from "../../services/recipes";
import { type Db } from "../client";
import { ingredient, profile, recipe, upload, user } from "../schema";
import { INGREDIENTS, type SeedIngredient } from "./ingredients";
import { RECIPES, type SeedRecipe } from "./recipes";

export const OFFICIAL_ACCOUNT = {
  id: "feuillete-officiel",
  name: "Feuilleté",
  username: "feuillete",
  email: "recettes@feuillete.app",
  bio: "Les recettes de l'équipe pour bien démarrer ton carnet.",
};

const REFERENCE = new Map(INGREDIENTS.map((i) => [ingredientKey(i.name), i]));

/** Régimes déduits des ingrédients : vegan ⇒ végétarien ⇒ pescétarien (un filtre « pescétarien » inclut le végétarien). */
export function dietsOf(items: SeedIngredient[]): Diet[] {
  const meat = items.some((i) => i.aisle === "butcher" || i.meat);
  const seafood = items.some((i) => i.allergens.some((a) => a === "fish" || a === "crustaceans" || a === "molluscs"));
  const animal = items.some((i) => i.allergens.includes("milk") || i.allergens.includes("eggs") || ingredientKey(i.name) === "miel");
  const diets: Diet[] = [];
  if (!meat) diets.push("pescatarian");
  if (!meat && !seafood) diets.push("vegetarian");
  if (!meat && !seafood && !animal) diets.push("vegan");
  if (!items.some((i) => i.allergens.includes("gluten"))) diets.push("gluten_free");
  if (!items.some((i) => i.allergens.includes("milk"))) diets.push("lactose_free");
  return diets;
}

/** Transforme une recette de départ en saisie d'app, comme si elle avait été tapée dans l'écran Créer. */
export function toRecipeInput(seed: SeedRecipe): RecipeDraftInput & { unknown: string[] } {
  let group: string | null = null;
  const unknown: string[] = [];
  const resolved: SeedIngredient[] = [];
  const ingredients = seed.ingredients
    .trim()
    .split("\n")
    .flatMap((raw) => {
      const line = raw.trim();
      if (line.startsWith("#")) {
        group = line.replace(/^#\s*/, "");
        return [];
      }
      const isMain = line.startsWith("*");
      const parsed = parseIngredientLine(line.replace(/^\*/, ""));
      const ref = REFERENCE.get(ingredientKey(parsed.name));
      if (ref) resolved.push(ref);
      else unknown.push(parsed.name);
      return [{ ingredientId: null, name: parsed.name, quantity: parsed.quantity, unit: parsed.unit, note: parsed.note, group, isMain }];
    });
  const steps = seed.steps
    .trim()
    .split("\n")
    .map((text) => ({ text: text.trim(), timerSeconds: detectTimer(text), photoKey: null }));
  return {
    title: seed.title,
    prepMinutes: seed.prep,
    cookMinutes: seed.cook,
    servings: seed.servings,
    difficulty: seed.difficulty,
    budget: seed.budget,
    dishType: seed.dish,
    diets: dietsOf(resolved),
    visibility: "public",
    tip: seed.tip ?? null,
    photos: [],
    ingredients,
    steps,
    unknown,
  };
}

/** Référentiel : insère ou met à jour chaque ingrédient (le seed fait foi pour le rayon, la saison et les allergènes). */
export async function seedIngredients(db: Db) {
  for (const i of INGREDIENTS) {
    const values = {
      name: i.name,
      key: ingredientKey(i.name),
      plural: i.plural,
      aisle: i.aisle,
      seasonMonths: i.seasonMonths,
      allergens: i.allergens,
    };
    await db
      .insert(ingredient)
      .values({ ...values, status: "approved" })
      .onConflictDoUpdate({ target: ingredient.key, set: { ...values, status: "approved" } });
  }
  return INGREDIENTS.length;
}

/** Nom du fichier photo d'une recette : son titre sans accents ni ponctuation (« Bœuf bourguignon » → boeuf-bourguignon). */
export function photoSlug(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/g, "oe")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Clé de stockage stable d'une photo de départ : même forme qu'un envoi (u/<compte>/<uuid>.webp), dérivée du nom. */
export function seedPhotoKey(slug: string): string {
  const h = createHash("sha256").update(`seed-photo:${slug}`).digest("hex");
  return `u/${OFFICIAL_ACCOUNT.id}/${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}.webp`;
}

/**
 * Dossier des photos de départ (apps/api/seed-photos, copié dans l'image Docker). Les scripts tournent depuis apps/api.
 * Photos CC0 ou domaine public : sources dans seed-photos/CREDITS.md.
 */
export const SEED_PHOTO_DIR = process.env.SEED_PHOTO_DIR ?? join(process.cwd(), "seed-photos");

export type SeedPhotos = { storage: Storage; dir?: string };

/**
 * Photo de départ d'une recette, si le fichier existe : déposée dans le stockage et enregistrée comme envoi du
 * compte officiel (la recette ne peut joindre que ses propres envois). Idempotent.
 */
async function seedPhoto(db: Db, photos: SeedPhotos, title: string): Promise<string | null> {
  const slug = photoSlug(title);
  const data = await readFile(join(photos.dir ?? SEED_PHOTO_DIR, `${slug}.webp`)).catch(() => null);
  if (!data) return null;
  const key = seedPhotoKey(slug);
  const { width = 0, height = 0 } = await sharp(data).metadata();
  if (!(await photos.storage.get(key))) await photos.storage.put(key, data);
  await db
    .insert(upload)
    .values({ key, userId: OFFICIAL_ACCOUNT.id, width, height, bytes: data.length })
    .onConflictDoNothing({ target: upload.key });
  return key;
}

/**
 * Compte officiel @feuillete et ses recettes publiées. Idempotent : une recette déjà présente (même titre) est mise à jour.
 * Avec `photos`, chaque recette reçoit sa photo de départ quand elle existe.
 */
export async function seedOfficialRecipes(db: Db, photos?: SeedPhotos) {
  await db
    .insert(user)
    .values({
      id: OFFICIAL_ACCOUNT.id,
      name: OFFICIAL_ACCOUNT.name,
      email: OFFICIAL_ACCOUNT.email,
      emailVerified: true,
      username: OFFICIAL_ACCOUNT.username,
      displayUsername: OFFICIAL_ACCOUNT.username,
    })
    .onConflictDoNothing();
  await db
    .insert(profile)
    .values({ userId: OFFICIAL_ACCOUNT.id, bio: OFFICIAL_ACCOUNT.bio, onboardedAt: new Date(), termsAcceptedAt: new Date() })
    .onConflictDoNothing();

  let created = 0;
  for (const [index, seed] of RECIPES.entries()) {
    const [existing] = await db
      .select({ id: recipe.id })
      .from(recipe)
      .where(and(eq(recipe.authorId, OFFICIAL_ACCOUNT.id), eq(recipe.title, seed.title)));
    const { unknown, ...input } = toRecipeInput(seed);
    const photo = photos ? await seedPhoto(db, photos, seed.title) : null;
    if (photo) input.photos = [photo];
    if (unknown.length) throw new Error(`« ${seed.title} » : ingrédients absents du référentiel : ${unknown.join(", ")}`);
    if (existing) {
      await writeRecipe(db, OFFICIAL_ACCOUNT.id, input, { recipeId: existing.id });
      continue;
    }
    const id = await writeRecipe(db, OFFICIAL_ACCOUNT.id, input, { status: "published" });
    // Dates de publication étalées sur les semaines passées, pour un fil qui ressemble à quelque chose.
    await db
      .update(recipe)
      .set({ publishedAt: sql`now() - make_interval(hours => ${index * 13})` })
      .where(eq(recipe.id, id));
    created++;
  }
  return { total: RECIPES.length, created };
}
