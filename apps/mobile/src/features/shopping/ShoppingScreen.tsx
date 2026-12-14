import { formatShoppingList, type ShoppingItem } from "@feuillete/shared";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Share, View } from "react-native";

import { Button, IconButton } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { listContentStyle, Screen } from "@/components/Screen";
import { Dialog } from "@/components/Sheet";
import { AisleHeader, ShoppingItemRow } from "@/components/ShoppingItemRow";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { ScreenHeader } from "@/components/TopBar";
import { LoadError, openRecipe, useRefreshControl } from "@/features/discover/parts";
import { usePullToRefresh } from "@/features/discover/queries";
import { errorMessage } from "@/lib/api";
import { useMe } from "@/lib/me";

import { useShoppingList } from "./hooks";
import { flatItems, type ListRecipe, recipesOf } from "./list";
import { AddItemSheet, RecipeChip, RecipeSheet, ShoppingSkeleton, SyncBanner } from "./parts";
import { type ShoppingOp } from "./list";
import { locale } from "@/lib/i18n";

const capitalizeFirst = (s: string) => s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/** Message quand le serveur refuse un changement : l'écran est déjà revenu à l'état confirmé. */
function refusedMessage(op: ShoppingOp): string {
  switch (op.kind) {
    case "check":
      return op.checked ? "L'article n'a pas pu être coché" : "L'article n'a pas pu être décoché";
    case "add":
      return `« ${op.item.label} » n'a pas pu être ajouté`;
    case "remove":
      return "L'article n'a pas pu être supprimé";
    case "clear":
      return "La liste n'a pas pu être vidée";
    case "removeRecipe":
      return "Les articles de la recette n'ont pas pu être retirés";
    default:
      return "La recette n'a pas pu être ajoutée";
  }
}

/**
 * Liste de courses (écrans 29 et 30 de docs/SPEC.md, parcours P5) : articles fusionnés et rangés par rayon,
 * cases à cocher, ajout à la main, retrait des articles d'une recette, vidage des cochés, partage en texte.
 * Tout marche sans réseau : les changements partent au retour de la connexion (voir store.ts).
 */
export function ShoppingScreen() {
  const toast = useToast();
  const me = useMe();
  const { view, store, loading, error, offline, pending } = useShoppingList();
  const [adding, setAdding] = useState(false);
  const [recipe, setRecipe] = useState<ListRecipe | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const { refreshing, onRefresh } = usePullToRefresh(() => store?.refresh() ?? Promise.resolve());
  const refreshControl = useRefreshControl(refreshing, onRefresh);

  useEffect(
    () => store?.onError((err, op) => toast.show({ message: refusedMessage(op), detail: errorMessage(err), variant: "error" })),
    [store, toast],
  );

  const items = view ? flatItems(view) : [];
  const recipes = view ? recipesOf(view) : [];
  const checkedCount = view?.checked ?? 0;
  const staples = me.data?.preferences.pantryStaples ?? [];

  function remove(item: ShoppingItem) {
    store?.removeItem(item.id);
    toast.show({ message: `« ${item.label} » retiré`, actionLabel: "Annuler", onAction: () => store?.restoreItem(item) });
  }

  async function share() {
    try {
      await Share.share({ message: formatShoppingList(items, "Mes courses") });
    } catch {
      toast.show({ message: "Impossible de partager la liste", variant: "error" });
    }
  }

  const header = (
    <View className="pb-1 pt-4">
      <ScreenHeader
        title="Mes courses"
        note={recipes.length ? `pour ${plural(recipes.length, "recette")}` : "pense à la crème"}
        action={
          <View className="flex-row gap-2">
            {items.some((i) => !i.checked) ? <IconButton icon="share" label="Partager la liste" onPress={() => void share()} /> : null}
            <IconButton icon="plus" label="Ajouter un article" variant="ink" onPress={() => setAdding(true)} />
          </View>
        }
      />
    </View>
  );

  let body;
  if (!view) {
    // Rien de connu : ni copie sur le téléphone, ni réponse du serveur.
    body =
      error && !loading ? (
        <LoadError error={error} onRetry={() => void store?.refresh()} title="Ta liste n'a pas pu être chargée" />
      ) : (
        <ShoppingSkeleton />
      );
  } else if (!items.length) {
    body = (
      <>
        <SyncBanner offline={offline} pendingCount={pending.length} />
        <EmptyState
          title="Ta liste est vide"
          note="ajoute les ingrédients d'une recette, ou un article à la main"
          actionLabel="Ajouter un article"
          onAction={() => setAdding(true)}
        />
        <Button label="Trouver une recette" variant="ghost" icon="search" onPress={() => router.navigate("/search")} />
      </>
    );
  } else {
    body = (
      <>
        <SyncBanner offline={offline} pendingCount={pending.length} />
        {recipes.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityLabel="Recettes de la liste"
            contentContainerClassName="gap-2 pr-1"
          >
            {recipes.map((r) => (
              <RecipeChip key={r.recipeId} recipe={r} onPress={() => setRecipe(r)} />
            ))}
          </ScrollView>
        ) : null}
        <View className="rounded-card border-[1.5px] border-ink bg-card px-3.5 pb-2 pt-1.5">
          {view.aisles.map((a) => (
            <View key={a.aisle} accessibilityLabel={a.label}>
              <AisleHeader aisle={a.aisle} count={a.items.filter((i) => !i.checked).length || undefined} />
              {a.items.map((item) => (
                <ShoppingItemRow
                  key={item.id}
                  item={item}
                  showSources={item.sources.length > 1}
                  onToggle={(i, checked) => store?.toggle(i.id, checked)}
                  onRemove={remove}
                />
              ))}
            </View>
          ))}
        </View>
        <Text variant="caption" tone="soft">
          Appui long sur un article pour le supprimer.
          {recipes.length && staples.length
            ? ` ${capitalizeFirst(staples.join(", "))} ne sont pas ajoutés depuis les recettes : tu en as toujours.`
            : ""}
        </Text>
        <View className="gap-2.5">
          {checkedCount ? (
            <Button
              label={`Vider les cochés (${checkedCount})`}
              variant="secondary"
              icon="check"
              onPress={() => {
                store?.clear("checked");
                toast.show({ message: `${plural(checkedCount, "article coché retiré", "articles cochés retirés")}` });
              }}
            />
          ) : null}
          <Button label="Tout effacer" variant="ghost" icon="trash" onPress={() => setConfirmClearAll(true)} />
        </View>
      </>
    );
  }

  return (
    <Screen list section="courses" header={header}>
      <ScrollView contentContainerStyle={listContentStyle} refreshControl={refreshControl} keyboardShouldPersistTaps="handled">
        {body}
      </ScrollView>
      <AddItemSheet visible={adding} onClose={() => setAdding(false)} onAdd={(item) => store?.addItem(item)} />
      <RecipeSheet
        recipe={recipe}
        onClose={() => setRecipe(null)}
        onOpen={(id) => {
          setRecipe(null);
          openRecipe(id);
        }}
        onRemove={(r) => {
          setRecipe(null);
          store?.removeRecipe(r.recipeId);
          toast.show({ message: `Articles de « ${r.title} » retirés` });
        }}
      />
      <Dialog
        visible={confirmClearAll}
        title="Tout effacer ?"
        message={`Les ${plural(items.length, "article")} de ta liste seront retirés, cochés ou non.`}
        confirmLabel="Tout effacer"
        destructive
        onConfirm={() => {
          setConfirmClearAll(false);
          store?.clear("all");
        }}
        onCancel={() => setConfirmClearAll(false)}
      />
    </Screen>
  );
}
