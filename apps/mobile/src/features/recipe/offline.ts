import { type RecipeDetail, recipeDetailSchema } from "@feuillete/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { api } from "@/lib/api";
import { localKey } from "@/lib/local-data";

/**
 * Recettes enregistrées gardées sur le téléphone (docs/SPEC.md §10, « Hors ligne ») : la fiche complète de chaque
 * recette marquée, relue quand le réseau manque. Une copie par compte ; les plus anciennes partent au-delà de la limite.
 * Les photos restent dans le cache d'images du système.
 */
export const OFFLINE_RECIPES_MAX = 100;

type Entry = { recipe: RecipeDetail; storedAt: number };
type Shelf = Record<string, Entry>;

const keyOf = (userId: string) => localKey("savedRecipes", userId);

/** Écritures d'un même compte faites l'une après l'autre, pour ne jamais perdre une recette entre deux lectures. */
const queues = new Map<string, Promise<unknown>>();
function serial<T>(userId: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(userId) ?? Promise.resolve()).then(task, task);
  queues.set(
    userId,
    run.catch(() => undefined),
  );
  return run;
}

async function read(userId: string): Promise<Shelf> {
  try {
    const raw = await AsyncStorage.getItem(keyOf(userId));
    if (!raw) return {};
    const value = JSON.parse(raw) as Record<string, { recipe?: unknown; storedAt?: unknown }>;
    const shelf: Shelf = {};
    for (const [id, entry] of Object.entries(value)) {
      // Une copie d'une ancienne version de l'app qui n'a plus la bonne forme est ignorée.
      const recipe = recipeDetailSchema.safeParse(entry?.recipe);
      if (recipe.success) shelf[id] = { recipe: recipe.data, storedAt: Number(entry.storedAt) || 0 };
    }
    return shelf;
  } catch {
    return {};
  }
}

const write = (userId: string, shelf: Shelf) => AsyncStorage.setItem(keyOf(userId), JSON.stringify(shelf)).catch(() => undefined);

/** Garde (ou rafraîchit) la fiche d'une recette enregistrée. */
export function keepOffline(userId: string, recipe: RecipeDetail): Promise<void> {
  return serial(userId, async () => {
    const shelf = await read(userId);
    shelf[recipe.id] = { recipe, storedAt: Date.now() };
    const ids = Object.keys(shelf).sort((a, b) => shelf[b]!.storedAt - shelf[a]!.storedAt);
    for (const id of ids.slice(OFFLINE_RECIPES_MAX)) delete shelf[id];
    await write(userId, shelf);
  });
}

/** Oublie la copie d'une recette retirée des favoris (ou supprimée). */
export function dropOffline(userId: string, recipeId: string): Promise<void> {
  return serial(userId, async () => {
    const shelf = await read(userId);
    if (!(recipeId in shelf)) return;
    delete shelf[recipeId];
    await write(userId, shelf);
  });
}

/** La fiche gardée, ou null. */
export async function offlineRecipe(userId: string, recipeId: string): Promise<RecipeDetail | null> {
  return (await read(userId))[recipeId]?.recipe ?? null;
}

/** Toutes les fiches gardées, la plus récemment enregistrée d'abord. */
export async function offlineRecipes(userId: string): Promise<RecipeDetail[]> {
  return Object.values(await read(userId))
    .sort((a, b) => b.storedAt - a.storedAt)
    .map((e) => e.recipe);
}

/** Identifiants gardés, pour savoir quelles fiches manquent encore. */
export async function offlineIds(userId: string): Promise<Set<string>> {
  return new Set(Object.keys(await read(userId)));
}

/** Suit l'état « enregistrée » d'une fiche fraîchement reçue du serveur. */
export function syncOffline(userId: string, recipe: RecipeDetail): Promise<void> {
  return recipe.viewer.saved ? keepOffline(userId, recipe) : dropOffline(userId, recipe.id);
}

/** Fiches enregistrées ailleurs (autre téléphone, avant cette version) et pas encore gardées ici : récupérées en fond. */
export const OFFLINE_FILL_BATCH = 20;
export async function fillOffline(userId: string, saved: readonly { id: string }[]): Promise<void> {
  const kept = await offlineIds(userId);
  for (const { id } of saved.filter((r) => !kept.has(r.id)).slice(0, OFFLINE_FILL_BATCH)) {
    try {
      await syncOffline(userId, await api.recipe(id));
    } catch {
      return; // Plus de réseau ou recette devenue invisible : on réessaiera à la prochaine ouverture des favoris.
    }
  }
}
