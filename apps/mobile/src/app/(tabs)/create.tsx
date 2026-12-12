import { router } from "expo-router";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { Tag } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { ListRow } from "@/components/Rows";
import { Screen } from "@/components/Screen";
import { Skeleton, SkeletonGroup } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { ScreenHeader } from "@/components/TopBar";
import { useMyDrafts, useMyPublished } from "@/features/creation/queries";
import { openRecipeEditor } from "@/features/creation/RecipeEditorScreen";
import { isOfflineError } from "@/lib/api";
import { relativeTime } from "@/lib/format";

/**
 * Onglet « + Créer » : nouvelle recette, brouillons à reprendre (gardés sur le téléphone ou synchronisés),
 * et mes dernières recettes publiées à modifier.
 */
export default function Create() {
  const drafts = useMyDrafts();
  const published = useMyPublished();
  const offline = isOfflineError(drafts.remote.error) || isOfflineError(published.error);
  const loading = drafts.local.isPending || (drafts.remote.isPending && !offline);

  return (
    <Screen section="carnet">
      <ScreenHeader note="à toi de jouer" title="Créer" />
      <Text tone="soft">Une recette de famille, celle des potes ou la tienne : en 3 étapes, avec un brouillon gardé en continu.</Text>
      <Button label="Nouvelle recette" icon="plus" onPress={() => router.push("/recipe-editor/new")} />

      {offline ? (
        <Text variant="bodySmall" tone="soft" accessibilityLiveRegion="polite">
          Hors ligne : tu vois les brouillons gardés sur ce téléphone.
        </Text>
      ) : null}

      <View className="gap-1">
        <Text variant="label" accessibilityRole="header">
          Tes brouillons
        </Text>
        {loading ? (
          <SkeletonGroup label="Chargement des brouillons">
            <View className="gap-2 pt-1">
              <Skeleton height={44} />
              <Skeleton height={44} />
            </View>
          </SkeletonGroup>
        ) : drafts.items.length === 0 ? (
          <EmptyState kind="empty" title="Aucun brouillon" note="ta prochaine recette t'attend" />
        ) : (
          drafts.items.map((d, i) => (
            <ListRow
              key={d.id}
              icon="edit"
              label={d.title || "Sans titre"}
              value={d.status === "published" ? "modifs en cours" : relativeTime(new Date(d.updatedAt).toISOString())}
              right={d.local ? <Tag label="Sur ce téléphone" variant="neutral" /> : undefined}
              onPress={() => openRecipeEditor(d.id)}
              last={i === drafts.items.length - 1}
            />
          ))
        )}
      </View>

      {published.data?.items.length ? (
        <View className="gap-1">
          <Text variant="label" accessibilityRole="header">
            Tes dernières recettes
          </Text>
          {published.data.items.map((r, i, all) => (
            <ListRow
              key={r.id}
              icon="edit"
              label={r.title}
              value="Modifier"
              onPress={() => openRecipeEditor(r.id)}
              last={i === all.length - 1}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
