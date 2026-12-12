import { type Page, type RecipeSearchQuery } from "@feuillete/shared";
import { type InfiniteData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import { api } from "@/lib/api";
import { useSession } from "@/lib/auth-client";

/** Les clés commencent par l'id du compte : un changement de compte ne montre jamais les données du précédent. */
function useUserKey() {
  const { data: session } = useSession();
  return session?.user.id ?? null;
}

const nextCursor = <T>(last: Page<T>) => last.nextCursor ?? undefined;

/** Toutes les pages d'une liste paginée, à plat. */
export function flatPages<T>(data: InfiniteData<Page<T>> | undefined): T[] {
  return data?.pages.flatMap((p) => p.items) ?? [];
}

/** Accueil « Pour toi » : suggestions du moment, de saison, ce que mes amis ont cuisiné, tendances. */
export function useForYou() {
  const userId = useUserKey();
  return useQuery({ queryKey: ["feed", userId, "for-you"], queryFn: api.forYou, enabled: userId !== null });
}

/** Onglet « Amis » : tampons et publications des comptes suivis, par curseur. */
export function useFriendsFeed() {
  const userId = useUserKey();
  return useInfiniteQuery({
    queryKey: ["feed", userId, "friends"],
    queryFn: ({ pageParam }) => api.friendsFeed({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor,
    enabled: userId !== null,
  });
}

/** Recherche de recettes, page après page (la même requête sert au bas de l'accueil, triée par date). */
export function useRecipeSearch(query: RecipeSearchQuery, enabled = true) {
  const userId = useUserKey();
  return useInfiniteQuery({
    queryKey: ["recipes", userId, "search", query],
    queryFn: ({ pageParam }) => api.searchRecipes({ ...query, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor,
    enabled: enabled && userId !== null,
  });
}

export function usePeopleSearch(q: string) {
  const userId = useUserKey();
  const searching = q.length >= 2;
  const suggested = useQuery({
    queryKey: ["users", userId, "suggested"],
    queryFn: api.suggestedUsers,
    enabled: !searching && userId !== null,
  });
  const results = useQuery({
    queryKey: ["users", userId, "search", q],
    queryFn: () => api.searchUsers(q),
    enabled: searching && userId !== null,
  });
  return { searching, query: searching ? results : suggested };
}

/** Dans mon frigo : recettes faisables avec ces ingrédients (l'ordre de saisie ne change pas la clé). */
export function useFridge(have: string[]) {
  const userId = useUserKey();
  const key = [...have].map((h) => h.toLowerCase()).sort();
  return useQuery({
    queryKey: ["recipes", userId, "fridge", key],
    queryFn: () => api.fridge(have),
    enabled: have.length > 0 && userId !== null,
    placeholderData: (previous) => previous,
  });
}

export function useIngredientSuggestions(q: string) {
  const userId = useUserKey();
  return useQuery({
    queryKey: ["ingredients", userId, q.toLowerCase()],
    queryFn: () => api.ingredients(q),
    enabled: q.length >= 2 && userId !== null,
    staleTime: 5 * 60_000,
  });
}

/**
 * Tirer pour rafraîchir : l'indicateur ne tourne que pendant un rafraîchissement demandé par l'utilisateur,
 * pas pendant les mises à jour en arrière-plan.
 */
export function usePullToRefresh(refresh: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void refresh().finally(() => setRefreshing(false));
  }, [refresh]);
  return { refreshing, onRefresh };
}
