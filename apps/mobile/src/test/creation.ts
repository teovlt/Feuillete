/** Données et doublures de test de l'écran Créer (phase 6, lot 4). */
import { type RecipeDetail } from "@feuillete/shared";

import { emptyLine, emptyStep, newRecipeForm, type PhotoState, type RecipeForm } from "@/features/creation/form";
import { gratin, lea } from "@/dev/fixtures";

export const RECIPE_ID = "00000000-0000-4000-8000-00000000abcd";
export const FLOUR_ID = "00000000-0000-4000-8000-0000000000f1";

/** Photo de couverture déjà envoyée : une photo du plat est exigée pour publier. */
export const COVER: PhotoState = {
  id: "cover",
  uri: null,
  key: "u/me/00000000-0000-4000-8000-0000000000c0.webp",
  url: "http://x/cover.webp",
  status: "done",
  progress: 1,
  error: null,
};

/** Une recette complète, prête à publier. */
export function completeForm(patch: Partial<RecipeForm> = {}): RecipeForm {
  return {
    ...newRecipeForm(RECIPE_ID),
    title: "Tarte aux pommes",
    prepMinutes: "20",
    cookMinutes: "35",
    ingredients: [emptyLine("200 g de farine"), emptyLine("4 pommes")],
    steps: [emptyStep("Enfourner 35 min.")],
    photos: [COVER],
    ...patch,
  };
}

/** Fiche renvoyée par l'API pour une recette à moi. */
export function detail(patch: Partial<RecipeDetail> = {}): RecipeDetail {
  return {
    ...gratin,
    id: RECIPE_ID,
    title: "Gratin de poireaux",
    author: lea,
    status: "published",
    prepMinutes: 20,
    cookMinutes: 35,
    servings: 4,
    tip: null,
    seasonMonths: [],
    allergens: [],
    commentCount: 0,
    photos: [{ key: COVER.key!, url: COVER.url!, width: 1200, height: 900 }],
    ingredients: [
      {
        id: "00000000-0000-4000-8000-000000000101",
        ingredientId: null,
        name: "poireaux",
        quantity: 6,
        unit: "piece",
        note: null,
        group: null,
        isMain: true,
        aisle: "produce",
      },
    ],
    steps: [{ id: "00000000-0000-4000-8000-000000000201", text: "Cuire 10 min.", timerSeconds: 600, photoKey: null, photo: null }],
    viewer: { isAuthor: true, saved: false, stampCount: 0, lastRating: null, coffeeStain: false, notebookIds: [], followingAuthor: "none" },
    shareUrl: `http://localhost:4000/r/${RECIPE_ID}`,
    createdAt: "2026-12-12T10:00:00.000Z",
    ...patch,
  };
}

/**
 * expo-file-system en mémoire : le dossier Documents est une simple table nom → contenu, partagée entre les
 * rendus d'un même test (c'est ce qui permet de vérifier qu'un brouillon survit à la fermeture de l'écran).
 */
export const memoryFiles = new Map<string, string>();
export function fileSystemMock() {
  class File {
    private readonly name: string;
    constructor(_dir: unknown, name: string) {
      this.name = name;
    }
    get exists() {
      return memoryFiles.has(this.name);
    }
    create() {
      memoryFiles.set(this.name, "");
    }
    async text() {
      return memoryFiles.get(this.name) ?? "";
    }
    async write(content: string) {
      memoryFiles.set(this.name, content);
    }
  }
  return { File, Paths: { document: "documents" } };
}
