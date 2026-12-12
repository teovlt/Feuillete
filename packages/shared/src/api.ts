/**
 * Contrat de l'API /v1 : entrées et réponses. L'API valide et sérialise avec ces schémas (un champ absent
 * du schéma de réponse n'est jamais envoyé), et l'app en tire ses types.
 */
import { z } from "zod";

import {
  AISLES,
  ALLERGENS,
  CRAVINGS,
  DIETS,
  DIFFICULTIES,
  DISH_TYPES,
  LIMITS,
  NOTIFICATION_TYPES,
  RECIPE_STATUSES,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGETS,
  UNITS,
  VISIBILITIES,
} from "./constants";
import { storageKeySchema, usernameSchema } from "./schemas";

/* ───────────── Communs ───────────── */

const date = z.string();
const url = z.string();

export const pageQuerySchema = z.object({
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type PageQuery = z.infer<typeof pageQuerySchema>;

export const page = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item), nextCursor: z.string().nullable() });
export type Page<T> = { items: T[]; nextCursor: string | null };

export const okSchema = z.object({ ok: z.literal(true) });
export const idParamSchema = z.object({ id: z.uuid() });
export const usernameParamSchema = z.object({ username: z.string().min(1).max(40) });

export const userSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  username: z.string().nullable(),
  image: url.nullable(),
});
export type UserSummary = z.infer<typeof userSummarySchema>;

/* ───────────── Envoi de photos ───────────── */

export const uploadSchema = z.object({ key: storageKeySchema, url, width: z.number(), height: z.number() });
export type Upload = z.infer<typeof uploadSchema>;

/* ───────────── Moi : profil et préférences ───────────── */

export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    username: usernameSchema,
    /** Photo de profil : une clé d'envoi à moi, ou null pour la retirer. Jamais une URL externe. */
    avatarKey: storageKeySchema.nullable(),
    bio: z.string().trim().max(LIMITS.bioMax).nullable(),
    city: z.string().trim().max(60).nullable(),
    isPrivate: z.boolean(),
  })
  .partial()
  .strict();
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

const notificationPrefsSchema = z.object(Object.fromEntries(NOTIFICATION_TYPES.map((t) => [t, z.boolean()]))) as z.ZodObject<
  Record<(typeof NOTIFICATION_TYPES)[number], z.ZodBoolean>
>;

export const preferencesSchema = z.object({
  diets: z.array(z.enum(DIETS)),
  allergies: z.array(z.enum(ALLERGENS)),
  cravings: z.array(z.enum(CRAVINGS)),
  pantryStaples: z.array(z.string()),
  notificationPrefs: notificationPrefsSchema,
});
export type Preferences = z.infer<typeof preferencesSchema>;

export const preferencesUpdateSchema = z
  .object({
    diets: z.array(z.enum(DIETS)).max(DIETS.length),
    allergies: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length),
    cravings: z.array(z.enum(CRAVINGS)).max(CRAVINGS.length),
    pantryStaples: z.array(z.string().trim().min(1).max(40)).max(30),
    notificationPrefs: notificationPrefsSchema.partial().strict(),
  })
  .partial()
  .strict();
export type PreferencesUpdate = z.infer<typeof preferencesUpdateSchema>;

export const meDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  username: z.string().nullable(),
  image: url.nullable(),
  role: z.string().nullable(),
  profile: z.object({
    bio: z.string().nullable(),
    city: z.string().nullable(),
    isPrivate: z.boolean(),
    onboarded: z.boolean(),
  }),
  preferences: preferencesSchema,
  /** stamps : recettes différentes que j'ai tamponnées (même calcul que le profil public). */
  counts: z.object({
    recipes: z.number(),
    stamps: z.number(),
    followers: z.number(),
    following: z.number(),
    pendingRequests: z.number(),
  }),
});
export type MeDetail = z.infer<typeof meDetailSchema>;
/** Réponse de GET /v1/me. */
export const meSchema = meDetailSchema;
export type Me = MeDetail;

/* ───────────── Personnes ───────────── */

export const relationshipSchema = z.object({
  /** Mon abonnement à cette personne. */
  following: z.enum(["none", "pending", "accepted"]),
  /** Son abonnement à moi. */
  followsMe: z.boolean(),
  blocked: z.boolean(),
  isMe: z.boolean(),
});

export const profileViewSchema = userSummarySchema.extend({
  bio: z.string().nullable(),
  city: z.string().nullable(),
  isPrivate: z.boolean(),
  /** Faux si le compte est privé et que je ne suis pas abonné : on n'affiche alors que l'en-tête. */
  canSeeContent: z.boolean(),
  counts: z.object({ recipes: z.number(), stamps: z.number(), followers: z.number(), following: z.number() }),
  relationship: relationshipSchema,
  /** Lien de partage du profil (/u/:pseudo, page web avec aperçu qui s'ouvre dans l'app). */
  shareUrl: url,
});
export type ProfileView = z.infer<typeof profileViewSchema>;

export const personSchema = userSummarySchema.extend({ bio: z.string().nullable(), following: relationshipSchema.shape.following });
export type Person = z.infer<typeof personSchema>;

export const userSearchQuerySchema = pageQuerySchema.extend({ q: z.string().trim().min(1).max(60) });

export const followResultSchema = z.object({ status: z.enum(["pending", "accepted"]) });

/* ───────────── Ingrédients ───────────── */

export const ingredientSuggestionSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  plural: z.string().nullable(),
  aisle: z.enum(AISLES),
});
export type IngredientSuggestion = z.infer<typeof ingredientSuggestionSchema>;

export const parseLinesInputSchema = z.object({ lines: z.array(z.string().max(200)).min(1).max(LIMITS.ingredientsMax) }).strict();

export const parsedLineSchema = z.object({
  input: z.string(),
  ingredientId: z.uuid().nullable(),
  name: z.string(),
  quantity: z.number().nullable(),
  unit: z.enum(UNITS).nullable(),
  note: z.string().nullable(),
  aisle: z.enum(AISLES),
});
export type ParsedLine = z.infer<typeof parsedLineSchema>;

/* ───────────── Recettes ───────────── */

export const recipeCardSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  cover: url.nullable(),
  totalMinutes: z.number(),
  difficulty: z.enum(DIFFICULTIES),
  budget: z.number(),
  dishType: z.enum(DISH_TYPES),
  diets: z.array(z.string()),
  visibility: z.enum(VISIBILITIES),
  status: z.enum(RECIPE_STATUSES),
  /** De saison ce mois-ci. */
  seasonal: z.boolean(),
  /** Masquée par la modération (visible seulement par l'auteur). */
  hidden: z.boolean(),
  stampersCount: z.number(),
  ratingAvg: z.number().nullable(),
  ratingCount: z.number(),
  author: userSummarySchema,
  publishedAt: date.nullable(),
  updatedAt: date,
});
export type RecipeCard = z.infer<typeof recipeCardSchema>;

export const recipeDetailSchema = recipeCardSchema.extend({
  prepMinutes: z.number(),
  cookMinutes: z.number(),
  servings: z.number(),
  tip: z.string().nullable(),
  seasonMonths: z.array(z.number()),
  allergens: z.array(z.string()),
  commentCount: z.number(),
  photos: z.array(z.object({ key: z.string(), url, width: z.number().nullable(), height: z.number().nullable() })),
  ingredients: z.array(
    z.object({
      id: z.uuid(),
      ingredientId: z.uuid().nullable(),
      name: z.string(),
      quantity: z.number().nullable(),
      unit: z.enum(UNITS).nullable(),
      note: z.string().nullable(),
      group: z.string().nullable(),
      isMain: z.boolean(),
      aisle: z.enum(AISLES),
    }),
  ),
  steps: z.array(
    z.object({
      id: z.uuid(),
      text: z.string(),
      timerSeconds: z.number().nullable(),
      photoKey: z.string().nullable(),
      photo: url.nullable(),
    }),
  ),
  viewer: z.object({
    isAuthor: z.boolean(),
    saved: z.boolean(),
    /** Nombre de fois où j'ai tamponné la recette (« fait 3 fois »). */
    stampCount: z.number(),
    lastRating: z.number().nullable(),
    /** La tache de café : je l'ai faite 5 fois ou plus. Visible par moi seul. */
    coffeeStain: z.boolean(),
    notebookIds: z.array(z.uuid()),
    /** Mon abonnement à l'auteur (bouton « Suivre » de la fiche) ; « none » pour ma propre recette. */
    followingAuthor: relationshipSchema.shape.following,
  }),
  shareUrl: url,
  createdAt: date,
});
export type RecipeDetail = z.infer<typeof recipeDetailSchema>;

export const myRecipesQuerySchema = pageQuerySchema.extend({ status: z.enum(RECIPE_STATUSES).optional() });

const csv = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.array(z.enum(values)), z.string()])
    .transform((v) => (Array.isArray(v) ? v : v.split(",").filter(Boolean)))
    .pipe(z.array(z.enum(values)).max(values.length));

export const recipeSearchQuerySchema = pageQuerySchema.extend({
  q: z.string().trim().max(100).optional(),
  maxMinutes: z.coerce.number().int().min(1).max(1440).optional(),
  budget: z.coerce.number().int().min(1).max(3).optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  diets: csv(DIETS).optional(),
  excludeAllergens: csv(ALLERGENS).optional(),
  dishType: z.enum(DISH_TYPES).optional(),
  seasonal: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  sort: z.enum(["relevance", "recent", "popular", "quickest"]).default("relevance"),
});
export type RecipeSearchQuery = z.input<typeof recipeSearchQuerySchema>;

export const fridgeInputSchema = z
  .object({
    /** Ce que j'ai : des noms libres (« poireaux ») ou des ingrédients du référentiel. */
    have: z.array(z.string().trim().min(1).max(80)).min(1).max(40),
    maxMissing: z.number().int().min(0).max(3).default(3),
  })
  .strict();

export const fridgeResultSchema = z.object({
  items: z.array(
    z.object({
      recipe: recipeCardSchema,
      missingCount: z.number(),
      /** Les ingrédients manquants, 3 au plus. */
      missing: z.array(z.string()),
    }),
  ),
});
export type FridgeResult = z.infer<typeof fridgeResultSchema>;

export const forYouSchema = z.object({
  moment: z.enum(["morning", "noon", "afternoon", "evening"]),
  tonight: z.array(recipeCardSchema),
  seasonal: z.array(recipeCardSchema),
  friendsCooked: z.array(z.object({ recipe: recipeCardSchema, user: userSummarySchema, stampedAt: date })),
  trending: z.array(recipeCardSchema),
});
export type ForYou = z.infer<typeof forYouSchema>;

export const feedItemSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("stamp"),
    id: z.uuid(),
    at: date,
    user: userSummarySchema,
    recipe: recipeCardSchema,
    stamp: z.object({ rating: z.number().nullable(), comment: z.string().nullable(), photo: url.nullable() }),
  }),
  z.object({ type: z.literal("recipe"), id: z.uuid(), at: date, user: userSummarySchema, recipe: recipeCardSchema }),
]);
export type FeedItem = z.infer<typeof feedItemSchema>;

/* ───────────── Tampons ───────────── */

export const stampInputSchema = z
  .object({
    rating: z.number().int().min(1).max(5).nullable().default(null),
    comment: z.string().trim().max(LIMITS.commentMax).nullable().default(null),
    tip: z.string().trim().max(LIMITS.tipMax).nullable().default(null),
    photoKey: storageKeySchema.nullable().default(null),
    notifyAuthor: z.boolean().default(true),
  })
  .strict();
export type StampInput = z.input<typeof stampInputSchema>;

export const stampSchema = z.object({
  id: z.uuid(),
  recipeId: z.uuid(),
  user: userSummarySchema,
  rating: z.number().nullable(),
  comment: z.string().nullable(),
  tip: z.string().nullable(),
  photo: url.nullable(),
  createdAt: date,
});
export type Stamp = z.infer<typeof stampSchema>;

export const stampResultSchema = z.object({ stamp: stampSchema, stampCount: z.number(), coffeeStain: z.boolean() });

export const myStampedSchema = z.object({
  recipe: recipeCardSchema,
  stampCount: z.number(),
  lastStampedAt: date,
  lastRating: z.number().nullable(),
});
export type MyStamped = z.infer<typeof myStampedSchema>;

/* ───────────── Commentaires ───────────── */

export const commentInputSchema = z
  .object({
    body: z.string().trim().min(1).max(LIMITS.commentMax),
    parentId: z.uuid().nullable().default(null),
  })
  .strict();

export type CommentInput = z.input<typeof commentInputSchema>;

export const commentEditSchema = z.object({ body: z.string().trim().min(1).max(LIMITS.commentMax) }).strict();

const commentBase = z.object({
  id: z.uuid(),
  recipeId: z.uuid(),
  parentId: z.uuid().nullable(),
  author: userSummarySchema,
  body: z.string(),
  edited: z.boolean(),
  createdAt: date,
  canDelete: z.boolean(),
});
export const commentSchema = commentBase.extend({ replies: z.array(commentBase) });
export type Comment = z.infer<typeof commentSchema>;

/* ───────────── Mon carnet ───────────── */

export const notebookInputSchema = z.object({ name: z.string().trim().min(1).max(60) }).strict();
export const notebookSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  recipeCount: z.number(),
  covers: z.array(url),
  createdAt: date,
});
export type Notebook = z.infer<typeof notebookSchema>;

/* ───────────── Courses ───────────── */

export const shoppingItemSchema = z.object({
  id: z.uuid(),
  label: z.string(),
  quantity: z.number().nullable(),
  unit: z.enum(UNITS).nullable(),
  aisle: z.enum(AISLES),
  checked: z.boolean(),
  sources: z.array(z.object({ recipeId: z.string(), title: z.string().nullable(), servings: z.number() })),
  updatedAt: date,
});
export type ShoppingItem = z.infer<typeof shoppingItemSchema>;

export const shoppingListSchema = z.object({
  aisles: z.array(z.object({ aisle: z.enum(AISLES), label: z.string(), items: z.array(shoppingItemSchema) })),
  total: z.number(),
  checked: z.number(),
});
export type ShoppingList = z.infer<typeof shoppingListSchema>;

export const shoppingAddRecipeSchema = z
  .object({
    recipeId: z.uuid(),
    servings: z.number().int().min(1).max(LIMITS.servingsMax),
    /** Lignes cochées dans la feuille « Ajouter aux courses » ; absentes = toutes. */
    ingredientIds: z.array(z.uuid()).max(LIMITS.ingredientsMax).optional(),
  })
  .strict();

export const shoppingItemInputSchema = z
  .object({
    /** Identifiant choisi par l'app : un article créé hors ligne n'est jamais créé deux fois. */
    id: z.uuid().optional(),
    label: z.string().trim().min(1).max(80),
    quantity: z.number().positive().max(100000).nullable().default(null),
    unit: z.enum(UNITS).nullable().default(null),
  })
  .strict();

export const shoppingItemPatchSchema = z
  .object({
    label: z.string().trim().min(1).max(80),
    quantity: z.number().positive().max(100000).nullable(),
    unit: z.enum(UNITS).nullable(),
    checked: z.boolean(),
  })
  .partial()
  .strict();

/* ───────────── Notifications ───────────── */

export const notificationSchema = z.object({
  id: z.uuid(),
  type: z.enum(NOTIFICATION_TYPES),
  actor: userSummarySchema.nullable(),
  recipe: z.object({ id: z.uuid(), title: z.string(), cover: url.nullable() }).nullable(),
  commentId: z.uuid().nullable(),
  /** Texte prêt à afficher : « Léa a tamponné ta recette Gratin de poireaux ». */
  text: z.string(),
  read: z.boolean(),
  createdAt: date,
});
export type AppNotification = z.infer<typeof notificationSchema>;

/**
 * Données jointes à une notification push : de quoi ouvrir le bon écran quand on la touche (la recette, ses
 * commentaires, le profil de l'auteur de l'action, les demandes d'abonnement) et la marquer comme lue.
 * `grouped` : push de regroupement (plus de 3 tampons en une heure), qui ouvre la liste des notifications.
 */
export const pushDataSchema = z.object({
  notificationId: z.uuid().nullable().default(null),
  type: z.enum(NOTIFICATION_TYPES),
  recipeId: z.uuid().nullable().default(null),
  commentId: z.uuid().nullable().default(null),
  actorUsername: z.string().nullable().default(null),
  grouped: z.boolean().default(false),
});
export type PushData = z.infer<typeof pushDataSchema>;

export const markReadSchema = z.object({ ids: z.array(z.uuid()).max(100).optional() }).strict();
export const pushTokenInputSchema = z.object({ token: z.string().min(10).max(300), platform: z.enum(["android", "ios", "web"]) }).strict();

/* ───────────── Modération ───────────── */

export const reportInputSchema = z
  .object({
    targetType: z.enum(REPORT_TARGETS),
    targetId: z.string().min(1).max(64),
    reason: z.enum(REPORT_REASONS),
    details: z.string().trim().max(500).nullable().default(null),
  })
  .strict();

export type ReportInput = z.input<typeof reportInputSchema>;

export const adminReportSchema = z.object({
  targetType: z.enum(REPORT_TARGETS),
  targetId: z.string(),
  status: z.enum(REPORT_STATUSES),
  reportCount: z.number(),
  reasons: z.array(z.enum(REPORT_REASONS)),
  details: z.array(z.string()),
  hidden: z.boolean(),
  /** Aperçu du contenu signalé ; l'identité des personnes qui signalent n'est jamais renvoyée. */
  preview: z.object({ title: z.string(), excerpt: z.string().nullable(), author: userSummarySchema.nullable() }),
  firstReportedAt: date,
});
export type AdminReport = z.infer<typeof adminReportSchema>;

export const adminDecisionSchema = z.object({ action: z.enum(["hide", "restore", "dismiss"]) }).strict();

export const adminIngredientSchema = ingredientSuggestionSchema.extend({
  status: z.enum(["approved", "pending"]),
  seasonMonths: z.array(z.number()),
  allergens: z.array(z.string()),
  usageCount: z.number(),
});
export const adminIngredientUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    plural: z.string().trim().max(80).nullable(),
    aisle: z.enum(AISLES),
    seasonMonths: z.array(z.number().int().min(1).max(12)).max(12),
    allergens: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length),
    status: z.enum(["approved", "pending"]),
  })
  .partial()
  .strict();
