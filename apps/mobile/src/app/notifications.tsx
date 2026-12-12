import { router } from "expo-router";
import { useCallback, useMemo } from "react";
import { Pressable, SectionList, View } from "react-native";

import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { NotificationRow } from "@/components/Rows";
import { listContentStyle, Screen } from "@/components/Screen";
import { Skeleton, SkeletonGroup } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { ListFooter, LoadError, useRefreshControl } from "@/features/discover/parts";
import { flatPages, usePullToRefresh } from "@/features/discover/queries";
import { groupNotifications, type NotificationGroup } from "@/features/notifications/grouping";
import { useMarkRead, useNotifications, useUnreadCount } from "@/features/notifications/queries";
import { notificationHref, targetOf } from "@/features/notifications/targets";
import { plural } from "@/features/profile/parts";
import { goBack } from "@/features/recipe/parts";
import { errorMessage, isOfflineError } from "@/lib/api";
import { useTheme } from "@/theme";

/** Message quand la notification ne mène plus nulle part (recette supprimée ou devenue privée, compte parti). */
function goneMessage(group: NotificationGroup): string {
  if (group.type === "follow") return "Ce compte n'est plus disponible.";
  return "Cette recette n'est plus disponible.";
}

/**
 * Notifications (docs/SPEC.md, écran 12, depuis la cloche de l'accueil) : par jour, les tampons sur mes recettes,
 * les nouveaux abonnés et demandes, les commentaires et réponses. Tampons et commentaires d'une même recette sont
 * regroupés dans la journée. Toucher une ligne la marque comme lue et ouvre la recette, ses commentaires, le
 * profil ou les demandes ; « Tout marquer comme lu » ; page après page, tirer pour rafraîchir.
 */
export default function NotificationsScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const notifications = useNotifications();
  const unread = useUnreadCount();
  const markRead = useMarkRead();

  const items = useMemo(() => flatPages(notifications.data), [notifications.data]);
  const sections = useMemo(() => groupNotifications(items), [items]);
  const unreadCount = Math.max(unread.data?.count ?? 0, items.filter((n) => !n.read).length);

  const refresh = useCallback(() => Promise.all([notifications.refetch(), unread.refetch()]), [notifications, unread]);
  const { refreshing, onRefresh } = usePullToRefresh(refresh);
  const refreshControl = useRefreshControl(refreshing, onRefresh);

  function open(group: NotificationGroup) {
    if (group.unreadIds.length) markRead.mutate(group.unreadIds);
    const href = notificationHref(
      targetOf({ type: group.type, recipe: group.recipe, commentId: group.commentId, actor: group.actors[0] ?? null }),
    );
    if (href) router.push(href);
    else if (group.type !== "timer") toast.show({ message: goneMessage(group) });
  }

  function markAll() {
    markRead.mutate(undefined, { onError: (e) => toast.show({ message: errorMessage(e), variant: "error" }) });
  }

  const header = <TopBar title="Notifications" onLeft={goBack} />;

  if (notifications.isPending) {
    return (
      <Screen section="decouvrir" header={header}>
        <SkeletonGroup label="Chargement des notifications">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={56} />
          ))}
        </SkeletonGroup>
      </Screen>
    );
  }

  if (notifications.isError && !notifications.data) {
    return (
      <Screen section="decouvrir" header={header}>
        <LoadError
          error={notifications.error}
          onRetry={() => void notifications.refetch()}
          title="Impossible de charger tes notifications"
        />
      </Screen>
    );
  }

  // Liste déjà en cache mais dernière mise à jour impossible : on la montre, avec un bandeau.
  const stale = notifications.isRefetchError && !notifications.isFetchNextPageError;

  return (
    <Screen list section="decouvrir" header={header}>
      <SectionList
        testID="notifications-list"
        sections={sections}
        keyExtractor={(g) => g.key}
        stickySectionHeadersEnabled={false}
        refreshControl={refreshControl}
        contentContainerStyle={{ ...listContentStyle, flexGrow: 1 }}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (notifications.hasNextPage && !notifications.isFetchingNextPage && !notifications.isFetchNextPageError)
            void notifications.fetchNextPage();
        }}
        ListHeaderComponent={
          <View className="gap-2 pb-1">
            {stale ? (
              <View
                accessibilityRole="alert"
                className="flex-row items-center gap-2 rounded-card border-[1.5px] border-ink bg-card px-3 py-2"
              >
                <Icon name="wifioff" size={18} color={colors.ink} />
                <Text variant="bodySmall" className="flex-1">
                  {isOfflineError(notifications.error)
                    ? "Pas de réseau : la liste n'est peut-être pas à jour."
                    : "La liste n'a pas pu être mise à jour."}
                </Text>
              </View>
            ) : null}
            {unreadCount > 0 ? (
              <View className="min-h-12 flex-row items-center justify-between gap-3">
                <Text variant="bodySmall" tone="soft">
                  {plural(unreadCount, "non lue", "non lues")}
                </Text>
                <Pressable accessibilityRole="button" onPress={markAll} hitSlop={8} className="min-h-12 justify-center">
                  <Text variant="bodySmall" tone="tomato" className="font-semibold">
                    Tout marquer comme lu
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text variant="cardTitle" accessibilityRole="header" className="pb-1 pt-4">
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <NotificationRow notification={{ ...item, actor: item.actors[0] ?? null }} actors={item.actors} onPress={() => open(item)} />
        )}
        ItemSeparatorComponent={() => <View className="h-1" />}
        ListEmptyComponent={
          <EmptyState
            title="Pas encore de notification"
            note="les tampons, abonnés et commentaires arriveront ici"
            actionLabel="Trouver des proches"
            onAction={() => router.navigate({ pathname: "/search", params: { mode: "people" } })}
          />
        }
        ListFooterComponent={
          <ListFooter
            loading={notifications.isFetchingNextPage}
            failed={notifications.isFetchNextPageError}
            onRetry={() => void notifications.fetchNextPage()}
          />
        }
      />
    </Screen>
  );
}
