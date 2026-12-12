/** Données de test de la fiche recette et du mode cuisine. */
import { type Comment, type RecipeDetail, type Stamp } from "@feuillete/shared";

import { gratin, hugo, lea, malik } from "@/dev/fixtures";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const RECIPE_ID = gratin.id;

/** « Le gratin de poireaux de Mamie », pour 4, avec un groupe d'ingrédients et deux étapes minutées sur trois. */
export const recipeDetail = (patch: Partial<RecipeDetail> = {}, viewer: Partial<RecipeDetail["viewer"]> = {}): RecipeDetail => ({
  ...gratin,
  prepMinutes: 15,
  cookMinutes: 30,
  servings: 4,
  tip: "Mamie en met toujours un peu plus !",
  seasonMonths: [10, 11, 12, 1, 2, 3],
  allergens: ["milk"],
  commentCount: 2,
  photos: [],
  ingredients: [
    {
      id: uuid(201),
      ingredientId: null,
      name: "poireaux",
      quantity: 3,
      unit: "piece",
      note: null,
      group: null,
      isMain: true,
      aisle: "produce",
    },
    { id: uuid(202), ingredientId: null, name: "beurre", quantity: 30, unit: "g", note: null, group: null, isMain: false, aisle: "dairy" },
    {
      id: uuid(203),
      ingredientId: null,
      name: "crème fraîche",
      quantity: 20,
      unit: "cl",
      note: "épaisse",
      group: null,
      isMain: false,
      aisle: "dairy",
    },
    {
      id: uuid(204),
      ingredientId: null,
      name: "sel",
      quantity: null,
      unit: "to_taste",
      note: null,
      group: null,
      isMain: false,
      aisle: "savory_grocery",
    },
    {
      id: uuid(205),
      ingredientId: null,
      name: "gruyère râpé",
      quantity: 80,
      unit: "g",
      note: null,
      group: "Pour le dessus",
      isMain: false,
      aisle: "dairy",
    },
  ],
  steps: [
    {
      id: uuid(101),
      text: "Fais fondre les poireaux dans le beurre, à feu doux, avec du sel.",
      timerSeconds: 720,
      photoKey: null,
      photo: null,
    },
    { id: uuid(102), text: "Ajoute la crème, mélange, puis verse dans le plat.", timerSeconds: null, photoKey: null, photo: null },
    { id: uuid(103), text: "Parsème de gruyère et enfourne à 200 °C.", timerSeconds: 1500, photoKey: null, photo: null },
  ],
  viewer: {
    isAuthor: false,
    saved: false,
    stampCount: 0,
    lastRating: null,
    coffeeStain: false,
    notebookIds: [],
    followingAuthor: "none",
    ...viewer,
  },
  shareUrl: `https://feuillete.app/r/${gratin.id}`,
  createdAt: gratin.updatedAt,
  ...patch,
});

export const stampOf = (n: number, patch: Partial<Stamp> = {}): Stamp => ({
  id: uuid(300 + n),
  recipeId: RECIPE_ID,
  user: malik,
  rating: 5,
  comment: `Super ${n}`,
  tip: null,
  photo: null,
  createdAt: "2026-12-12T10:00:00.000Z",
  ...patch,
});

export const commentOf = (n: number, patch: Partial<Comment> = {}): Comment => ({
  id: uuid(400 + n),
  recipeId: RECIPE_ID,
  parentId: null,
  author: n % 2 ? hugo : lea,
  body: `Commentaire ${n}`,
  edited: false,
  createdAt: "2026-12-12T10:00:00.000Z",
  canDelete: false,
  replies: [],
  ...patch,
});
