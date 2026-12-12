import { useQuery } from "@tanstack/react-query";

import { useSession } from "@/lib/auth-client";

import { creationApi } from "./api";
import { listDrafts } from "./draft-store";
import { draftKeys } from "./useRecipeEditor";

export type DraftListItem = {
  id: string;
  title: string;
  updatedAt: number;
  /** Modifications gardées sur ce téléphone, pas encore en ligne. */
  local: boolean;
  status: "new" | "draft" | "published";
};

/**
 * Mes brouillons : ceux du téléphone (y compris les modifications pas encore envoyées d'une recette publiée) et
 * ceux du serveur (commencés sur un autre téléphone), fusionnés par identifiant, les plus récents d'abord.
 */
export function useMyDrafts() {
  const { data: session } = useSession();
  const userId = session?.user.id ?? null;
  const local = useQuery({ queryKey: draftKeys.list(userId), queryFn: () => listDrafts(userId!), enabled: userId !== null });
  const remote = useQuery({
    queryKey: ["recipes", userId, "mine", "draft"],
    queryFn: () => creationApi.myRecipes("draft", 20),
    enabled: userId !== null,
  });
  const byId = new Map<string, DraftListItem>();
  for (const r of remote.data?.items ?? []) {
    byId.set(r.id, { id: r.id, title: r.title, updatedAt: new Date(r.updatedAt).getTime(), local: false, status: "draft" });
  }
  for (const d of local.data ?? []) {
    const synced = d.syncedPayload !== null && d.form.status !== "published";
    byId.set(d.form.id, {
      id: d.form.id,
      title: d.form.title.trim(),
      updatedAt: Math.max(d.savedAt, byId.get(d.form.id)?.updatedAt ?? 0),
      local: !synced,
      status: d.form.status,
    });
  }
  const items = [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  return { items, local, remote };
}

/** Mes dernières recettes publiées, pour les modifier depuis l'onglet Créer. */
export function useMyPublished() {
  const { data: session } = useSession();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: ["recipes", userId, "mine", "published"],
    queryFn: () => creationApi.myRecipes("published", 5),
    enabled: userId !== null,
  });
}
