import {
  type Allergen,
  type Craving,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_PANTRY_STAPLES,
  type Diet,
  type NotificationType,
} from "@feuillete/shared";
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import {
  aisleEnum,
  difficultyEnum,
  dishTypeEnum,
  followStatusEnum,
  ingredientStatusEnum,
  notificationTypeEnum,
  platformEnum,
  recipeStatusEnum,
  reportReasonEnum,
  reportStatusEnum,
  reportTargetEnum,
  unitEnum,
  visibilityEnum,
} from "./enums";

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const userRef = () => text().references(() => user.id, { onDelete: "cascade" });

/* ───────────── Profil ───────────── */

export const profile = pgTable("profile", {
  userId: userRef().primaryKey(),
  bio: text(),
  city: text(),
  isPrivate: boolean().notNull().default(false),
  diets: text()
    .array()
    .$type<Diet[]>()
    .notNull()
    .default(sql`'{}'::text[]`),
  allergies: text()
    .array()
    .$type<Allergen[]>()
    .notNull()
    .default(sql`'{}'::text[]`),
  cravings: text()
    .array()
    .$type<Craving[]>()
    .notNull()
    .default(sql`'{}'::text[]`),
  pantryStaples: text()
    .array()
    .notNull()
    .default(sql.raw(`'{${DEFAULT_PANTRY_STAPLES.join(",")}}'::text[]`)),
  notificationPrefs: jsonb().$type<Record<NotificationType, boolean>>().notNull().default(DEFAULT_NOTIFICATION_PREFS),
  termsAcceptedAt: timestamp({ withTimezone: true }),
  onboardedAt: timestamp({ withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ───────────── Référentiel d'ingrédients ───────────── */

export const ingredient = pgTable(
  "ingredient",
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    /** Clé de rapprochement (ingredientKey de @feuillete/shared) : « Œufs » et « oeuf » se retrouvent. */
    key: text().notNull(),
    plural: text(),
    aisle: aisleEnum().notNull().default("misc"),
    /** Mois de saison, 1 à 12. Vide = toute l'année. */
    seasonMonths: smallint()
      .array()
      .notNull()
      .default(sql`'{}'::smallint[]`),
    allergens: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Densité en g/ml, pour les conversions facultatives. */
    density: numeric({ precision: 6, scale: 3, mode: "number" }),
    status: ingredientStatusEnum().notNull().default("approved"),
    createdBy: text().references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("ingredient_key_unique").on(t.key), index("ingredient_key_trgm_idx").using("gin", sql`${t.key} gin_trgm_ops`)],
);

/* ───────────── Photos envoyées ───────────── */

/** Chaque photo envoyée appartient à quelqu'un : on ne peut joindre que les siennes (docs/REFONTE.md §2, faille 3). */
export const upload = pgTable(
  "upload",
  {
    key: text().primaryKey(),
    userId: userRef().notNull(),
    width: integer().notNull(),
    height: integer().notNull(),
    bytes: integer().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("upload_user_idx").on(t.userId)],
);

/* ───────────── Recettes ───────────── */

export const recipe = pgTable(
  "recipe",
  {
    id: uuid().primaryKey().defaultRandom(),
    authorId: userRef().notNull(),
    title: text().notNull(),
    tip: text(),
    prepMinutes: integer().notNull().default(0),
    cookMinutes: integer().notNull().default(0),
    servings: smallint().notNull().default(4),
    difficulty: difficultyEnum().notNull().default("easy"),
    budget: smallint().notNull().default(1),
    dishType: dishTypeEnum().notNull().default("main"),
    diets: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    visibility: visibilityEnum().notNull().default("public"),
    status: recipeStatusEnum().notNull().default("draft"),
    totalMinutes: integer()
      .notNull()
      .generatedAlwaysAs(sql`prep_minutes + cook_minutes`),
    /** Calculés à l'enregistrement depuis le référentiel : mois où les fruits et légumes principaux sont de saison. */
    seasonMonths: smallint()
      .array()
      .notNull()
      .default(sql`'{}'::smallint[]`),
    allergens: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Titre et ingrédients normalisés (sans accents), pour la recherche plein texte. */
    searchText: text().notNull().default(""),
    /** Compteurs tenus à jour par l'API : personnes distinctes qui ont tamponné, note moyenne (dernière note de chacun). */
    stampersCount: integer().notNull().default(0),
    ratingAvg: numeric({ precision: 3, scale: 2, mode: "number" }),
    ratingCount: integer().notNull().default(0),
    commentCount: integer().notNull().default(0),
    /** Masquée par la modération (3 signalements ou décision admin). */
    hiddenAt: timestamp({ withTimezone: true }),
    publishedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("recipe_author_idx").on(t.authorId, t.createdAt),
    index("recipe_feed_idx").on(t.status, t.visibility, t.publishedAt),
    index("recipe_search_trgm_idx").using("gin", sql`${t.searchText} gin_trgm_ops`),
    index("recipe_popular_idx").on(t.stampersCount),
    check("recipe_budget_range", sql`${t.budget} between 1 and 3`),
    check("recipe_servings_range", sql`${t.servings} between 1 and 50`),
    check("recipe_minutes_positive", sql`${t.prepMinutes} >= 0 and ${t.cookMinutes} >= 0`),
  ],
);

export const recipePhoto = pgTable(
  "recipe_photo",
  {
    id: uuid().primaryKey().defaultRandom(),
    recipeId: uuid()
      .notNull()
      .references(() => recipe.id, { onDelete: "cascade" }),
    storageKey: text().notNull(),
    position: smallint().notNull(),
    width: integer(),
    height: integer(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("recipe_photo_position_unique").on(t.recipeId, t.position)],
);

export const recipeIngredient = pgTable(
  "recipe_ingredient",
  {
    id: uuid().primaryKey().defaultRandom(),
    recipeId: uuid()
      .notNull()
      .references(() => recipe.id, { onDelete: "cascade" }),
    position: smallint().notNull(),
    groupLabel: text(),
    /** Null si l'ingrédient n'est pas encore dans le référentiel (texte libre, rayon « Divers »). */
    ingredientId: uuid().references(() => ingredient.id, { onDelete: "set null" }),
    name: text().notNull(),
    quantity: numeric({ precision: 10, scale: 3, mode: "number" }),
    unit: unitEnum(),
    note: text(),
    /** Ingrédient principal : sert à décider si la recette est « de saison ». */
    isMain: boolean().notNull().default(false),
  },
  (t) => [
    uniqueIndex("recipe_ingredient_position_unique").on(t.recipeId, t.position),
    index("recipe_ingredient_ingredient_idx").on(t.ingredientId),
  ],
);

export const recipeStep = pgTable(
  "recipe_step",
  {
    id: uuid().primaryKey().defaultRandom(),
    recipeId: uuid()
      .notNull()
      .references(() => recipe.id, { onDelete: "cascade" }),
    position: smallint().notNull(),
    text: text().notNull(),
    timerSeconds: integer(),
    photoKey: text(),
  },
  (t) => [uniqueIndex("recipe_step_position_unique").on(t.recipeId, t.position)],
);

/* ───────────── Tampons (« Je l'ai fait ») ───────────── */

export const stamp = pgTable(
  "stamp",
  {
    id: uuid().primaryKey().defaultRandom(),
    recipeId: uuid()
      .notNull()
      .references(() => recipe.id, { onDelete: "cascade" }),
    userId: userRef().notNull(),
    /** La note n'existe qu'avec un tampon ; la dernière compte (docs/SPEC.md §8). */
    rating: smallint(),
    comment: text(),
    tip: text(),
    photoKey: text(),
    notifyAuthor: boolean().notNull().default(true),
    hiddenAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("stamp_recipe_idx").on(t.recipeId, t.createdAt),
    index("stamp_user_idx").on(t.userId, t.createdAt),
    check("stamp_rating_range", sql`${t.rating} is null or ${t.rating} between 1 and 5`),
  ],
);

/* ───────────── Social ───────────── */

export const comment = pgTable(
  "comment",
  {
    id: uuid().primaryKey().defaultRandom(),
    recipeId: uuid()
      .notNull()
      .references(() => recipe.id, { onDelete: "cascade" }),
    authorId: userRef().notNull(),
    /** Un seul niveau de réponse : le parent est toujours un commentaire racine. */
    parentId: uuid().references((): AnyPgColumn => comment.id, { onDelete: "cascade" }),
    body: text().notNull(),
    hiddenAt: timestamp({ withTimezone: true }),
    editedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("comment_recipe_idx").on(t.recipeId, t.createdAt), index("comment_parent_idx").on(t.parentId)],
);

export const follow = pgTable(
  "follow",
  {
    followerId: userRef().notNull(),
    followeeId: userRef().notNull(),
    status: followStatusEnum().notNull().default("accepted"),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.followerId, t.followeeId] }),
    index("follow_followee_idx").on(t.followeeId, t.status),
    check("follow_not_self", sql`${t.followerId} <> ${t.followeeId}`),
  ],
);

export const block = pgTable(
  "block",
  {
    blockerId: userRef().notNull(),
    blockedId: userRef().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.blockerId, t.blockedId] }),
    index("block_blocked_idx").on(t.blockedId),
    check("block_not_self", sql`${t.blockerId} <> ${t.blockedId}`),
  ],
);

/* ───────────── Mon carnet ───────────── */

export const savedRecipe = pgTable(
  "saved_recipe",
  {
    userId: userRef().notNull(),
    recipeId: uuid()
      .notNull()
      .references(() => recipe.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.recipeId] })],
);

export const notebook = pgTable(
  "notebook",
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerId: userRef().notNull(),
    name: text().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("notebook_owner_idx").on(t.ownerId)],
);

export const notebookRecipe = pgTable(
  "notebook_recipe",
  {
    notebookId: uuid()
      .notNull()
      .references(() => notebook.id, { onDelete: "cascade" }),
    recipeId: uuid()
      .notNull()
      .references(() => recipe.id, { onDelete: "cascade" }),
    addedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.notebookId, t.recipeId] })],
);

/* ───────────── Liste de courses ───────────── */

export type ShoppingSource = { recipeId: string; servings: number };

export const shoppingItem = pgTable(
  "shopping_item",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userRef().notNull(),
    ingredientId: uuid().references(() => ingredient.id, { onDelete: "set null" }),
    label: text().notNull(),
    quantity: numeric({ precision: 10, scale: 3, mode: "number" }),
    unit: unitEnum(),
    aisle: aisleEnum().notNull().default("misc"),
    checked: boolean().notNull().default(false),
    /** Recettes d'origine de l'article (traçabilité de la fusion). */
    sources: jsonb().$type<ShoppingSource[]>().notNull().default([]),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("shopping_item_user_idx").on(t.userId, t.aisle)],
);

/* ───────────── Modération ───────────── */

export const report = pgTable(
  "report",
  {
    id: uuid().primaryKey().defaultRandom(),
    /** Jamais exposé aux autres utilisateurs (docs/REFONTE.md §2). */
    reporterId: userRef().notNull(),
    targetType: reportTargetEnum().notNull(),
    targetId: text().notNull(),
    reason: reportReasonEnum().notNull(),
    details: text(),
    status: reportStatusEnum().notNull().default("open"),
    resolvedBy: text().references(() => user.id, { onDelete: "set null" }),
    resolvedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("report_once_per_reporter").on(t.reporterId, t.targetType, t.targetId),
    index("report_target_idx").on(t.targetType, t.targetId, t.status),
  ],
);

/* ───────────── Notifications ───────────── */

export const notification = pgTable(
  "notification",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userRef().notNull(),
    type: notificationTypeEnum().notNull(),
    actorId: text().references(() => user.id, { onDelete: "cascade" }),
    recipeId: uuid().references(() => recipe.id, { onDelete: "cascade" }),
    commentId: uuid().references(() => comment.id, { onDelete: "cascade" }),
    data: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    readAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notification_user_idx").on(t.userId, t.createdAt)],
);

export const pushToken = pgTable(
  "push_token",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userRef().notNull(),
    token: text().notNull().unique(),
    platform: platformEnum().notNull(),
    createdAt: createdAt(),
    lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("push_token_user_idx").on(t.userId)],
);
