import { type Comment, type Page, type RecipeDetail, type ReportInput, type StampInput } from "@feuillete/shared";
import { type InfiniteData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, isOfflineError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";

import { dropOffline, keepOffline, offlineRecipe, syncOffline } from "./offline";

/** Les clés commencent par l'id du compte : un changement de compte ne montre jamais les données du précédent. */
function useUserKey() {
  const { data: session } = useSession();
  return session?.user.id ?? null;
}

export const recipeKey = (userId: string | null, id: string) => ["recipes", userId, "detail", id] as const;

/**
 * La fiche complète, avec mon état (enregistrée, fait n fois, abonnement à l'auteur…). Partagée par la fiche, le mode
 * cuisine et « Je l'ai fait ». Sans réseau, une recette enregistrée est relue depuis le téléphone.
 */
export function useRecipe(id: string | undefined) {
  const userId = useUserKey();
  return useQuery({
    queryKey: recipeKey(userId, id ?? ""),
    queryFn: async () => {
      try {
        const recipe = await api.recipe(id!);
        void syncOffline(userId!, recipe);
        return recipe;
      } catch (error) {
        const kept = isOfflineError(error) ? await offlineRecipe(userId!, id!) : null;
        if (kept) return kept;
        throw error;
      }
    },
    enabled: Boolean(id) && userId !== null,
  });
}

/** Met à jour la fiche en cache (réponse optimiste ou réponse du serveur). */
export function usePatchRecipe(id: string) {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  return (patch: (r: RecipeDetail) => RecipeDetail) =>
    queryClient.setQueryData<RecipeDetail>(recipeKey(userId, id), (r) => (r ? patch(r) : r));
}

/** Les derniers « Je l'ai fait » de la recette (preuve plutôt que popularité). */
export function useRecipeStamps(id: string, enabled: boolean) {
  const userId = useUserKey();
  return useQuery({
    queryKey: ["recipes", userId, "stamps", id],
    queryFn: () => api.recipeStamps(id, { limit: 3 }),
    enabled: enabled && userId !== null,
  });
}

/** Marque-page : enregistre ou retire la recette de mes favoris, tout de suite à l'écran, annulé si le serveur refuse. */
export function useToggleSave(recipe: RecipeDetail | undefined) {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  const patch = usePatchRecipe(recipe?.id ?? "");
  return useMutation({
    mutationFn: (save: boolean) => (save ? api.saveRecipe(recipe!.id) : api.unsaveRecipe(recipe!.id)),
    onMutate: (save) => {
      const before = recipe?.viewer.saved ?? false;
      patch((r) => ({ ...r, viewer: { ...r.viewer, saved: save } }));
      return { before };
    },
    onError: (_e, _save, context) => {
      if (context) patch((r) => ({ ...r, viewer: { ...r.viewer, saved: context.before } }));
    },
    // Enregistrée : la fiche est gardée sur le téléphone pour la cuisiner sans réseau.
    onSuccess: (_result, save) => {
      if (!recipe || !userId) return;
      void (save ? keepOffline(userId, { ...recipe, viewer: { ...recipe.viewer, saved: true } }) : dropOffline(userId, recipe.id));
    },
    // L'onglet Favoris du profil (lot 5) se recharge.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ["recipes", userId, "saved"] }),
  });
}

/** « Je l'ai fait » : met à jour le compteur personnel, la tache de café et le nombre de personnes. */
export function useStamp(recipe: RecipeDetail | undefined) {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  const patch = usePatchRecipe(recipe?.id ?? "");
  return useMutation({
    mutationFn: (input: StampInput) => api.stamp(recipe!.id, input),
    onSuccess: (result) => {
      patch((r) => ({
        ...r,
        stampersCount: r.viewer.stampCount === 0 ? r.stampersCount + 1 : r.stampersCount,
        viewer: {
          ...r.viewer,
          stampCount: result.stampCount,
          coffeeStain: result.coffeeStain,
          lastRating: result.stamp.rating ?? r.viewer.lastRating,
        },
      }));
      void queryClient.invalidateQueries({ queryKey: ["recipes", userId, "stamps", recipe?.id] });
      void queryClient.invalidateQueries({ queryKey: ["feed", userId] });
    },
  });
}

/** S'abonner à l'auteur depuis la fiche (ou annuler). Un compte privé répond « demande envoyée ». */
export function useFollowAuthor(recipe: RecipeDetail | undefined) {
  const patch = usePatchRecipe(recipe?.id ?? "");
  return useMutation({
    mutationFn: async (follow: boolean) => {
      const username = recipe!.author.username!;
      if (follow) return (await api.follow(username)).status;
      await api.unfollow(username);
      return "none" as const;
    },
    onSuccess: (status) => patch((r) => ({ ...r, viewer: { ...r.viewer, followingAuthor: status } })),
  });
}

/* ───────────── Carnets ───────────── */

export function useNotebooks(enabled: boolean) {
  const userId = useUserKey();
  return useQuery({ queryKey: ["notebooks", userId], queryFn: api.notebooks, enabled: enabled && userId !== null });
}

/** Range la recette dans un carnet ou l'en retire. Ranger l'enregistre aussi (règle de l'API). */
export function useToggleNotebook(recipe: RecipeDetail | undefined) {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  const patch = usePatchRecipe(recipe?.id ?? "");
  return useMutation({
    mutationFn: ({ notebookId, add }: { notebookId: string; add: boolean }) =>
      add ? api.addToNotebook(notebookId, recipe!.id) : api.removeFromNotebook(notebookId, recipe!.id),
    onSuccess: (_ok, { notebookId, add }) => {
      patch((r) => ({
        ...r,
        viewer: {
          ...r.viewer,
          saved: add ? true : r.viewer.saved,
          notebookIds: add ? [...new Set([...r.viewer.notebookIds, notebookId])] : r.viewer.notebookIds.filter((n) => n !== notebookId),
        },
      }));
      void queryClient.invalidateQueries({ queryKey: ["notebooks", userId] });
      if (add) void queryClient.invalidateQueries({ queryKey: ["recipes", userId, "saved"] });
    },
  });
}

export function useCreateNotebook() {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  return useMutation({
    mutationFn: (name: string) => api.createNotebook(name),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["notebooks", userId] }),
  });
}

/* ───────────── Signalement ───────────── */

export function useReport() {
  return useMutation({ mutationFn: (input: ReportInput) => api.report(input) });
}

/* ───────────── Commentaires ───────────── */

const commentsKey = (userId: string | null, id: string) => ["recipes", userId, "comments", id] as const;

export function useComments(id: string) {
  const userId = useUserKey();
  return useInfiniteQuery({
    queryKey: commentsKey(userId, id),
    queryFn: ({ pageParam }) => api.comments(id, { cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: Page<Comment>) => last.nextCursor ?? undefined,
    enabled: Boolean(id) && userId !== null,
  });
}

type CommentsData = InfiniteData<Page<Comment>, string | undefined>;

/** Commenter ou répondre : le commentaire s'ajoute à la liste sans tout recharger. */
export function useAddComment(id: string) {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  const patch = usePatchRecipe(id);
  return useMutation({
    mutationFn: (input: { body: string; parentId: string | null }) => api.addComment(id, input),
    onSuccess: (created) => {
      queryClient.setQueryData<CommentsData>(commentsKey(userId, id), (data) => {
        if (!data) return data;
        const pages = data.pages.map((p) => ({
          ...p,
          items: created.parentId
            ? p.items.map((c) => (c.id === created.parentId ? { ...c, replies: [...c.replies, created] } : c))
            : p.items,
        }));
        if (!created.parentId) {
          const lastIndex = pages.length - 1;
          // Les commentaires sont du plus ancien au plus récent : le nouveau va à la fin, s'il n'y a plus de page à charger.
          if (pages[lastIndex] && pages[lastIndex].nextCursor === null) {
            pages[lastIndex] = { ...pages[lastIndex], items: [...pages[lastIndex].items, created] };
          }
        }
        return { ...data, pages };
      });
      patch((r) => ({ ...r, commentCount: r.commentCount + 1 }));
    },
  });
}

export function useDeleteComment(id: string) {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  const patch = usePatchRecipe(id);
  return useMutation({
    mutationFn: (commentId: string) => api.deleteComment(commentId),
    onSuccess: (_ok, commentId) => {
      let removed = 0;
      queryClient.setQueryData<CommentsData>(commentsKey(userId, id), (data) => {
        if (!data) return data;
        return {
          ...data,
          pages: data.pages.map((p) => ({
            ...p,
            items: p.items
              .filter((c) => {
                if (c.id !== commentId) return true;
                removed += 1 + c.replies.length;
                return false;
              })
              .map((c) => {
                const replies = c.replies.filter((r) => r.id !== commentId);
                removed += c.replies.length - replies.length;
                return replies.length === c.replies.length ? c : { ...c, replies };
              }),
          })),
        };
      });
      patch((r) => ({ ...r, commentCount: Math.max(0, r.commentCount - Math.max(1, removed)) }));
    },
  });
}
