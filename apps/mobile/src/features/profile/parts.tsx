import { type Notebook, type Page, type UserSummary } from "@feuillete/shared";
import { type InfiniteData, type UseInfiniteQueryResult } from "@tanstack/react-query";
import { router } from "expo-router";
import { type ReactElement, type ReactNode } from "react";
import { FlatList, Pressable, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Card } from "@/components/Card";
import { Tag } from "@/components/Chip";
import { EmptyState, type EmptyKind } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { RecipePhoto } from "@/components/Photo";
import { listContentStyle } from "@/components/Screen";
import { Text } from "@/components/Text";
import { flatPages, usePullToRefresh } from "@/features/discover/queries";
import { ListFooter, ListSkeleton, LoadError, useRefreshControl } from "@/features/discover/parts";
import { useTheme } from "@/theme";

/** Ouvre le profil d'une personne : seul le @pseudo passe dans l'adresse. */
export function openProfile(username: string | null | undefined) {
  if (!username) return;
  router.push({ pathname: "/user/[username]", params: { username } });
}

export function plural(n: number, one: string, many: string) {
  return `${n} ${n > 1 ? many : one}`;
}

type Counts = { recipes: number; stamps: number; followers: number; following: number };

/** Un compteur de l'en-tête ; abonnés et abonnements ouvrent leur liste. */
function Stat({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  const content = (
    <View className="min-h-12 items-center justify-center px-1">
      <Text variant="subtitle">{value}</Text>
      <Text variant="caption" tone="soft">
        {label}
      </Text>
    </View>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={`${value} ${label}`} className="flex-1">
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label}, voir la liste`}
      onPress={onPress}
      className="flex-1 rounded-control active:bg-mie"
    >
      {content}
    </Pressable>
  );
}

/**
 * En-tête de profil (le mien ou celui d'une autre personne) : avatar, nom, @pseudo, bio manuscrite (Caveat),
 * ville, cadenas du compte privé, puis les compteurs. `actions` : le bouton principal (Modifier, Suivre…).
 */
export function ProfileHeader({
  user,
  bio,
  city,
  isPrivate,
  counts,
  onOpenList,
  actions,
  onAvatarPress,
}: {
  user: UserSummary;
  bio: string | null;
  city: string | null;
  isPrivate: boolean;
  counts: Counts;
  /** Sans lui (compte privé que je ne suis pas), les compteurs ne s'ouvrent pas. */
  onOpenList?: (list: "followers" | "following") => void;
  actions?: ReactNode;
  /** Mon profil : toucher la photo pour la changer (badge appareil photo). */
  onAvatarPress?: () => void;
}) {
  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-4">
        {onAvatarPress ? (
          <EditableAvatar user={user} onPress={onAvatarPress} />
        ) : (
          <Avatar user={user} size={76} label={`Photo de ${user.name}`} />
        )}
        <View className="flex-1 gap-0.5">
          <Text variant="title" accessibilityRole="header" numberOfLines={2}>
            {user.name}
          </Text>
          <View className="flex-row flex-wrap items-center gap-2">
            {user.username ? (
              <Text variant="bodySmall" tone="soft">
                @{user.username}
              </Text>
            ) : null}
            {isPrivate ? <Tag label="Compte privé" icon="lock" /> : null}
          </View>
          {city ? (
            <Text variant="bodySmall" tone="soft" numberOfLines={1}>
              {city}
            </Text>
          ) : null}
        </View>
      </View>
      {bio ? (
        <Text variant="note" tone="ink" className="text-[21px] leading-[24px]">
          {bio}
        </Text>
      ) : null}
      <View className="flex-row rounded-card border-[1.5px] border-ink bg-card py-1">
        <Stat value={counts.recipes} label={counts.recipes > 1 ? "recettes" : "recette"} />
        <Stat value={counts.stamps} label={counts.stamps > 1 ? "tampons" : "tampon"} />
        <Stat
          value={counts.followers}
          label={counts.followers > 1 ? "abonnés" : "abonné"}
          onPress={onOpenList ? () => onOpenList("followers") : undefined}
        />
        <Stat value={counts.following} label="abonnements" onPress={onOpenList ? () => onOpenList("following") : undefined} />
      </View>
      {actions}
    </View>
  );
}

type EmptyProps = { kind?: EmptyKind; title: string; note?: string; actionLabel?: string; onAction?: () => void };

/**
 * Liste paginée d'un onglet de profil ou d'un carnet : en-tête, squelettes au premier chargement, erreur ou
 * hors ligne avec « Réessayer », état vide qui donne envie d'agir, page suivante, tirer pour rafraîchir.
 */
export function PagedList<T>({
  query,
  header,
  renderItem,
  keyOf,
  empty,
  onRefresh,
  testID,
}: {
  query: UseInfiniteQueryResult<InfiniteData<Page<T>, string | undefined>>;
  header?: ReactElement;
  renderItem: (item: T) => ReactElement;
  keyOf: (item: T) => string;
  empty: EmptyProps;
  /** Rafraîchit aussi ce qui est autour de la liste (l'en-tête du profil). */
  onRefresh?: () => Promise<unknown>;
  testID?: string;
}) {
  const items = flatPages(query.data);
  const { refreshing, onRefresh: pull } = usePullToRefresh(() => Promise.all([query.refetch(), onRefresh?.()]));
  const refreshControl = useRefreshControl(refreshing, pull);
  return (
    <FlatList<T>
      testID={testID}
      data={items}
      keyExtractor={keyOf}
      renderItem={({ item }) => renderItem(item)}
      ListHeaderComponent={header}
      ListEmptyComponent={
        query.isPending ? (
          <ListSkeleton count={2} variant="list" />
        ) : query.isError ? (
          <LoadError error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <EmptyState kind={empty.kind ?? "empty"} {...empty} />
        )
      }
      ListFooterComponent={
        items.length ? (
          <ListFooter loading={query.isFetchingNextPage} failed={query.isFetchNextPageError} onRetry={() => void query.fetchNextPage()} />
        ) : undefined
      }
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) void query.fetchNextPage();
      }}
      onEndReachedThreshold={0.5}
      refreshControl={refreshControl}
      contentContainerStyle={listContentStyle}
    />
  );
}

/** Un carnet dans la liste : sa première photo (ou le marque-page), son nom et son nombre de recettes. */
export function NotebookRow({
  notebook,
  onPress,
  icon = "bookmark",
  countLabel,
}: {
  notebook: Pick<Notebook, "name" | "recipeCount" | "covers">;
  onPress: () => void;
  icon?: "bookmark" | "heart";
  /** Remplace « n recettes » (les favoris, comptés page par page : « 20+ recettes »). */
  countLabel?: string;
}) {
  const { colors } = useTheme();
  const count = countLabel ?? plural(notebook.recipeCount, "recette", "recettes");
  return (
    <Card onPress={onPress} accessibilityLabel={`Carnet ${notebook.name}, ${count}`} className="p-0">
      <View className="flex-row items-center gap-3 p-2.5">
        <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-control border-[1.5px] border-ink bg-mie">
          {notebook.covers[0] ? (
            <RecipePhoto uri={notebook.covers[0]} height={56} width={56} />
          ) : (
            <Icon name={icon} size={24} color={colors.ink} />
          )}
        </View>
        <View className="flex-1">
          <Text variant="cardTitle" numberOfLines={1}>
            {notebook.name}
          </Text>
          <Text variant="bodySmall" tone="soft">
            {count}
          </Text>
        </View>
        <Icon name="forward" size={18} color={colors.inkSoft} />
      </View>
    </Card>
  );
}

/** Ma photo sur mon profil : un badge appareil photo dit qu'on peut la toucher pour la changer. */
function EditableAvatar({ user, onPress }: { user: UserSummary; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={user.image ? "Changer ma photo de profil" : "Ajouter une photo de profil"}
      hitSlop={6}
    >
      <Avatar user={user} size={76} />
      <View className="absolute -bottom-0.5 -right-0.5 h-7 w-7 items-center justify-center rounded-full border-2 border-paper bg-tomato">
        <Icon name="camera" size={14} color={colors.onTomato} />
      </View>
    </Pressable>
  );
}
