/**
 * Constantes métier partagées entre l'app et l'API. Les tables Postgres (enums) et les schémas Zod
 * sont générés à partir de ces listes : une seule source de vérité (docs/SPEC.md §8).
 */

export const APP_NAME = "Feuilleté";
/** Identifiant technique sans accent : schéma de lien, préfixes de stockage. */
export const APP_SLUG = "feuillete";
/** Identifiant Android sur Google Play : définitif dès le premier envoi d'un build. */
export const ANDROID_PACKAGE = "com.feuillete.myapp";
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;

export const UNITS = [
  "g",
  "kg",
  "ml",
  "cl",
  "l",
  "tsp",
  "tbsp",
  "pinch",
  "piece",
  "clove",
  "slice",
  "bunch",
  "sachet",
  "to_taste",
] as const;
export type Unit = (typeof UNITS)[number];

/** Libellés français des unités (singulier, pluriel). */
export const UNIT_LABELS: Record<Unit, { one: string; many: string }> = {
  g: { one: "g", many: "g" },
  kg: { one: "kg", many: "kg" },
  ml: { one: "ml", many: "ml" },
  cl: { one: "cl", many: "cl" },
  l: { one: "l", many: "l" },
  tsp: { one: "c. à café", many: "c. à café" },
  tbsp: { one: "c. à soupe", many: "c. à soupe" },
  pinch: { one: "pincée", many: "pincées" },
  piece: { one: "", many: "" },
  clove: { one: "gousse", many: "gousses" },
  slice: { one: "tranche", many: "tranches" },
  bunch: { one: "botte", many: "bottes" },
  sachet: { one: "sachet", many: "sachets" },
  to_taste: { one: "à volonté", many: "à volonté" },
};

/** Familles d'unités : on ne fusionne ou ne convertit qu'à l'intérieur d'une même famille. */
export const UNIT_FAMILY = {
  g: "mass",
  kg: "mass",
  ml: "volume",
  cl: "volume",
  l: "volume",
  tsp: "spoon",
  tbsp: "spoon",
  pinch: "pinch",
  piece: "count",
  clove: "count",
  slice: "count",
  bunch: "count",
  sachet: "count",
  to_taste: "to_taste",
} as const satisfies Record<Unit, string>;
export type UnitFamily = (typeof UNIT_FAMILY)[Unit];

/** Facteur vers l'unité de base de la famille (g pour la masse, ml pour le volume). */
export const UNIT_TO_BASE: Partial<Record<Unit, number>> = { g: 1, kg: 1000, ml: 1, cl: 10, l: 1000 };

/** Rayons, dans l'ordre fixe du MVP. */
export const AISLES = [
  "produce",
  "butcher",
  "fishmonger",
  "dairy",
  "savory_grocery",
  "sweet_grocery",
  "bakery",
  "frozen",
  "drinks",
  "misc",
] as const;
export type Aisle = (typeof AISLES)[number];
export const AISLE_LABELS: Record<Aisle, string> = {
  produce: "Fruits & légumes",
  butcher: "Boucherie",
  fishmonger: "Poissonnerie",
  dairy: "Crèmerie",
  savory_grocery: "Épicerie salée",
  sweet_grocery: "Épicerie sucrée",
  bakery: "Boulangerie",
  frozen: "Surgelés",
  drinks: "Boissons",
  misc: "Divers",
};

export const DIFFICULTIES = ["easy", "medium", "chef"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const DIFFICULTY_LABELS: Record<Difficulty, string> = { easy: "Facile", medium: "Moyen", chef: "Chef" };

/** Budget : 1 = €, 2 = €€, 3 = €€€. */
export const BUDGETS = [1, 2, 3] as const;
export type Budget = (typeof BUDGETS)[number];

export const VISIBILITIES = ["public", "followers", "private"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const RECIPE_STATUSES = ["draft", "published"] as const;
export type RecipeStatus = (typeof RECIPE_STATUSES)[number];

export const DISH_TYPES = ["starter", "main", "dessert", "side", "breakfast", "snack", "drink", "sauce", "bread"] as const;
export type DishType = (typeof DISH_TYPES)[number];
export const DISH_TYPE_LABELS: Record<DishType, string> = {
  starter: "Entrée",
  main: "Plat",
  dessert: "Dessert",
  side: "Accompagnement",
  breakfast: "Petit-déj",
  snack: "Goûter",
  drink: "Boisson",
  sauce: "Sauce",
  bread: "Pain",
};

export const DIETS = ["vegetarian", "vegan", "pescatarian", "gluten_free", "lactose_free", "halal", "kosher"] as const;
export type Diet = (typeof DIETS)[number];
export const DIET_LABELS: Record<Diet, string> = {
  vegetarian: "Végétarien",
  vegan: "Végan",
  pescatarian: "Pescétarien",
  gluten_free: "Sans gluten",
  lactose_free: "Sans lactose",
  halal: "Halal",
  kosher: "Casher",
};

/** Les 14 allergènes à déclaration obligatoire (règlement UE 1169/2011). */
export const ALLERGENS = [
  "gluten",
  "crustaceans",
  "eggs",
  "fish",
  "peanuts",
  "soy",
  "milk",
  "nuts",
  "celery",
  "mustard",
  "sesame",
  "sulphites",
  "lupin",
  "molluscs",
] as const;
export type Allergen = (typeof ALLERGENS)[number];
export const ALLERGEN_LABELS: Record<Allergen, string> = {
  gluten: "Gluten",
  crustaceans: "Crustacés",
  eggs: "Œufs",
  fish: "Poisson",
  peanuts: "Arachides",
  soy: "Soja",
  milk: "Lait",
  nuts: "Fruits à coque",
  celery: "Céleri",
  mustard: "Moutarde",
  sesame: "Sésame",
  sulphites: "Sulfites",
  lupin: "Lupin",
  molluscs: "Mollusques",
};

export const CRAVINGS = ["quick", "cheap", "veggie", "comfort", "light", "batch", "festive"] as const;
export type Craving = (typeof CRAVINGS)[number];
export const CRAVING_LABELS: Record<Craving, string> = {
  quick: "Rapide",
  cheap: "Pas cher",
  veggie: "Végé",
  comfort: "Réconfortant",
  light: "Léger",
  batch: "Batch cooking",
  festive: "Pour recevoir",
};

export const FOLLOW_STATUSES = ["pending", "accepted"] as const;
export type FollowStatus = (typeof FOLLOW_STATUSES)[number];

export const REPORT_TARGETS = ["recipe", "comment", "stamp", "user"] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];
export const REPORT_REASONS = ["spam", "offensive", "harassment", "copyright", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_STATUSES = ["open", "resolved", "dismissed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
/** Un contenu est masqué automatiquement à partir de ce nombre de signalements de comptes distincts. */
export const AUTO_HIDE_REPORT_THRESHOLD = 3;

export const NOTIFICATION_TYPES = ["stamp", "follow", "follow_request", "comment", "reply", "timer", "evening_suggestion"] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
/** Réglages par défaut (docs/SPEC.md §8) : la suggestion du soir est désactivée. */
export const DEFAULT_NOTIFICATION_PREFS: Record<NotificationType, boolean> = {
  stamp: true,
  follow: true,
  follow_request: true,
  comment: true,
  reply: true,
  timer: true,
  evening_suggestion: false,
};

/** Ingrédients ignorés par défaut dans « Dans mon frigo » (réglable par l'utilisateur). */
export const DEFAULT_PANTRY_STAPLES = ["sel", "poivre", "huile", "eau", "sucre"];

/** Limites de saisie. */
export const LIMITS = {
  recipePhotos: 3,
  titleMax: 120,
  tipMax: 500,
  stepMax: 1500,
  commentMax: 1000,
  bioMax: 160,
  servingsMax: 50,
  ingredientsMax: 60,
  stepsMax: 40,
  stampHeavyUseThreshold: 5,
} as const;
