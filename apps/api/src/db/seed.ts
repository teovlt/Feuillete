import { type Aisle } from "@feuillete/shared";
import { sql } from "drizzle-orm";

import { createDb } from "./client";
import { ingredient } from "./schema";

/** Amorce du référentiel d'ingrédients (complété en phase 4 avec les recettes de démo). */
const INGREDIENTS: { name: string; plural?: string; aisle: Aisle; seasonMonths?: number[]; allergens?: string[] }[] = [
  { name: "poireau", plural: "poireaux", aisle: "produce", seasonMonths: [1, 2, 3, 4, 9, 10, 11, 12] },
  { name: "potimarron", plural: "potimarrons", aisle: "produce", seasonMonths: [9, 10, 11, 12, 1] },
  { name: "carotte", plural: "carottes", aisle: "produce" },
  { name: "oignon", plural: "oignons", aisle: "produce" },
  { name: "ail", aisle: "produce" },
  { name: "pomme", plural: "pommes", aisle: "produce", seasonMonths: [1, 2, 3, 8, 9, 10, 11, 12] },
  { name: "tomate", plural: "tomates", aisle: "produce", seasonMonths: [6, 7, 8, 9] },
  { name: "courgette", plural: "courgettes", aisle: "produce", seasonMonths: [6, 7, 8, 9] },
  { name: "pomme de terre", plural: "pommes de terre", aisle: "produce" },
  { name: "citron", plural: "citrons", aisle: "produce", seasonMonths: [11, 12, 1, 2, 3, 4] },
  { name: "lardons", aisle: "butcher" },
  { name: "poulet", aisle: "butcher" },
  { name: "saumon", aisle: "fishmonger", allergens: ["fish"] },
  { name: "beurre", aisle: "dairy", allergens: ["milk"] },
  { name: "crème fraîche", aisle: "dairy", allergens: ["milk"] },
  { name: "lait", aisle: "dairy", allergens: ["milk"] },
  { name: "œuf", plural: "œufs", aisle: "dairy", allergens: ["eggs"] },
  { name: "gruyère râpé", aisle: "dairy", allergens: ["milk"] },
  { name: "farine", aisle: "sweet_grocery", allergens: ["gluten"] },
  { name: "sucre", aisle: "sweet_grocery" },
  { name: "pâte feuilletée", plural: "pâtes feuilletées", aisle: "dairy", allergens: ["gluten", "milk"] },
  { name: "riz", aisle: "savory_grocery" },
  { name: "pâtes", aisle: "savory_grocery", allergens: ["gluten"] },
  { name: "huile d'olive", aisle: "savory_grocery" },
  { name: "sel", aisle: "savory_grocery" },
  { name: "poivre", aisle: "savory_grocery" },
  { name: "moutarde", aisle: "savory_grocery", allergens: ["mustard"] },
  { name: "baguette", plural: "baguettes", aisle: "bakery", allergens: ["gluten"] },
];

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL manquant.");
const { db, client } = createDb(url, { max: 1 });
try {
  await db
    .insert(ingredient)
    .values(INGREDIENTS.map((i) => ({ ...i, seasonMonths: i.seasonMonths ?? [], allergens: i.allergens ?? [] })))
    .onConflictDoNothing();
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(ingredient);
  console.warn(`Référentiel : ${row?.count ?? 0} ingrédients.`);
} finally {
  await client.end({ timeout: 5 });
}
