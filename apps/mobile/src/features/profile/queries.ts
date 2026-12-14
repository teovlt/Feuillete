import { type Page, type PreferencesUpdate, type ProfileUpdate, type ProfileView } from "@feuillete/shared";
import { type InfiniteData, type QueryKey, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { dropOffline, fillOffline, offlineRecipes } from "@/features/recipe/offline";
import { api, isOfflineError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { meQueryKey, useSetMe } from "@/lib/me";

/** Les clés commencent par l'id du compte : un changement de compte ne montre jamais les données du précédent. */
export function useUserKey() {
  const { data: session } = useSession();
  return session?.user.id ?? null;
}

const nextCursor = <T>(last: Page<T>) => last.nextCursor ?? undefined;

export const profileKeys = {
  all: (userId: string | null) => ["profile", userId] as const,
  /** Un profil par @pseudo, et ses listes (recettes, tampons, abonnés, abonnements). */
  view: (userId: string | null, username: string) => ["profile", userId, username] as const,
  list: (userId: string | null, username: string, list: string) => ["profile", userId, username, list] as const,
  /** Mes listes : « me » ne peut pas être un pseudo (3 caractères minimum). */
  mine: (userId: string | null, list: "recipes" | "stamps") => ["profile", userId, "me", list] as const,
  saved: (userId: string | null) => ["recipes", userId, "saved"] as const,
  notebooks: (userId: string | null) => ["notebooks", userId] as const,
  notebookRecipes: (userId: string | null, id: string) => ["notebooks", userId, id, "recipes"] as const,
  followRequests: (userId: string | null) => ["follow-requests", userId] as const,
  blocks: (userId: string | null) => ["blocks", userId] as const,
};

/** Une liste paginée par curseur, branchée sur la session. */
function usePaged<T>(key: QueryKey, fetchPage: (cursor: string | undefined) => Promise<Page<T>>, enabled = true) {
  const userId = useUserKey();
  return useInfiniteQuery<Page<T>, Error, InfiniteData<Page<T>, string | undefined>, QueryKey, string | undefined>({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: undefined,
    getNextPageParam: nextCursor<T>,
    enabled: enabled && userId !== null,
  });
}

/* ───────────── Mon profil ───────────── */

/** Mon carnet : mes recettes publiées (les brouillons restent dans l'onglet Créer). */
export function useMyRecipes(enabled = true) {
  const userId = useUserKey();
  return usePaged(profileKeys.mine(userId, "recipes"), (cursor) => api.myRecipes({ cursor }), enabled);
}

/** Tamponnées : ce que j'ai fait, avec mon compteur « fait n fois ». */
export function useMyStamps(enabled = true) {
  const userId = useUserKey();
  return usePaged(profileKeys.mine(userId, "stamps"), (cursor) => api.myStamps({ cursor }), enabled);
}

/**
 * Favoris : toutes les recettes enregistrées (le marque-page). Les fiches sont gardées sur le téléphone au fil de
 * l'eau ; sans réseau, la liste est celle des fiches gardées.
 */
export function useSaved(enabled = true) {
  const userId = useUserKey();
  return usePaged(
    profileKeys.saved(userId),
    async (cursor) => {
      try {
        const page = await api.saved({ cursor });
        if (userId) void fillOffline(userId, page.items);
        return page;
      } catch (error) {
        if (!cursor && userId && isOfflineError(error)) {
          const kept = await offlineRecipes(userId);
          if (kept.length) return { items: kept, nextCursor: null };
        }
        throw error;
      }
    },
    enabled,
  );
}

/** Modifier mon profil (PATCH /v1/me) : la réponse remplace « moi » en cache. */
export function useUpdateProfile() {
  const setMe = useSetMe();
  const queryClient = useQueryClient();
  const userId = useUserKey();
  return useMutation({
    mutationFn: (input: ProfileUpdate) => api.updateProfile(input),
    onSuccess: (me) => {
      setMe(me);
      // Mon profil vu « de l'extérieur » (en-tête, compte privé) n'est plus à jour.
      void queryClient.invalidateQueries({ queryKey: profileKeys.all(userId) });
    },
  });
}

/** Préférences (régimes, allergies, envies, ingrédients de base, notifications) : la réponse remplace « moi ». */
export function useUpdatePreferences() {
  const setMe = useSetMe();
  const queryClient = useQueryClient();
  const userId = useUserKey();
  return useMutation({
    mutationFn: (input: PreferencesUpdate) => api.updatePreferences(input),
    onSuccess: (me) => {
      setMe(me);
      // Les suggestions et les filtres appliqués d'office dépendent des régimes et des envies.
      void queryClient.invalidateQueries({ queryKey: ["feed", userId] });
    },
  });
}

/* ───────────── Profil d'une autre personne ───────────── */

export function useProfile(username: string | undefined) {
  const userId = useUserKey();
  return useQuery({
    queryKey: profileKeys.view(userId, username ?? ""),
    queryFn: () => api.profile(username!),
    enabled: Boolean(username) && userId !== null,
  });
}

export function useUserRecipes(username: string, enabled: boolean) {
  const userId = useUserKey();
  return usePaged(profileKeys.list(userId, username, "recipes"), (cursor) => api.userRecipes(username, { cursor }), enabled);
}

export function useUserStamps(username: string, enabled: boolean) {
  const userId = useUserKey();
  return usePaged(profileKeys.list(userId, username, "stamps"), (cursor) => api.userStamps(username, { cursor }), enabled);
}

export type FollowList = "followers" | "following";

export function useFollowList(username: string, list: FollowList) {
  const userId = useUserKey();
  return usePaged(profileKeys.list(userId, username, list), (cursor) => api.followList(username, list, { cursor }), Boolean(username));
}

/**
 * S'abonner (direct, ou demande pour un compte privé) ou se désabonner. Met à jour l'en-tête du profil en
 * cache, puis rafraîchit ce qui en dépend (mes compteurs, le fil des amis, les listes de personnes).
 */
export function useFollowUser() {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  return useMutation({
    mutationFn: async ({ username, follow }: { username: string; follow: boolean }) => {
      if (follow) return (await api.follow(username)).status;
      await api.unfollow(username);
      return "none" as const;
    },
    onSuccess: (status, { username }) => {
      queryClient.setQueryData<ProfileView>(profileKeys.view(userId, username), (p) => {
        if (!p) return p;
        const before = p.relationship.following;
        const delta = (status === "accepted" ? 1 : 0) - (before === "accepted" ? 1 : 0);
        return {
          ...p,
          // Abonnement accepté à un compte privé : son contenu s'ouvre (et se ferme au désabonnement).
          canSeeContent: p.isPrivate ? status === "accepted" : p.canSeeContent,
          counts: { ...p.counts, followers: Math.max(0, p.counts.followers + delta) },
          relationship: { ...p.relationship, following: status },
        };
      });
      void queryClient.invalidateQueries({ queryKey: meQueryKey(userId) });
      void queryClient.invalidateQueries({ queryKey: ["feed", userId] });
      void queryClient.invalidateQueries({ queryKey: ["users", userId] });
      void queryClient.invalidateQueries({ queryKey: profileKeys.list(userId, username, "followers") });
    },
  });
}

/** Bloquer ou débloquer : on ne se voit plus dans les deux sens (le profil devient introuvable). */
export function useBlockUser() {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  return useMutation({
    mutationFn: ({ username, block }: { username: string; block: boolean }) => (block ? api.block(username) : api.unblock(username)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: profileKeys.blocks(userId) });
      void queryClient.invalidateQueries({ queryKey: ["feed", userId] });
      void queryClient.invalidateQueries({ queryKey: meQueryKey(userId) });
    },
  });
}

export function useBlocks() {
  const userId = useUserKey();
  return useQuery({ queryKey: profileKeys.blocks(userId), queryFn: api.blocks, enabled: userId !== null });
}

/* ───────────── Demandes d'abonnement (compte privé) ───────────── */

export function useFollowRequests() {
  const userId = useUserKey();
  return useQuery({ queryKey: profileKeys.followRequests(userId), queryFn: api.followRequests, enabled: userId !== null });
}

/** Accepter ou refuser : la demande quitte la liste tout de suite, et mes compteurs sont rechargés. */
export function useAnswerFollowRequest() {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  return useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) => (accept ? api.acceptFollowRequest(id) : api.removeFollower(id)),
    onSuccess: (_ok, { id }) => {
      queryClient.setQueryData<Awaited<ReturnType<typeof api.followRequests>>>(profileKeys.followRequests(userId), (data) =>
        data ? { ...data, items: data.items.filter((u) => u.id !== id) } : data,
      );
      void queryClient.invalidateQueries({ queryKey: meQueryKey(userId) });
      void queryClient.invalidateQueries({ queryKey: profileKeys.all(userId) });
    },
  });
}

/* ───────────── Carnets ───────────── */

export function useNotebookRecipes(id: string, enabled = true) {
  const userId = useUserKey();
  return usePaged(profileKeys.notebookRecipes(userId, id), (cursor) => api.notebookRecipes(id, { cursor }), enabled);
}

export function useRenameNotebook() {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => api.renameNotebook(id, name),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: profileKeys.notebooks(userId), exact: true }),
  });
}

/** Supprimer un carnet : les recettes restent dans mes favoris (règle de l'API). */
export function useDeleteNotebook() {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  return useMutation({
    mutationFn: (id: string) => api.deleteNotebook(id),
    onSuccess: (_ok, id) => {
      queryClient.removeQueries({ queryKey: profileKeys.notebookRecipes(userId, id) });
      void queryClient.invalidateQueries({ queryKey: profileKeys.notebooks(userId), exact: true });
      // Les fiches en cache gardent la liste de leurs carnets.
      void queryClient.invalidateQueries({ queryKey: ["recipes", userId, "detail"] });
    },
  });
}

type RecipePages = InfiniteData<Page<{ id: string }>, string | undefined>;

/** Retire une recette d'une liste en cache (carnet ou favoris), sans tout recharger. */
function dropFromPages(data: RecipePages | undefined, recipeId: string): RecipePages | undefined {
  if (!data) return data;
  return { ...data, pages: data.pages.map((p) => ({ ...p, items: p.items.filter((r) => r.id !== recipeId) })) };
}

/**
 * Retirer une recette d'un carnet, ou de mes favoris (`notebookId` « favoris ») ; `restore` la remet (bouton
 * « Annuler » du toast). Les fiches en cache sont rechargées (marque-page, carnets cochés).
 */
export function useNotebookEntry(notebookId: string) {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  const isFavorites = notebookId === FAVORITES_ID;
  const listKey = isFavorites ? profileKeys.saved(userId) : profileKeys.notebookRecipes(userId, notebookId);
  return useMutation({
    mutationFn: ({ recipeId, restore }: { recipeId: string; restore?: boolean }) => {
      if (isFavorites) return restore ? api.saveRecipe(recipeId) : api.unsaveRecipe(recipeId);
      return restore ? api.addToNotebook(notebookId, recipeId) : api.removeFromNotebook(notebookId, recipeId);
    },
    onSuccess: (_ok, { recipeId, restore }) => {
      if (restore) void queryClient.invalidateQueries({ queryKey: listKey });
      else queryClient.setQueryData<RecipePages>(listKey, (data) => dropFromPages(data, recipeId));
      void queryClient.invalidateQueries({ queryKey: profileKeys.notebooks(userId), exact: true });
      void queryClient.invalidateQueries({ queryKey: ["recipes", userId, "detail", recipeId] });
      if (isFavorites && !restore && userId) void dropOffline(userId, recipeId);
      if (!isFavorites && restore) void queryClient.invalidateQueries({ queryKey: profileKeys.saved(userId) });
    },
  });
}

/** Identifiant de route du carnet « Favoris » (toutes les recettes enregistrées), qui n'est pas un vrai carnet. */
export const FAVORITES_ID = "favoris";
