import { type Person, type RecipeCard as RecipeCardData } from "@feuillete/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, View } from "react-native";

import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { SearchField } from "@/components/Field";
import { type FollowState, PersonRow } from "@/components/PersonRow";
import { RecipeCard } from "@/components/RecipeCard";
import { listContentStyle, Screen } from "@/components/Screen";
import { Skeleton, SkeletonGroup } from "@/components/Skeleton";
import { UnderlineTabs } from "@/components/Tabs";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { ScreenHeader } from "@/components/TopBar";
import { FilterSheet } from "@/features/discover/FilterSheet";
import { activeFilters, defaultFilters, sameFilters, type SearchFilters, toSearchQuery } from "@/features/discover/filters";
import {
  FridgeEntry,
  ListFooter,
  ListSkeleton,
  LoadError,
  openRecipe,
  RecipeCarousel,
  SectionTitle,
  useRefreshControl,
} from "@/features/discover/parts";
import { flatPages, useForYou, usePeopleSearch, usePullToRefresh, useRecipeSearch } from "@/features/discover/queries";
import { openProfile } from "@/features/profile/parts";
import { api, errorMessage } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useStoredList } from "@/lib/stored-list";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

type Mode = "recipes" | "people";

/**
 * Recherche (écrans 13 et 14 de docs/SPEC.md) : plein texte sur les titres, ingrédients et auteurs, filtres en
 * feuille du bas, recherche de personnes. Sans texte ni filtre : recherches récentes, « Dans mon frigo », de
 * saison et tendances. Mes régimes et allergies de l'onboarding sont appliqués d'office (puces retirables).
 */
export default function Search() {
  const params = useLocalSearchParams<{ seasonal?: string; mode?: string }>();
  const me = useMe();
  const defaults = useMemo(() => defaultFilters(me.data), [me.data]);
  const [mode, setMode] = useState<Mode>("recipes");
  const [query, setQuery] = useState("");
  const q = useDebouncedValue(query.trim(), 300);
  const [filters, setFilters] = useState<SearchFilters>(defaults);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Mes préférences changent (chargement du compte, réglages) : les filtres suivent tant que je n'y ai pas touché.
  const [baseFilters, setBaseFilters] = useState(defaults);
  if (baseFilters !== defaults) {
    setBaseFilters(defaults);
    if (sameFilters(filters, baseFilters)) setFilters(defaults);
  }
  const recent = useStoredList("recent-searches", 8);

  // Liens depuis l'accueil : « Tout voir » de saison, « Trouver des proches ». Appliqués une fois (au rendu),
  // puis retirés de l'adresse pour qu'un nouveau lien identique soit de nouveau pris en compte.
  const intent = params.seasonal === "1" ? "seasonal" : params.mode === "people" ? "people" : null;
  const [handledIntent, setHandledIntent] = useState<string | null>(null);
  if (intent !== handledIntent) {
    setHandledIntent(intent);
    if (intent === "seasonal") {
      setMode("recipes");
      setFilters((f) => ({ ...f, seasonal: true }));
    } else if (intent === "people") {
      setMode("people");
    }
  }
  useEffect(() => {
    if (intent) router.setParams({ seasonal: undefined, mode: undefined });
  }, [intent]);

  const remember = () => {
    if (query.trim()) recent.add(query.trim());
  };

  return (
    <Screen
      list
      section="decouvrir"
      header={
        <View className="gap-3 pb-1 pt-4">
          <ScreenHeader note="une envie ?" title="Rechercher" />
          <SearchField
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={remember}
            placeholder={mode === "people" ? "Nom ou @pseudo" : "Une recette, un ingrédient, un auteur…"}
          />
          <UnderlineTabs<Mode>
            label="Que chercher"
            value={mode}
            onChange={setMode}
            options={[
              { key: "recipes", label: "Recettes" },
              { key: "people", label: "Personnes" },
            ]}
          />
        </View>
      }
    >
      {mode === "recipes" ? (
        <RecipeResults
          q={q}
          filters={filters}
          defaults={defaults}
          onFilters={setFilters}
          onOpenSheet={() => setSheetOpen(true)}
          recent={recent}
          onPickRecent={setQuery}
          onOpen={(id) => {
            remember();
            openRecipe(id);
          }}
        />
      ) : (
        <PeopleResults q={q} />
      )}
      <FilterSheet
        visible={sheetOpen}
        value={filters}
        defaults={defaults}
        onClose={() => setSheetOpen(false)}
        onApply={(f) => {
          setFilters(f);
          setSheetOpen(false);
        }}
      />
    </Screen>
  );
}

/* ───────── Recettes ───────── */

type RecipeResultsProps = {
  q: string;
  filters: SearchFilters;
  defaults: SearchFilters;
  onFilters: (f: SearchFilters) => void;
  onOpenSheet: () => void;
  recent: ReturnType<typeof useStoredList>;
  onPickRecent: (q: string) => void;
  onOpen: (id: string) => void;
};

function RecipeResults({ q, filters, defaults, onFilters, onOpenSheet, recent, onPickRecent, onOpen }: RecipeResultsProps) {
  // Des résultats dès qu'il y a du texte ou que les filtres diffèrent de ceux de départ.
  const showResults = q.length > 0 || !sameFilters(filters, defaults);
  const searchQuery = useMemo(() => toSearchQuery(q, filters), [q, filters]);
  const results = useRecipeSearch(searchQuery, showResults);
  const items = flatPages(results.data);
  const active = activeFilters(filters);

  const refresh = useCallback(() => results.refetch(), [results]);
  const { refreshing, onRefresh } = usePullToRefresh(refresh);
  const refreshControl = useRefreshControl(refreshing, onRefresh);

  const header = (
    <View className="gap-5 pb-1">
      <View className="flex-row items-center gap-2">
        <Button label={active.length ? `Filtres · ${active.length}` : "Filtres"} variant="secondary" size="sm" onPress={onOpenSheet} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pr-1" className="flex-1">
          {active.map((a) => (
            <Chip key={a.key} label={a.label} onRemove={() => onFilters(a.remove(filters))} />
          ))}
        </ScrollView>
      </View>
      {showResults ? null : (
        <SearchHome recent={recent} onPickRecent={onPickRecent} onSeasonal={() => onFilters({ ...filters, seasonal: true })} />
      )}
    </View>
  );

  return (
    <FlatList<RecipeCardData>
      testID="search-results"
      data={showResults ? items : []}
      keyExtractor={(r) => r.id}
      renderItem={({ item }) => <RecipeCard recipe={item} onPress={() => onOpen(item.id)} />}
      ListHeaderComponent={header}
      ListEmptyComponent={
        !showResults ? undefined : results.isPending ? (
          <ListSkeleton count={2} />
        ) : results.isError ? (
          <LoadError error={results.error} onRetry={() => void results.refetch()} title="La recherche n'a pas abouti" />
        ) : (
          <EmptyState
            kind="search"
            title="Aucune recette ne correspond"
            note={active.length ? "essaie un autre mot, ou retire un filtre" : "essaie un autre mot"}
            actionLabel={sameFilters(filters, defaults) ? undefined : "Réinitialiser les filtres"}
            onAction={() => onFilters(defaults)}
          />
        )
      }
      ListFooterComponent={
        <ListFooter
          loading={results.isFetchingNextPage}
          failed={results.isFetchNextPageError}
          onRetry={() => void results.fetchNextPage()}
        />
      }
      onEndReached={() => {
        if (showResults && results.hasNextPage && !results.isFetching) void results.fetchNextPage();
      }}
      onEndReachedThreshold={0.6}
      refreshControl={showResults ? refreshControl : undefined}
      contentContainerStyle={listContentStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    />
  );
}

/** Recherche sans texte (écran 13) : récentes, frigo, de saison, tendances. */
function SearchHome({
  recent,
  onPickRecent,
  onSeasonal,
}: {
  recent: ReturnType<typeof useStoredList>;
  onPickRecent: (q: string) => void;
  onSeasonal: () => void;
}) {
  // Les suggestions de l'accueil respectent déjà mes régimes et allergies : on les réutilise (souvent déjà en cache).
  const forYou = useForYou();
  return (
    <View className="gap-6">
      {recent.items.length ? (
        <View className="gap-1">
          <View className="flex-row items-center justify-between">
            <Text variant="label" accessibilityRole="header">
              Recherches récentes
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Effacer les recherches récentes"
              onPress={recent.clear}
              hitSlop={8}
              className="min-h-12 justify-center"
            >
              <Text variant="bodySmall" tone="tomato" className="font-semibold">
                Effacer
              </Text>
            </Pressable>
          </View>
          <View className="flex-row flex-wrap gap-x-2">
            {recent.items.map((r) => (
              <Chip key={r} label={r} icon="reset" onPress={() => onPickRecent(r)} />
            ))}
          </View>
        </View>
      ) : null}
      <FridgeEntry />
      {forYou.data?.seasonal.length ? (
        <View className="gap-3">
          <SectionTitle title="De saison" action={{ label: "Tout voir", onPress: onSeasonal }} />
          <RecipeCarousel label="Recettes de saison" recipes={forYou.data.seasonal} />
        </View>
      ) : null}
      {forYou.data?.trending.length ? (
        <View className="gap-3">
          <SectionTitle title="Tendances" />
          <RecipeCarousel label="Recettes en tendance" recipes={forYou.data.trending} />
        </View>
      ) : null}
    </View>
  );
}

/* ───────── Personnes ───────── */

function PeopleResults({ q }: { q: string }) {
  const toast = useToast();
  const { searching, query } = usePeopleSearch(q);
  const [follows, setFollows] = useState<Record<string, FollowState>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const people: Person[] = query.data?.items ?? [];

  async function toggleFollow(person: Person) {
    if (!person.username) return;
    const current = follows[person.id] ?? person.following;
    setBusy(person.id);
    try {
      if (current === "none") {
        const { status } = await api.follow(person.username);
        setFollows((f) => ({ ...f, [person.id]: status }));
      } else {
        await api.unfollow(person.username);
        setFollows((f) => ({ ...f, [person.id]: "none" }));
      }
    } catch (e) {
      toast.show({ message: errorMessage(e), variant: "error" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <FlatList<Person>
      testID="people-results"
      data={people}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => (
        <PersonRow
          person={item}
          following={follows[item.id] ?? item.following}
          busy={busy === item.id}
          onPress={() => openProfile(item.username)}
          onToggleFollow={() => void toggleFollow(item)}
        />
      )}
      ListHeaderComponent={
        <Text variant="label" accessibilityRole="header">
          {searching ? "Résultats" : "Des carnets à découvrir"}
        </Text>
      }
      ListEmptyComponent={
        query.isPending ? (
          <SkeletonGroup>
            {[0, 1, 2].map((i) => (
              <View key={i} className="flex-row items-center gap-3 py-3">
                <Skeleton width={44} height={44} radius={22} />
                <View className="flex-1 gap-2">
                  <Skeleton width="60%" height={14} />
                  <Skeleton width="35%" height={12} soft />
                </View>
              </View>
            ))}
          </SkeletonGroup>
        ) : query.isError ? (
          <LoadError error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <EmptyState
            kind={searching ? "search" : "empty"}
            title={searching ? "Personne à ce nom" : "Pas encore de suggestions"}
            note={searching ? "vérifie l'orthographe du @pseudo" : "invite tes proches à créer leur carnet"}
          />
        )
      }
      contentContainerStyle={{ ...listContentStyle, gap: 0 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    />
  );
}
