import { type RecipeCard as Card } from "@feuillete/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { IconButton } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { RecipeCard } from "@/components/RecipeCard";
import { ListRow } from "@/components/Rows";
import { Screen } from "@/components/Screen";
import { BottomSheet, Dialog } from "@/components/Sheet";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { openRecipe } from "@/features/discover/parts";
import { RenameNotebookSheet } from "@/features/profile/NotebookSheets";
import { PagedList } from "@/features/profile/parts";
import { FAVORITES_ID, useDeleteNotebook, useNotebookEntry, useNotebookRecipes, useSaved } from "@/features/profile/queries";
import { goBack } from "@/features/recipe/parts";
import { useNotebooks } from "@/features/recipe/queries";
import { errorMessage } from "@/lib/api";

/**
 * Un carnet (docs/SPEC.md, écran 32) : ses recettes, retirer une recette (avec « Annuler »), renommer et
 * supprimer le carnet. « favoris » ouvre toutes mes recettes enregistrées (le marque-page), qui ne se
 * renomment ni ne se suppriment.
 */
export default function NotebookScreen() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const isFavorites = id === FAVORITES_ID;
  const toast = useToast();
  const notebooks = useNotebooks(!isFavorites);
  const saved = useSaved(isFavorites);
  const entry = useNotebookEntry(id);
  const remove = useDeleteNotebook();
  // Pendant et après la suppression, la liste n'est plus demandée : elle répondrait « introuvable ».
  const recipes = useNotebookRecipes(id, !isFavorites && !remove.isPending && !remove.isSuccess);
  const [sheet, setSheet] = useState<"more" | "rename" | "delete" | null>(null);

  const notebook = isFavorites ? null : notebooks.data?.items.find((n) => n.id === id);
  const title = isFavorites ? "Tous mes favoris" : (notebook?.name ?? "Carnet");
  // Carnet supprimé (ou d'un autre compte) : la liste des carnets est chargée et il n'y est pas.
  const missing = !isFavorites && notebooks.isSuccess && !notebook;

  function removeRecipe(recipe: Card) {
    entry.mutate(
      { recipeId: recipe.id },
      {
        onSuccess: () =>
          toast.show({
            message: isFavorites ? "Retirée de tes favoris" : `Retirée de « ${title} »`,
            detail: recipe.title,
            actionLabel: "Annuler",
            onAction: () => entry.mutate({ recipeId: recipe.id, restore: true }),
          }),
        onError: (e) => toast.show({ message: errorMessage(e), variant: "error" }),
      },
    );
  }

  function confirmDelete() {
    remove.mutate(id, {
      onSuccess: () => {
        setSheet(null);
        toast.show({ message: "Carnet supprimé", detail: "Ses recettes restent dans tes favoris.", variant: "success" });
        goBack();
      },
      onError: (e) => toast.show({ message: errorMessage(e), variant: "error" }),
    });
  }

  const header = (
    <TopBar
      title={title}
      onLeft={goBack}
      right={notebook ? <IconButton icon="more" label="Options du carnet" onPress={() => setSheet("more")} /> : undefined}
    />
  );

  if (missing) {
    return (
      <Screen section="carnet" header={header}>
        <EmptyState title="Ce carnet n'existe plus" note="il a peut-être été supprimé" actionLabel="Retour" onAction={goBack} />
      </Screen>
    );
  }

  return (
    <Screen list section="carnet" header={header}>
      <PagedList<Card>
        testID="notebook-recipes"
        query={isFavorites ? saved : recipes}
        keyOf={(r) => r.id}
        renderItem={(r) => (
          <View className="flex-row items-center gap-2">
            <View className="flex-1">
              <RecipeCard recipe={r} variant="list" onPress={() => openRecipe(r.id)} />
            </View>
            <IconButton
              icon="trash"
              variant="plain"
              label={isFavorites ? `Retirer ${r.title} de mes favoris` : `Retirer ${r.title} du carnet`}
              onPress={() => removeRecipe(r)}
            />
          </View>
        )}
        empty={{
          title: isFavorites ? "Pas encore de favoris" : "Ce carnet est vide",
          note: isFavorites ? "touche le marque-page d'une recette" : "range une recette depuis sa fiche (marque-page, appui long)",
          actionLabel: "Trouver une recette",
          onAction: () => router.navigate("/search"),
        }}
      />
      {notebook ? (
        <>
          <BottomSheet visible={sheet === "more"} onClose={() => setSheet(null)} title={notebook.name}>
            <ListRow icon="edit" label="Renommer le carnet" onPress={() => setSheet("rename")} />
            <ListRow icon="trash" label="Supprimer le carnet" danger last onPress={() => setSheet("delete")} />
          </BottomSheet>
          <RenameNotebookSheet notebook={notebook} visible={sheet === "rename"} onClose={() => setSheet(null)} />
          <Dialog
            visible={sheet === "delete"}
            title={`Supprimer « ${notebook.name} » ?`}
            message="Le carnet disparaît, mais ses recettes restent dans tes favoris."
            confirmLabel="Supprimer le carnet"
            destructive
            loading={remove.isPending}
            onConfirm={confirmDelete}
            onCancel={() => setSheet(null)}
          />
        </>
      ) : null}
    </Screen>
  );
}
