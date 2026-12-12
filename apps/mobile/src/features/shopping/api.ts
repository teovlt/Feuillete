import { okSchema, type shoppingAddRecipeSchema, shoppingItemSchema, shoppingListSchema, type Unit } from "@feuillete/shared";
import { type z } from "zod";

import { apiGet, apiRequest } from "@/lib/api";

/** Ajouter une recette à la liste : portions, et lignes choisies (absentes = toutes sauf mes ingrédients de base). */
export type AddRecipeInput = z.infer<typeof shoppingAddRecipeSchema>;
export type NewItemInput = { id: string; label: string; quantity: number | null; unit: Unit | null };

/** Appels de la liste de courses (/v1/shopping, apps/api/src/routes/shopping.ts). */
export const shoppingApi = {
  list: () => apiGet("/v1/shopping", shoppingListSchema),
  addRecipe: (input: AddRecipeInput) => apiRequest("POST", "/v1/shopping/recipes", shoppingListSchema, input),
  removeRecipe: (recipeId: string) => apiRequest("DELETE", `/v1/shopping/recipes/${encodeURIComponent(recipeId)}`, shoppingListSchema),
  addItem: (input: NewItemInput) => apiRequest("POST", "/v1/shopping/items", shoppingItemSchema, input),
  setChecked: (id: string, checked: boolean) =>
    apiRequest("PATCH", `/v1/shopping/items/${encodeURIComponent(id)}`, shoppingItemSchema, { checked }),
  removeItem: (id: string) => apiRequest("DELETE", `/v1/shopping/items/${encodeURIComponent(id)}`, okSchema),
  clear: (scope: "checked" | "all") => apiRequest("DELETE", `/v1/shopping/items?scope=${scope}`, shoppingListSchema),
};
