import { type UseMutationResult, useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useSyncExternalStore } from "react";

import { type ToastOptions } from "@/components/Toast";
import { useSession } from "@/lib/auth-client";

import { type AddRecipeInput } from "./api";
import { type AddRecipeOutcome, getShoppingStore, type ShoppingState, type ShoppingStore } from "./store";

const SIGNED_OUT: ShoppingState = {
  server: null,
  pending: [],
  view: null,
  hydrated: false,
  loading: false,
  error: null,
  offline: false,
};
const noSubscribe = () => () => undefined;
const signedOut = () => SIGNED_OUT;

/** Le magasin de la liste du compte connecté (null sans session). */
export function useShoppingStore(): ShoppingStore | null {
  const { data: session } = useSession();
  const userId = session?.user.id ?? null;
  return userId ? getShoppingStore(userId) : null;
}

/** La liste de courses, à jour avec les changements faits hors ligne ; elle est rechargée à l'affichage. */
export function useShoppingList() {
  const store = useShoppingStore();
  const state = useSyncExternalStore(store?.subscribe ?? noSubscribe, store?.getSnapshot ?? signedOut);
  useEffect(() => {
    void store?.refresh();
  }, [store]);
  return { ...state, store };
}

/**
 * Ajouter les ingrédients d'une recette à ma liste (feuille « Ajouter aux courses » de la fiche, écran 24).
 *
 * ```ts
 * const addToList = useAddRecipeToList();
 * addToList.mutate({ recipeId, servings, ingredientIds }, { onSuccess: (outcome) => toast.show(addRecipeToast(outcome)) });
 * ```
 * Sans `ingredientIds`, toutes les lignes sauf mes ingrédients de base ; avec, uniquement les lignes cochées.
 * `outcome` vaut « added » (fusionné par le serveur) ou « queued » (pas de réseau : envoyé à son retour).
 * Une erreur du serveur (recette introuvable, données refusées) arrive dans `onError` / `error` (ApiError).
 */
export function useAddRecipeToList(): UseMutationResult<AddRecipeOutcome, Error, AddRecipeInput> {
  const store = useShoppingStore();
  return useMutation({
    mutationFn: (input: AddRecipeInput) => {
      if (!store) throw new Error("Connecte-toi pour faire tes courses.");
      return store.addRecipe(input);
    },
  });
}

/** Message à afficher après `useAddRecipeToList`, avec un lien vers la liste. */
export function addRecipeToast(outcome: AddRecipeOutcome): ToastOptions {
  return outcome === "added"
    ? { message: "Ajouté à ta liste de courses", variant: "info", actionLabel: "Voir", onAction: () => router.navigate("/shopping") }
    : {
        message: "Ajouté hors ligne",
        detail: "La recette rejoindra ta liste au retour du réseau.",
        variant: "offline",
      };
}
