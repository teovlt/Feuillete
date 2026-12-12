import { z } from "zod";

import { ALLERGENS, BUDGETS, CRAVINGS, DIETS, DIFFICULTIES, DISH_TYPES, LIMITS, UNITS, VISIBILITIES } from "./constants";

/** Clé d'un fichier envoyé par l'utilisateur via POST /v1/uploads (jamais une URL externe). */
export const storageKeySchema = z.string().regex(/^u\/[A-Za-z0-9_-]+\/[a-f0-9-]{36}\.webp$/, "Photo invalide.");

/** Email normalisé : espaces retirés et minuscules avant la validation. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Adresse email invalide."));

/** Pseudos réservés : routes de l'API (/users/search…), compte officiel et rôles de l'équipe. */
const RESERVED_USERNAMES = new Set(["search", "suggested", "me", "admin", "api", "feuillete", "support", "moderation", "aide", "help"]);

/** @pseudo : 3 à 24 caractères, minuscules, chiffres, point et tiret bas. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._]{3,24}$/, "3 à 24 caractères : lettres, chiffres, point ou tiret bas.")
  .refine((v) => !/^[._]|[._]$/.test(v), "Le pseudo ne peut pas commencer ni finir par un point ou un tiret bas.")
  .refine((v) => !RESERVED_USERNAMES.has(v), "Ce pseudo est réservé.");

export const passwordSchema = z.string().min(10, "10 caractères minimum.").max(128);

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Ton prénom ou ton nom.").max(60),
  email: emailSchema,
  username: usernameSchema,
  password: passwordSchema,
  acceptTerms: z.literal(true, "Il faut accepter les conditions pour créer un compte."),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Mot de passe requis."),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const ingredientLineSchema = z
  .object({
    ingredientId: z.uuid().nullable().default(null),
    name: z.string().trim().min(1).max(80),
    quantity: z.number().positive().max(100000).nullable(),
    unit: z.enum(UNITS).nullable(),
    note: z.string().trim().max(120).nullable().default(null),
    group: z.string().trim().max(60).nullable().default(null),
    /** Ingrédient principal : décide si la recette est « de saison ». */
    isMain: z.boolean().default(false),
  })
  .strict()
  .refine((l) => l.unit !== "to_taste" || l.quantity === null, { message: "« À volonté » n'a pas de quantité.", path: ["quantity"] });
export type IngredientLineInput = z.infer<typeof ingredientLineSchema>;

export const stepSchema = z
  .object({
    text: z.string().trim().min(1).max(LIMITS.stepMax),
    timerSeconds: z.number().int().positive().max(86400).nullable().default(null),
    photoKey: storageKeySchema.nullable().default(null),
  })
  .strict();
export type StepInput = z.infer<typeof stepSchema>;

const recipeFields = {
  title: z.string().trim().min(3, "3 caractères minimum.").max(LIMITS.titleMax),
  prepMinutes: z.number().int().min(0).max(1440),
  cookMinutes: z.number().int().min(0).max(1440),
  servings: z.number().int().min(1).max(LIMITS.servingsMax),
  difficulty: z.enum(DIFFICULTIES),
  budget: z.union(BUDGETS.map((b) => z.literal(b)) as [z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>]),
  dishType: z.enum(DISH_TYPES),
  diets: z.array(z.enum(DIETS)).max(DIETS.length),
  visibility: z.enum(VISIBILITIES),
  tip: z.string().trim().max(LIMITS.tipMax).nullable(),
  photos: z.array(storageKeySchema).max(LIMITS.recipePhotos).default([]),
  ingredients: z.array(ingredientLineSchema).min(1, "Au moins un ingrédient.").max(LIMITS.ingredientsMax),
  steps: z.array(stepSchema).min(1, "Au moins une étape.").max(LIMITS.stepsMax),
};

/** Recette complète, exigée pour publier. Les champs inconnus (auteur, notes…) sont refusés. */
export const recipeInputSchema = z.object(recipeFields).strict();

/** Brouillon enregistré en continu : seul un titre est exigé, les listes peuvent être vides. */
export const recipeDraftSchema = z
  .object({
    ...recipeFields,
    title: z.string().trim().min(1, "Un titre, même provisoire.").max(LIMITS.titleMax),
    ingredients: z.array(ingredientLineSchema).max(LIMITS.ingredientsMax),
    steps: z.array(stepSchema).max(LIMITS.stepsMax),
  })
  .strict();
export type RecipeDraftInput = z.infer<typeof recipeDraftSchema>;
export type RecipeInput = z.infer<typeof recipeInputSchema>;

/**
 * Création d'une recette (POST /v1/recipes) : l'app peut choisir l'identifiant. Renvoyer la même création
 * (réseau coupé avant la réponse, brouillon synchronisé au retour du réseau) ne crée jamais de doublon.
 */
export const recipeCreateSchema = recipeDraftSchema.extend({ id: z.uuid().optional() });
export type RecipeCreateInput = z.infer<typeof recipeCreateSchema>;

export const onboardingSchema = z
  .object({
    diets: z.array(z.enum(DIETS)).max(DIETS.length),
    allergies: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length),
    cravings: z.array(z.enum(CRAVINGS)).max(CRAVINGS.length),
  })
  .strict();
export type OnboardingInput = z.infer<typeof onboardingSchema>;

/** Réponse de GET /health. */
export const healthSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  db: z.enum(["up", "down"]),
  version: z.string(),
});
export type Health = z.infer<typeof healthSchema>;
