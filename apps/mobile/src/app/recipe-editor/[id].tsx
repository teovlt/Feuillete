import { useLocalSearchParams } from "expo-router";

import { RecipeEditorScreen } from "@/features/creation/RecipeEditorScreen";

/** Modifier une recette ou reprendre un brouillon (gardé sur le téléphone, sinon chargé depuis le serveur). */
export default function EditRecipe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RecipeEditorScreen key={id} id={String(id)} mode="existing" />;
}
