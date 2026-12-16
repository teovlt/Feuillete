import { type MyStamped, type RecipeCard as Card } from "@feuillete/shared";
import { router } from "expo-router";
import { useState } from "react";
import { FlatList, View } from "react-native";

import { Button, IconButton } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { RecipeCard } from "@/components/RecipeCard";
import { listContentStyle, Screen } from "@/components/Screen";
import { UnderlineTabs } from "@/components/Tabs";
import { Text } from "@/components/Text";
import { usePullToRefresh } from "@/features/discover/queries";
import { ListSkeleton, LoadError, openRecipe, useRefreshControl } from "@/features/discover/parts";
import { NewNotebookSheet } from "@/features/profile/NotebookSheets";
import { NotebookRow, PagedList, plural, ProfileHeader } from "@/features/profile/parts";
import { FAVORITES_ID, useMyRecipes, useMyStamps, useSaved } from "@/features/profile/queries";
import { useNotebooks } from "@/features/recipe/queries";
import { useMe } from "@/lib/me";

type Tab = "recipes" | "stamps" | "notebooks";

const TABS: { key: Tab; label: string }[] = [
  { key: "recipes", label: "Mon carnet" },
  { key: "stamps", label: "Tamponnées" },
  { key: "notebooks", label: "Favoris" },
];

/**
 * Mon profil (docs/SPEC.md, écran 31) : en-tête, compteurs, demandes d'abonnement en attente (compte privé),
 * puis les onglets Mon carnet (mes recettes publiées), Tamponnées (ce que j'ai fait) et Favoris et carnets.
 */
export default function Profile() {
  const me = useMe();
  const [tab, setTab] = useState<Tab>("recipes");
  const recipes = useMyRecipes(tab === "recipes");
  const stamps = useMyStamps(tab === "stamps");

  if (!me.data) {
    return (
      <Screen section="carnet">
        {me.isError ? <LoadError error={me.error} onRetry={() => void me.refetch()} /> : <ListSkeleton count={2} variant="list" />}
      </Screen>
    );
  }
  const data = me.data;
  const username = data.username;

  const header = (
    <View className="gap-5 pb-1">
      <View className="flex-row items-center justify-between">
        <Text variant="note">mon carnet</Text>
        <IconButton icon="settings" label="Réglages" onPress={() => router.push("/settings")} />
      </View>
      <ProfileHeader
        user={data}
        bio={data.profile.bio}
        city={data.profile.city}
        isPrivate={data.profile.isPrivate}
        counts={data.counts}
        onOpenList={username ? (list) => router.push({ pathname: "/user/[username]/[list]", params: { username, list } }) : undefined}
        onAvatarPress={() => router.push({ pathname: "/profile/edit", params: { photo: "1" } })}
        actions={<Button label="Modifier mon profil" variant="secondary" icon="edit" onPress={() => router.push("/profile/edit")} />}
      />
      {data.counts.pendingRequests > 0 ? (
        <Button
          label={plural(data.counts.pendingRequests, "demande d'abonnement", "demandes d'abonnement")}
          variant="ghost"
          icon="users"
          onPress={() => router.push("/follow-requests")}
        />
      ) : null}
      <UnderlineTabs label="Mon carnet" options={TABS} value={tab} onChange={setTab} />
    </View>
  );

  return (
    <Screen list section="carnet">
      {tab === "recipes" ? (
        <PagedList<Card>
          testID="my-recipes"
          query={recipes}
          header={header}
          keyOf={(r) => r.id}
          renderItem={(r) => <RecipeCard recipe={r} variant="list" onPress={() => openRecipe(r.id)} />}
          onRefresh={me.refetch}
          empty={{
            title: "Ton carnet est vide",
            note: "publie ta première recette",
            actionLabel: "Créer une recette",
            onAction: () => router.navigate("/create"),
          }}
        />
      ) : tab === "stamps" ? (
        <PagedList<MyStamped>
          testID="my-stamps"
          query={stamps}
          header={header}
          keyOf={(s) => s.recipe.id}
          renderItem={(s) => (
            <View className="gap-1">
              <RecipeCard recipe={s.recipe} variant="list" stamped onPress={() => openRecipe(s.recipe.id)} />
              <Text variant="caption" tone="soft" className="pl-1">
                {s.stampCount > 1 ? `faite ${s.stampCount} fois` : "faite une fois"}
              </Text>
            </View>
          )}
          onRefresh={me.refetch}
          empty={{
            title: "Rien de tamponné pour l'instant",
            note: "cuisine une recette, puis « Je l'ai fait ! »",
            actionLabel: "Trouver une recette",
            onAction: () => router.navigate("/"),
          }}
        />
      ) : (
        <NotebooksTab header={header} refreshMe={me.refetch} />
      )}
    </Screen>
  );
}

type Row = { kind: "favorites" } | { kind: "notebook"; id: string; name: string; recipeCount: number; covers: string[] };

/** Favoris et carnets : « Tous mes favoris » d'abord, puis mes carnets, et la création d'un carnet. */
function NotebooksTab({ header, refreshMe }: { header: React.ReactElement; refreshMe: () => Promise<unknown> }) {
  const notebooks = useNotebooks(true);
  const saved = useSaved(true);
  const [creating, setCreating] = useState(false);
  const { refreshing, onRefresh } = usePullToRefresh(() => Promise.all([notebooks.refetch(), saved.refetch(), refreshMe()]));
  const refreshControl = useRefreshControl(refreshing, onRefresh);

  const savedItems = saved.data?.pages.flatMap((p) => p.items) ?? [];
  const savedCount = saved.data ? `${savedItems.length}${saved.hasNextPage ? "+" : ""}` : "…";
  const rows: Row[] = [{ kind: "favorites" }, ...(notebooks.data?.items ?? []).map((n) => ({ kind: "notebook" as const, ...n }))];

  const openNotebook = (id: string) => router.push({ pathname: "/notebook/[id]", params: { id } });

  return (
    <>
      <FlatList<Row>
        testID="my-notebooks"
        data={rows}
        keyExtractor={(r) => (r.kind === "favorites" ? FAVORITES_ID : r.id)}
        ListHeaderComponent={header}
        renderItem={({ item }) =>
          item.kind === "favorites" ? (
            <NotebookRow
              icon="heart"
              notebook={{
                name: "Tous mes favoris",
                recipeCount: savedItems.length,
                covers: savedItems.flatMap((r) => (r.cover ? [r.cover] : [])),
              }}
              countLabel={`${savedCount} recette${savedItems.length > 1 || saved.hasNextPage ? "s" : ""}`}
              onPress={() => openNotebook(FAVORITES_ID)}
            />
          ) : (
            <NotebookRow notebook={item} onPress={() => openNotebook(item.id)} />
          )
        }
        ListFooterComponent={
          notebooks.isPending ? (
            <ListSkeleton count={1} variant="list" />
          ) : notebooks.isError ? (
            <LoadError error={notebooks.error} onRetry={() => void notebooks.refetch()} title="Impossible de charger tes carnets" />
          ) : (
            <View className="gap-3">
              {notebooks.data.items.length === 0 ? (
                <EmptyState title="Range tes recettes en carnets" note="« Soirs de semaine », « Noël »…" />
              ) : null}
              <Button label="Nouveau carnet" variant="secondary" icon="plus" onPress={() => setCreating(true)} />
            </View>
          )
        }
        refreshControl={refreshControl}
        contentContainerStyle={listContentStyle}
      />
      <NewNotebookSheet visible={creating} onClose={() => setCreating(false)} onCreated={(n) => openNotebook(n.id)} />
    </>
  );
}
