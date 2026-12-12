import { useState } from "react";

import { newId } from "@/features/creation/form";
import { RecipeEditorScreen } from "@/features/creation/RecipeEditorScreen";

/**
 * Nouvelle recette (« + Créer »). L'identifiant est choisi ici : il sert de clé au brouillon du téléphone et rend
 * sa création sur le serveur idempotente. Un brouillon repris s'ouvre ensuite par recipe-editor/[id].
 */
export default function NewRecipe() {
  const [id] = useState(newId);
  return <RecipeEditorScreen id={id} mode="new" />;
}
