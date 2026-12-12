import { okSchema, page, parsedLineSchema, recipeCardSchema, type RecipeCreateInput, recipeDetailSchema } from "@feuillete/shared";
import { z } from "zod";

import { apiGet, apiRequest, toQueryString } from "@/lib/api";

const parsedLinesSchema = z.object({ items: z.array(parsedLineSchema) });

/** Appels de l'écran Créer (phase 6, lot 4), à côté de lib/api.ts pour ne pas toucher au fichier partagé. */
export const creationApi = {
  /** Brouillon : l'identifiant choisi par l'app rend l'envoi idempotent (rejeu après une coupure). */
  create: (input: RecipeCreateInput) => apiRequest("POST", "/v1/recipes", recipeDetailSchema, input),
  update: (id: string, input: Omit<RecipeCreateInput, "id">) =>
    apiRequest("PUT", `/v1/recipes/${encodeURIComponent(id)}`, recipeDetailSchema, input),
  publish: (id: string) => apiRequest("POST", `/v1/recipes/${encodeURIComponent(id)}/publish`, recipeDetailSchema),
  remove: (id: string) => apiRequest("DELETE", `/v1/recipes/${encodeURIComponent(id)}`, okSchema),
  recipe: (id: string) => apiGet(`/v1/recipes/${encodeURIComponent(id)}`, recipeDetailSchema),
  myRecipes: (status: "draft" | "published", limit = 20) =>
    apiGet(`/v1/me/recipes${toQueryString({ status, limit })}`, page(recipeCardSchema)),
  /** Rattache les lignes saisies au référentiel (reconnu ou non). */
  parseLines: (lines: string[]) => apiRequest("POST", "/v1/ingredients/parse", parsedLinesSchema, { lines }),
};
