import { z } from "zod";

import { ALLERGENS, BUDGETS, CRAVINGS, DIETS, DIFFICULTIES, DISH_TYPES, LIMITS, UNITS, VISIBILITIES } from "./constants";

/** Email normalisé : espaces retirés et minuscules avant la validation. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Adresse email invalide."));

/** @pseudo : 3 à 24 caractères, minuscules, chiffres, point et tiret bas. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._]{3,24}$/, "3 à 24 caractères : lettres, chiffres, point ou tiret bas.")
  .refine((v) => !/^[._]|[._]$/.test(v), "Le pseudo ne peut pas commencer ni finir par un point ou un tiret bas.");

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
    ingredientId: z.uuid().nullable(),
    name: z.string().trim().min(1).max(80),
    quantity: z.number().positive().max(100000).nullable(),
    unit: z.enum(UNITS).nullable(),
    note: z.string().trim().max(120).nullable(),
    group: z.string().trim().max(60).nullable(),
  })
  .refine((l) => l.unit !== "to_taste" || l.quantity === null, { message: "« À volonté » n'a pas de quantité.", path: ["quantity"] });
export type IngredientLineInput = z.infer<typeof ingredientLineSchema>;

export const stepSchema = z.object({
  text: z.string().trim().min(1).max(LIMITS.stepMax),
  timerSeconds: z.number().int().positive().max(86400).nullable(),
  photoKey: z.string().max(300).nullable(),
});
export type StepInput = z.infer<typeof stepSchema>;

export const recipeInputSchema = z.object({
  title: z.string().trim().min(3).max(LIMITS.titleMax),
  prepMinutes: z.number().int().min(0).max(1440),
  cookMinutes: z.number().int().min(0).max(1440),
  servings: z.number().int().min(1).max(LIMITS.servingsMax),
  difficulty: z.enum(DIFFICULTIES),
  budget: z.union(BUDGETS.map((b) => z.literal(b)) as [z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>]),
  dishType: z.enum(DISH_TYPES),
  diets: z.array(z.enum(DIETS)).max(DIETS.length),
  visibility: z.enum(VISIBILITIES),
  tip: z.string().trim().max(LIMITS.tipMax).nullable(),
  ingredients: z.array(ingredientLineSchema).min(1).max(LIMITS.ingredientsMax),
  steps: z.array(stepSchema).min(1).max(LIMITS.stepsMax),
});
export type RecipeInput = z.infer<typeof recipeInputSchema>;

export const onboardingSchema = z.object({
  diets: z.array(z.enum(DIETS)),
  allergies: z.array(z.enum(ALLERGENS)),
  cravings: z.array(z.enum(CRAVINGS)),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

/** Réponse de GET /health. */
export const healthSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  db: z.enum(["up", "down"]),
  version: z.string(),
});
export type Health = z.infer<typeof healthSchema>;

/** Réponse de GET /v1/me. */
export const meSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  username: z.string().nullable(),
  image: z.string().nullable(),
  role: z.string().nullable(),
  profile: z.object({
    bio: z.string().nullable(),
    city: z.string().nullable(),
    isPrivate: z.boolean(),
    onboarded: z.boolean(),
  }),
});
export type Me = z.infer<typeof meSchema>;
