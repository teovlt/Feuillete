import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  dropOffline,
  fillOffline,
  keepOffline,
  offlineRecipe,
  offlineRecipes,
  OFFLINE_RECIPES_MAX,
  syncOffline,
} from "@/features/recipe/offline";
import { api } from "@/lib/api";
import { recipeDetail } from "@/test/recipe";

jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: null }), authClient: {} }));
jest.mock("@/lib/api", () => ({ ...jest.requireActual("@/lib/api"), api: { recipe: jest.fn() } }));
const mockRecipe = api.recipe as jest.Mock;

const idOf = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const saved = (n: number) => recipeDetail({ id: idOf(n), title: `Recette ${n}` }, { saved: true });

beforeEach(async () => {
  await AsyncStorage.clear();
  mockRecipe.mockReset();
});

describe("recettes enregistrées gardées sur le téléphone", () => {
  it("garde, relit et oublie une fiche, compte par compte", async () => {
    await keepOffline("u1", saved(1));
    expect((await offlineRecipe("u1", idOf(1)))?.title).toBe("Recette 1");
    expect(await offlineRecipe("u2", idOf(1))).toBeNull();
    await dropOffline("u1", idOf(1));
    expect(await offlineRecipe("u1", idOf(1))).toBeNull();
  });

  it("suit l'état « enregistrée » de la fiche reçue du serveur", async () => {
    await syncOffline("u1", saved(1));
    expect(await offlineRecipe("u1", idOf(1))).not.toBeNull();
    await syncOffline("u1", recipeDetail({ id: idOf(1) }, { saved: false }));
    expect(await offlineRecipe("u1", idOf(1))).toBeNull();
  });

  it("des écritures simultanées ne se perdent pas", async () => {
    await Promise.all([1, 2, 3, 4, 5].map((n) => keepOffline("u1", saved(n))));
    expect(await offlineRecipes("u1")).toHaveLength(5);
  });

  it(`au-delà de ${OFFLINE_RECIPES_MAX} fiches, les plus anciennes partent`, async () => {
    const now = jest.spyOn(Date, "now");
    for (let n = 1; n <= OFFLINE_RECIPES_MAX + 2; n++) {
      now.mockReturnValue(1_000 + n);
      await keepOffline("u1", saved(n));
    }
    now.mockRestore();
    const kept = await offlineRecipes("u1");
    expect(kept).toHaveLength(OFFLINE_RECIPES_MAX);
    expect(kept[0]?.title).toBe(`Recette ${OFFLINE_RECIPES_MAX + 2}`);
    expect(await offlineRecipe("u1", idOf(1))).toBeNull();
  });

  it("ignore une copie abîmée ou d'une ancienne forme", async () => {
    await AsyncStorage.setItem("feuillete.saved-recipes.u1", JSON.stringify({ x: { recipe: { id: "x" }, storedAt: 1 } }));
    expect(await offlineRecipes("u1")).toEqual([]);
    await AsyncStorage.setItem("feuillete.saved-recipes.u1", "{pas du json");
    expect(await offlineRecipes("u1")).toEqual([]);
  });

  it("récupère en fond les fiches enregistrées qui manquent, et s'arrête sans réseau", async () => {
    await keepOffline("u1", saved(1));
    mockRecipe.mockImplementation(async (id: string) => recipeDetail({ id }, { saved: true }));
    await fillOffline("u1", [{ id: idOf(1) }, { id: idOf(2) }, { id: idOf(3) }]);
    expect(mockRecipe.mock.calls.map(([id]) => id)).toEqual([idOf(2), idOf(3)]);
    expect(await offlineRecipes("u1")).toHaveLength(3);

    mockRecipe.mockReset().mockRejectedValue(new Error("réseau"));
    await fillOffline("u1", [{ id: idOf(4) }, { id: idOf(5) }]);
    expect(mockRecipe).toHaveBeenCalledTimes(1);
  });
});
