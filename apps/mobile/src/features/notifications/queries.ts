import { type AppNotification, type Page } from "@feuillete/shared";
import { type InfiniteData, type QueryClient, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useUserKey } from "@/features/profile/queries";
import { api } from "@/lib/api";

type NotificationPages = InfiniteData<Page<AppNotification>, string | undefined>;

/** Les clés commencent par l'id du compte : un changement de compte ne montre jamais les notifications du précédent. */
export const notificationKeys = {
  all: (userId: string | null) => ["notifications", userId] as const,
  list: (userId: string | null) => ["notifications", userId, "list"] as const,
  unread: (userId: string | null) => ["notifications", userId, "unread"] as const,
};

/** Toutes les 60 s, app ouverte, pour la pastille de la cloche (les pushs la mettent à jour aussi). */
export const UNREAD_REFRESH_MS = 60_000;

export const notificationsQuery = (userId: string | null) => ({
  queryKey: notificationKeys.list(userId),
  queryFn: ({ pageParam }: { pageParam: string | undefined }) => api.notifications({ cursor: pageParam }),
  initialPageParam: undefined as string | undefined,
  getNextPageParam: (last: Page<AppNotification>) => last.nextCursor ?? undefined,
});

/** Mes notifications, page après page (curseur), de la plus récente à la plus ancienne. */
export function useNotifications() {
  const userId = useUserKey();
  return useInfiniteQuery({ ...notificationsQuery(userId), enabled: userId !== null });
}

/** Nombre de notifications non lues (pastille de la cloche de l'accueil). */
export function useUnreadCount(enabled = true) {
  const userId = useUserKey();
  return useQuery({
    queryKey: notificationKeys.unread(userId),
    queryFn: api.unreadCount,
    enabled: enabled && userId !== null,
    refetchInterval: UNREAD_REFRESH_MS,
    staleTime: 15_000,
  });
}

/** Recharge la liste et la pastille (push reçu app ouverte, retour au premier plan). */
export function refreshNotifications(queryClient: QueryClient, userId: string | null) {
  return queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) });
}

/**
 * Marquer comme lues : certaines (`ids`) ou toutes (sans `ids`). Optimiste : la liste et la pastille changent
 * tout de suite, et reviennent si le serveur refuse.
 */
export function useMarkRead() {
  const queryClient = useQueryClient();
  const userId = useUserKey();
  const listKey = notificationKeys.list(userId);
  const unreadKey = notificationKeys.unread(userId);
  return useMutation({
    mutationFn: (ids?: string[]) => api.markNotificationsRead(ids),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all(userId) });
      const list = queryClient.getQueryData<NotificationPages>(listKey);
      const unread = queryClient.getQueryData<{ count: number }>(unreadKey);
      const targets = ids ? new Set(ids) : null;
      let marked = 0;
      if (list) {
        queryClient.setQueryData<NotificationPages>(listKey, {
          ...list,
          pages: list.pages.map((p) => ({
            ...p,
            items: p.items.map((n) => {
              if (n.read || (targets && !targets.has(n.id))) return n;
              marked += 1;
              return { ...n, read: true };
            }),
          })),
        });
      }
      if (unread) {
        // Sans liste en cache (push touché), on retire au moins les ids donnés.
        const drop = targets ? (list ? marked : targets.size) : unread.count;
        queryClient.setQueryData(unreadKey, { count: Math.max(0, unread.count - drop) });
      }
      return { list, unread };
    },
    onError: (_error, _ids, context) => {
      if (context?.list) queryClient.setQueryData(listKey, context.list);
      if (context?.unread) queryClient.setQueryData(unreadKey, context.unread);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: unreadKey }),
  });
}
