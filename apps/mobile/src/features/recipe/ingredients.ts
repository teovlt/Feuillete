import { ingredientKey, LIMITS, type RecipeDetail, scaleQuantity } from "@feuillete/shared";

export type Ingredient = RecipeDetail["ingredients"][number];
export type Step = RecipeDetail["steps"][number];

/** Portions possibles sur la fiche, le mode cuisine et « Ajouter aux courses ». */
export const SERVINGS_MIN = 1;
export const SERVINGS_MAX = LIMITS.servingsMax;

/** « 4 pers. » */
export const formatServings = (n: number) => `${n} pers.`;

/** Lit des portions venues d'une adresse (`?servings=2`) ; sinon celles de la recette. */
export function parseServings(value: string | string[] | undefined, fallback: number): number {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(n) && n >= SERVINGS_MIN && n <= SERVINGS_MAX ? n : fallback;
}

/**
 * Quantités recalculées pour un autre nombre de portions, avec les règles du paquet partagé (docs/SPEC.md §8) :
 * cuillères au quart, pièces à l'entier supérieur, « à volonté » jamais multiplié.
 */
export function scaleIngredients(ingredients: Ingredient[], from: number, to: number): Ingredient[] {
  if (from === to || !(from > 0)) return ingredients;
  return ingredients.map((i) => ({ ...i, quantity: scaleQuantity(i.quantity, i.unit, from, to) }));
}

export type IngredientGroup = { label: string | null; items: Ingredient[] };

/** Regroupe les lignes par groupe (« pour la pâte »), dans l'ordre de la recette ; les lignes sans groupe d'abord. */
export function groupIngredients(ingredients: Ingredient[]): IngredientGroup[] {
  const groups: IngredientGroup[] = [];
  const ungrouped = ingredients.filter((i) => !i.group?.trim());
  if (ungrouped.length) groups.push({ label: null, items: ungrouped });
  for (const i of ingredients) {
    const label = i.group?.trim();
    if (!label) continue;
    const existing = groups.find((g) => g.label === label);
    if (existing) existing.items.push(i);
    else groups.push({ label, items: [i] });
  }
  return groups;
}

const SKIP = new Set(["de", "du", "des", "la", "le", "les", "d", "l", "a", "au", "aux", "en", "et"]);

/** Le mot principal d'un ingrédient : « crème fraîche épaisse » → « creme », « huile d'olive » → « huile ». */
function headWord(name: string): string | null {
  const words = ingredientKey(name)
    .replace(/'/g, " ")
    .split(" ")
    .filter((w) => w.length >= 3 && !SKIP.has(w));
  return words[0] ?? null;
}

/**
 * Ingrédients rappelés à une étape du mode cuisine. Les étapes ne sont pas reliées aux ingrédients dans le
 * modèle : on retrouve ceux que le texte cite, par leur nom complet ou leur mot principal, sans accents ni
 * pluriel (« Fais fondre les poireaux dans le beurre » → poireaux, beurre). Ordre de la liste des ingrédients.
 */
export function ingredientsForStep(step: Pick<Step, "text">, ingredients: Ingredient[]): Ingredient[] {
  const text = ` ${ingredientKey(step.text).replace(/'/g, " ")} `;
  return ingredients.filter((i) => {
    const full = ingredientKey(i.name).replace(/'/g, " ");
    if (full && text.includes(` ${full} `)) return true;
    const head = headWord(i.name);
    return head !== null && text.includes(` ${head} `);
  });
}
