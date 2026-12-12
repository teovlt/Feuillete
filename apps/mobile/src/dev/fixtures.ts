/**
 * Données d'exemple aux types de l'API, pour le catalogue du design system et les tests des composants.
 * Rien ici n'est envoyé au serveur.
 */
import {
  type AppNotification,
  type FeedItem,
  type RecipeCard,
  type RecipeDetail,
  type ShoppingItem,
  type UserSummary,
} from "@feuillete/shared";

const NOW = "2026-12-12T18:00:00.000Z";
const hoursAgo = (h: number) => new Date(new Date(NOW).getTime() - h * 3_600_000).toISOString();

export const fixtureNow = new Date(NOW);

export const lea: UserSummary = { id: "u-lea", name: "Léa Martin", username: "lea.cuisine", image: null };
export const hugo: UserSummary = { id: "u-hugo", name: "Hugo Bernard", username: "hugo.b", image: null };
export const camille: UserSummary = { id: "u-camille", name: "Camille Leroy", username: "camille.patisse", image: null };
export const malik: UserSummary = { id: "u-malik", name: "Malik Tazi", username: "malik.mijote", image: null };

export const gratin: RecipeCard = {
  id: "00000000-0000-4000-8000-000000000001",
  title: "Le gratin de poireaux de Mamie",
  cover: null,
  totalMinutes: 45,
  difficulty: "easy",
  budget: 1,
  dishType: "main",
  diets: ["vegetarian"],
  visibility: "public",
  status: "published",
  seasonal: true,
  hidden: false,
  stampersCount: 128,
  ratingAvg: 4.8,
  ratingCount: 52,
  author: lea,
  publishedAt: hoursAgo(72),
  updatedAt: hoursAgo(72),
};

export const quiche: RecipeCard = {
  ...gratin,
  id: "00000000-0000-4000-8000-000000000002",
  title: "Quiche poireaux-lardons",
  seasonal: false,
  totalMinutes: 75,
  ratingAvg: 4.5,
  stampersCount: 31,
  author: malik,
  diets: [],
};
export const flammekueche: RecipeCard = {
  ...gratin,
  id: "00000000-0000-4000-8000-000000000003",
  title: "Flammekueche",
  seasonal: false,
  totalMinutes: 35,
  ratingAvg: null,
  ratingCount: 0,
  stampersCount: 0,
  author: hugo,
  difficulty: "medium",
};
export const veloute: RecipeCard = {
  ...gratin,
  id: "00000000-0000-4000-8000-000000000004",
  title: "Velouté de potimarron",
  totalMinutes: 30,
  author: camille,
};
export const vinaigrette: RecipeCard = {
  ...gratin,
  id: "00000000-0000-4000-8000-000000000005",
  title: "Poireaux vinaigrette",
  totalMinutes: 20,
  seasonal: true,
};
export const draft: RecipeCard = {
  ...gratin,
  id: "00000000-0000-4000-8000-000000000006",
  title: "Tarte tatin (essai)",
  status: "draft",
  publishedAt: null,
  stampersCount: 0,
  ratingAvg: null,
};

export const steps: RecipeDetail["steps"] = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    text: "Fais fondre les poireaux dans le beurre, à feu doux, avec une pincée de sel.",
    timerSeconds: 720,
    photoKey: null,
    photo: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    text: "Ajoute la crème et la muscade, mélange, puis verse dans le plat.",
    timerSeconds: null,
    photoKey: null,
    photo: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000103",
    text: "Parsème de gruyère et enfourne à 200 °C jusqu'à ce que ça gratine.",
    timerSeconds: 1500,
    photoKey: null,
    photo: null,
  },
];

export const ingredients: RecipeDetail["ingredients"] = [
  { id: "i1", ingredientId: null, name: "poireaux", quantity: 3, unit: null, note: null, group: null, isMain: true, aisle: "produce" },
  {
    id: "i2",
    ingredientId: null,
    name: "crème fraîche",
    quantity: 20,
    unit: "cl",
    note: "épaisse",
    group: null,
    isMain: false,
    aisle: "dairy",
  },
  { id: "i3", ingredientId: null, name: "gruyère râpé", quantity: 80, unit: "g", note: null, group: null, isMain: false, aisle: "dairy" },
  {
    id: "i4",
    ingredientId: null,
    name: "muscade",
    quantity: 1,
    unit: "pinch",
    note: null,
    group: null,
    isMain: false,
    aisle: "savory_grocery",
  },
];

const source = [{ recipeId: gratin.id, title: "Gratin de Mamie", servings: 4 }];
export const shoppingItems: ShoppingItem[] = [
  {
    id: "s1",
    label: "Poireaux",
    quantity: 6,
    unit: null,
    aisle: "produce",
    checked: false,
    sources: [...source, { recipeId: quiche.id, title: "Quiche", servings: 4 }],
    updatedAt: NOW,
  },
  { id: "s2", label: "Pommes", quantity: 1, unit: "kg", aisle: "produce", checked: true, sources: [], updatedAt: NOW },
  { id: "s3", label: "Crème fraîche", quantity: 40, unit: "cl", aisle: "dairy", checked: false, sources: source, updatedAt: NOW },
  { id: "s4", label: "Gruyère râpé", quantity: 150, unit: "g", aisle: "dairy", checked: true, sources: source, updatedAt: NOW },
  { id: "s5", label: "Sel", quantity: null, unit: "to_taste", aisle: "savory_grocery", checked: false, sources: [], updatedAt: NOW },
];

export const notifications: AppNotification[] = [
  {
    id: "00000000-0000-4000-8000-000000000201",
    type: "stamp",
    actor: lea,
    recipe: { id: gratin.id, title: gratin.title, cover: null },
    commentId: null,
    text: "Léa a tamponné ta recette Gratin de poireaux",
    read: false,
    createdAt: hoursAgo(2),
  },
  {
    id: "00000000-0000-4000-8000-000000000202",
    type: "follow",
    actor: hugo,
    recipe: null,
    commentId: null,
    text: "Hugo s'est abonné à ton carnet",
    read: true,
    createdAt: hoursAgo(30),
  },
];

export const feedItem: FeedItem = {
  type: "stamp",
  id: "00000000-0000-4000-8000-000000000301",
  at: hoursAgo(2),
  user: hugo,
  recipe: gratin,
  stamp: { rating: 5, comment: "Je le refais dimanche", photo: null },
};
