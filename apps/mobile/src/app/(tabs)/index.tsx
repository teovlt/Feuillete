import { type FeedItem, type RecipeCard as RecipeCardData } from "@feuillete/shared";
import { router } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { IconButton } from "@/components/Button";
import { Tag } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { FeedCard } from "@/components/FeedCard";
import { RecipeCard } from "@/components/RecipeCard";
import { listContentStyle, Screen } from "@/components/Screen";
import { SegmentedControl } from "@/components/Tabs";
import { Text } from "@/components/Text";
import { BrandBar, ScreenHeader } from "@/components/TopBar";
import { defaultFilters, toSearchQuery } from "@/features/discover/filters";
import {
  FridgeEntry,
  ListFooter,
  ListSkeleton,
  LoadError,
  MOMENT_COPY,
  momentOf,
  openRecipe,
  RecipeCarousel,
  SectionTitle,
  useRefreshControl,
} from "@/features/discover/parts";
import { flatPages, useForYou, useFriendsFeed, usePullToRefresh, useRecipeSearch } from "@/features/discover/queries";
import { useUnreadCount } from "@/features/notifications/queries";
import { openProfile } from "@/features/profile/parts";
import { DevCatalogueLink } from "@/dev/DevCatalogueLink";
import { useMe } from "@/lib/me";

type HomeTab = "foryou" | "friends";

/**
 * Accueil (docs/SPEC.md §4 « Découvrir ») : « Pour toi » (suggestions du moment selon mes régimes, allergies et
 * envies ; ce que mes amis ont cuisiné ; de saison ; tendances ; puis les dernières recettes publiées, page
 * après page) et « Amis » (le fil des tampons et des publications des comptes suivis).
 */
export default function Home() {
  const [tab, setTab] = useState<HomeTab>("foryou");
  return (
    <Screen
      list
      section="decouvrir"
      header={
        <View className="gap-2 pb-2">
          <BrandBar right={<NotificationsBell />} />
          <SegmentedControl<HomeTab>
            label="Accueil"
            value={tab}
            onChange={setTab}
            options={[
              { key: "foryou", label: "Pour toi" },
              { key: "friends", label: "Amis" },
            ]}
          />
        </View>
      }
    >
      {tab === "foryou" ? <ForYouFeed /> : <FriendsFeed />}
    </Screen>
  );
}

/** La cloche de l'accueil (docs/SPEC.md §5 : les notifications vivent dans l'onglet Accueil), avec la pastille des non lues. */
function NotificationsBell() {
  const unread = useUnreadCount();
  return <IconButton icon="bell" label="Notifications" badge={unread.data?.count ?? 0} onPress={() => router.push("/notifications")} />;
}

/* ───────── Pour toi ───────── */

function ForYouFeed() {
  const me = useMe();
  const forYou = useForYou();
  // Bas de l'accueil : les dernières recettes publiées, filtrées par mes régimes et allergies, sans fin.
  const freshQuery = useMemo(() => ({ ...toSearchQuery("", defaultFilters(me.data)), sort: "recent" as const }), [me.data]);
  const fresh = useRecipeSearch(freshQuery, me.data !== undefined);
  const items = flatPages(fresh.data);

  const refresh = useCallback(() => Promise.all([forYou.refetch(), fresh.refetch()]), [forYou, fresh]);
  const { refreshing, onRefresh } = usePullToRefresh(refresh);
  const refreshControl = useRefreshControl(refreshing, onRefresh);

  const moment = forYou.data?.moment ?? momentOf();
  const copy = MOMENT_COPY[moment];
  const firstName = me.data?.name.split(" ")[0] ?? "";
  const data = forYou.data;
  const nothingAtAll =
    data &&
    !data.tonight.length &&
    !data.seasonal.length &&
    !data.friendsCooked.length &&
    !data.trending.length &&
    fresh.isSuccess &&
    !items.length;

  const header = (
    <View className="gap-6 pb-2">
      <ScreenHeader note={firstName ? `${copy.hello} ${firstName},` : `${copy.hello},`} title={copy.title} />
      <FridgeEntry />
      {forYou.isPending ? (
        <ListSkeleton count={1} />
      ) : forYou.isError && !data ? (
        <LoadError error={forYou.error} onRetry={() => void forYou.refetch()} title="Impossible de charger tes suggestions" />
      ) : data ? (
        <>
          {data.tonight.length ? <Tonight moment={copy.section} recipes={data.tonight} /> : null}
          {data.friendsCooked.length ? (
            <View className="gap-3">
              <SectionTitle title="Tes amis ont cuisiné" />
              <RecipeCarousel
                label="Recettes cuisinées par tes amis"
                recipes={data.friendsCooked.map((f) => f.recipe)}
                caption={(_, i) => {
                  const f = data.friendsCooked[i];
                  if (!f) return null;
                  return (
                    <View className="flex-row items-center gap-1.5" accessibilityLabel={`${f.user.name} l'a faite`}>
                      <Avatar user={f.user} size={20} />
                      <Text variant="caption" numberOfLines={1} className="flex-1">
                        {f.user.name.split(" ")[0]} l&apos;a faite
                      </Text>
                    </View>
                  );
                }}
              />
            </View>
          ) : null}
          {data.seasonal.length ? (
            <View className="gap-3">
              <Tag label="De saison" variant="seasonal" icon="leaf" />
              <SectionTitle
                title="Ce mois-ci au marché"
                action={{ label: "Tout voir", onPress: () => router.navigate({ pathname: "/search", params: { seasonal: "1" } }) }}
              />
              <RecipeCarousel label="Recettes de saison" recipes={data.seasonal} />
            </View>
          ) : null}
          {data.trending.length ? (
            <View className="gap-3">
              <SectionTitle title="Ça tamponne en ce moment" />
              <RecipeCarousel label="Recettes en tendance" recipes={data.trending} />
            </View>
          ) : null}
        </>
      ) : null}
      {items.length ? <SectionTitle title="Fraîchement publiées" /> : null}
      {nothingAtAll ? (
        <EmptyState
          title="Le carnet se remplit bientôt"
          note="publie la première recette, ou suis tes proches"
          actionLabel="Trouver des proches"
          onAction={() => router.navigate({ pathname: "/search", params: { mode: "people" } })}
        />
      ) : null}
    </View>
  );

  return (
    <FlatList<RecipeCardData>
      testID="for-you-list"
      data={items}
      keyExtractor={(r) => r.id}
      renderItem={({ item }) => <RecipeCard recipe={item} onPress={() => openRecipe(item.id)} />}
      ListHeaderComponent={header}
      ListFooterComponent={
        <View className="gap-4">
          {fresh.isPending && me.data ? <ListSkeleton count={2} /> : null}
          <ListFooter loading={fresh.isFetchingNextPage} failed={fresh.isFetchNextPageError} onRetry={() => void fresh.fetchNextPage()} />
          <DevCatalogueLink />
        </View>
      }
      onEndReached={() => {
        if (fresh.hasNextPage && !fresh.isFetching) void fresh.fetchNextPage();
      }}
      onEndReachedThreshold={0.6}
      refreshControl={refreshControl}
      contentContainerStyle={listContentStyle}
      keyboardShouldPersistTaps="handled"
    />
  );
}

/** « Pour ce soir » : la première suggestion en grand, les suivantes en carrousel. */
function Tonight({ moment, recipes }: { moment: string; recipes: RecipeCardData[] }) {
  const [first, ...rest] = recipes;
  if (!first) return null;
  return (
    <View className="gap-3">
      <SectionTitle title={moment} note="selon tes goûts" />
      <RecipeCard recipe={first} onPress={() => openRecipe(first.id)} />
      {rest.length ? <RecipeCarousel label={`Autres idées ${moment.toLowerCase()}`} recipes={rest} /> : null}
    </View>
  );
}

/* ───────── Amis ───────── */

function FriendsFeed() {
  const feed = useFriendsFeed();
  const items = flatPages(feed.data);
  const refresh = useCallback(() => feed.refetch(), [feed]);
  const { refreshing, onRefresh } = usePullToRefresh(refresh);
  const refreshControl = useRefreshControl(refreshing, onRefresh);

  return (
    <FlatList<FeedItem>
      testID="friends-list"
      data={items}
      keyExtractor={(item) => `${item.type}-${item.id}`}
      renderItem={({ item }) => (
        <FeedCard item={item} onPress={() => openRecipe(item.recipe.id)} onUserPress={() => openProfile(item.user.username)} />
      )}
      ListEmptyComponent={
        feed.isPending ? (
          <ListSkeleton count={2} />
        ) : feed.isError ? (
          <LoadError error={feed.error} onRetry={() => void feed.refetch()} title="Impossible de charger le fil" />
        ) : (
          <EmptyState
            title="Ton fil est encore calme"
            note="suis tes proches pour voir ce qu'ils cuisinent"
            actionLabel="Trouver des proches"
            onAction={() => router.navigate({ pathname: "/search", params: { mode: "people" } })}
          />
        )
      }
      ListFooterComponent={
        <ListFooter loading={feed.isFetchingNextPage} failed={feed.isFetchNextPageError} onRetry={() => void feed.fetchNextPage()} />
      }
      onEndReached={() => {
        if (feed.hasNextPage && !feed.isFetching) void feed.fetchNextPage();
      }}
      onEndReachedThreshold={0.6}
      refreshControl={refreshControl}
      contentContainerStyle={listContentStyle}
    />
  );
}
