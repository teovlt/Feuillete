import { readdirSync } from "node:fs";

import { eq, sql } from "drizzle-orm";
import { storageKeySchema } from "@feuillete/shared";
import { describe, expect, it } from "vitest";

import { recipe, recipePhoto } from "../src/db/schema";
import {
  dietsOf,
  OFFICIAL_ACCOUNT,
  photoSlug,
  SEED_PHOTO_DIR,
  seedIngredients,
  seedOfficialRecipes,
  seedPhotoKey,
  toRecipeInput,
} from "../src/db/seed/content";
import { memoryStorage } from "../src/lib/storage";
import { INGREDIENTS } from "../src/db/seed/ingredients";
import { RECIPES } from "../src/db/seed/recipes";
import { testDb } from "./setup";

describe("contenu de départ", () => {
  it("chaque ligne d'ingrédient de chaque recette correspond au référentiel", () => {
    const unknown = RECIPES.flatMap((r) => toRecipeInput(r).unknown.map((name) => `${r.title} : ${name}`));
    expect(unknown).toEqual([]);
  });

  it("référentiel : noms uniques, mois valides", () => {
    const names = INGREDIENTS.map((i) => i.name);
    expect(new Set(names).size).toBe(names.length);
    expect(INGREDIENTS.flatMap((i) => i.seasonMonths).every((m) => m >= 1 && m <= 12)).toBe(true);
  });

  it("régimes déduits : la viande exclut le végétarien, les œufs le vegan, la farine le sans gluten", () => {
    const byTitle = (t: string) => toRecipeInput(RECIPES.find((r) => r.title === t)!).diets;
    expect(byTitle("Bœuf bourguignon")).not.toContain("vegetarian");
    expect(byTitle("Dahl de lentilles corail")).toEqual(expect.arrayContaining(["vegan", "vegetarian", "gluten_free", "lactose_free"]));
    expect(byTitle("Mousse au chocolat")).toEqual(expect.arrayContaining(["vegetarian", "gluten_free"]));
    expect(byTitle("Mousse au chocolat")).not.toContain("vegan");
    expect(byTitle("Saumon en papillote, fenouil et citron")).toEqual(expect.arrayContaining(["pescatarian"]));
    expect(byTitle("Saumon en papillote, fenouil et citron")).not.toContain("vegetarian");
    expect(dietsOf([])).toEqual(["pescatarian", "vegetarian", "vegan", "gluten_free", "lactose_free"]);
  });

  it("chaque photo de départ porte le titre d'une recette, avec une clé de stockage valide", () => {
    const files = readdirSync(SEED_PHOTO_DIR).filter((f) => f.endsWith(".webp"));
    expect(files.length).toBeGreaterThan(0);
    const slugs = new Set(RECIPES.map((r) => photoSlug(r.title)));
    expect(files.filter((f) => !slugs.has(f.replace(/\.webp$/, "")))).toEqual([]);
    expect(photoSlug("Bœuf bourguignon")).toBe("boeuf-bourguignon");
    expect(storageKeySchema.safeParse(seedPhotoKey("tarte-tatin")).success).toBe(true);
  });

  it("le seed s'insère, se relance sans doublon, et tout est publié", async () => {
    await seedIngredients(testDb.db);
    const storage = memoryStorage();
    const first = await seedOfficialRecipes(testDb.db, { storage });
    expect(first.created).toBe(RECIPES.length);
    const photos = readdirSync(SEED_PHOTO_DIR).filter((f) => f.endsWith(".webp")).length;
    expect(storage.files.size).toBe(photos);
    const [withPhoto] = await testDb.db.select({ n: sql<number>`count(distinct ${recipePhoto.recipeId})::int` }).from(recipePhoto);
    expect(withPhoto?.n).toBe(photos);
    const again = await seedOfficialRecipes(testDb.db, { storage });
    expect(again.created).toBe(0);
    const [row] = await testDb.db
      .select({ n: sql<number>`count(*)::int`, published: sql<number>`count(*) filter (where status = 'published')::int` })
      .from(recipe)
      .where(eq(recipe.authorId, OFFICIAL_ACCOUNT.id));
    expect(row).toEqual({ n: RECIPES.length, published: RECIPES.length });
  }, 60_000);
});
