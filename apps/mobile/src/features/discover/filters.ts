import {
  ALLERGEN_LABELS,
  type Allergen,
  type Diet,
  DIET_LABELS,
  type Difficulty,
  DIFFICULTY_LABELS,
  DISH_TYPE_LABELS,
  type DishType,
  type Me,
  type RecipeSearchQuery,
} from "@feuillete/shared";

import { formatBudget, formatDuration } from "@/lib/format";

export type SearchSort = NonNullable<RecipeSearchQuery["sort"]>;

/** Filtres de la recherche de recettes (docs/SPEC.md §4 : temps, budget, difficulté, régime, allergènes, type, saison). */
export type SearchFilters = {
  maxMinutes?: number;
  /** Budget maximum : 1 = €, 2 = €€, 3 = €€€. */
  budget?: number;
  difficulty?: Difficulty;
  dishType?: DishType;
  diets: Diet[];
  excludeAllergens: Allergen[];
  seasonal: boolean;
  sort: SearchSort;
};

export const TIME_OPTIONS = [15, 30, 45, 60, 120] as const;
export const SORT_LABELS: Record<SearchSort, string> = {
  relevance: "Pertinence",
  popular: "Les plus faites",
  recent: "Les plus récentes",
  quickest: "Les plus rapides",
};

/**
 * Filtres de départ : mes régimes et mes allergies de l'onboarding sont appliqués d'office (on peut les retirer
 * d'un geste), pour ne jamais proposer une recette avec un de mes allergènes sans que je l'aie demandé.
 */
export function defaultFilters(me: Me | undefined): SearchFilters {
  return {
    diets: [...(me?.preferences.diets ?? [])],
    excludeAllergens: [...(me?.preferences.allergies ?? [])],
    seasonal: false,
    sort: "relevance",
  };
}

const sameSet = <T>(a: T[], b: T[]) => a.length === b.length && a.every((v) => b.includes(v));

export function sameFilters(a: SearchFilters, b: SearchFilters): boolean {
  return (
    a.maxMinutes === b.maxMinutes &&
    a.budget === b.budget &&
    a.difficulty === b.difficulty &&
    a.dishType === b.dishType &&
    a.seasonal === b.seasonal &&
    a.sort === b.sort &&
    sameSet(a.diets, b.diets) &&
    sameSet(a.excludeAllergens, b.excludeAllergens)
  );
}

/** Paramètres de GET /v1/recipes/search. */
export function toSearchQuery(q: string, f: SearchFilters): RecipeSearchQuery {
  return {
    q: q || undefined,
    maxMinutes: f.maxMinutes,
    budget: f.budget,
    difficulty: f.difficulty,
    dishType: f.dishType,
    diets: f.diets.length ? f.diets : undefined,
    excludeAllergens: f.excludeAllergens.length ? f.excludeAllergens : undefined,
    seasonal: f.seasonal ? "true" : undefined,
    sort: f.sort === "relevance" ? undefined : f.sort,
  };
}

export type ActiveFilter = { key: string; label: string; remove: (f: SearchFilters) => SearchFilters };

/** Les filtres actifs, en puces retirables sous le champ de recherche. Le tri n'en fait pas partie. */
export function activeFilters(f: SearchFilters): ActiveFilter[] {
  const list: ActiveFilter[] = [];
  if (f.seasonal) list.push({ key: "seasonal", label: "De saison", remove: (x) => ({ ...x, seasonal: false }) });
  if (f.maxMinutes)
    list.push({ key: "time", label: `${formatDuration(f.maxMinutes)} max`, remove: (x) => ({ ...x, maxMinutes: undefined }) });
  if (f.budget) list.push({ key: "budget", label: `${formatBudget(f.budget)} max`, remove: (x) => ({ ...x, budget: undefined }) });
  if (f.difficulty)
    list.push({ key: "difficulty", label: DIFFICULTY_LABELS[f.difficulty], remove: (x) => ({ ...x, difficulty: undefined }) });
  if (f.dishType) list.push({ key: "dish", label: DISH_TYPE_LABELS[f.dishType], remove: (x) => ({ ...x, dishType: undefined }) });
  for (const d of f.diets)
    list.push({ key: `diet-${d}`, label: DIET_LABELS[d], remove: (x) => ({ ...x, diets: x.diets.filter((v) => v !== d) }) });
  for (const a of f.excludeAllergens)
    list.push({
      key: `allergen-${a}`,
      label: `Sans ${ALLERGEN_LABELS[a].toLowerCase()}`,
      remove: (x) => ({ ...x, excludeAllergens: x.excludeAllergens.filter((v) => v !== a) }),
    });
  return list;
}

export function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}
