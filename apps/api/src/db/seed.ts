import { fileURLToPath } from "node:url";

import { localStorage } from "../lib/storage";
import { createDb } from "./client";
import { seedIngredients, seedOfficialRecipes } from "./seed/content";

/**
 * Données de départ, à lancer en dev comme en production (idempotent) :
 * référentiel d'ingrédients et recettes du compte officiel @feuillete, avec leurs photos (dossier seed-photos).
 * Les comptes de démonstration (dev uniquement) sont dans seed-demo.ts.
 */
const isEntrypoint = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isEntrypoint) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquant.");
  const { db, client } = createDb(url, { max: 1 });
  try {
    const ingredients = await seedIngredients(db);
    const recipes = await seedOfficialRecipes(db, { storage: localStorage(process.env.UPLOAD_DIR ?? "./uploads") });
    console.warn(
      `Référentiel : ${ingredients} ingrédients. Recettes @feuillete : ${recipes.created} ajoutées (${recipes.total} au total).`,
    );
  } finally {
    await client.end({ timeout: 5 });
  }
}
