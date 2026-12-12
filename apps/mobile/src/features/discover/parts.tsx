import { type RecipeCard as RecipeCardData } from "@feuillete/shared";
import { router } from "expo-router";
import { type ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { Loader } from "@/components/Loader";
import { RecipeCard } from "@/components/RecipeCard";
import { RecipeCardSkeleton } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { isOfflineError } from "@/lib/api";
import { useTheme } from "@/theme";

/** Ouvre la fiche d'une recette (lot 3). Seul l'identifiant passe dans l'adresse. */
export function openRecipe(id: string) {
  router.push({ pathname: "/recipe/[id]", params: { id } });
}

export type Moment = "morning" | "noon" | "afternoon" | "evening";

/** Même découpage que l'API (feed.ts), à l'heure du téléphone : l'en-tête s'affiche sans attendre le serveur. */
export function momentOf(now = new Date()): Moment {
  const h = now.getHours();
  if (h >= 5 && h < 11) return "morning";
  if (h >= 11 && h < 14) return "noon";
  if (h >= 14 && h < 17) return "afternoon";
  return "evening";
}

export const MOMENT_COPY: Record<Moment, { hello: string; title: string; section: string }> = {
  morning: { hello: "Bonjour", title: "Un bon petit-déj ?", section: "Pour ce matin" },
  noon: { hello: "Bonjour", title: "On mange quoi ce midi ?", section: "Pour ce midi" },
  afternoon: { hello: "Bonjour", title: "Une petite douceur ?", section: "Pour le goûter" },
  evening: { hello: "Bonsoir", title: "On mange quoi ce soir ?", section: "Pour ce soir" },
};

/** Titre d'une section du fil, avec un lien « Tout voir » facultatif. */
export function SectionTitle({ title, note, action }: { title: string; note?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="flex-row items-end gap-3">
      <View className="flex-1">
        {note ? <Text variant="note">{note}</Text> : null}
        <Text variant="cardTitle" accessibilityRole="header">
          {title}
        </Text>
      </View>
      {action ? (
        <Pressable accessibilityRole="link" onPress={action.onPress} hitSlop={8} className="min-h-12 justify-end pb-0.5">
          <Text variant="bodySmall" tone="tomato" className="font-semibold">
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Rangée de mini-cartes qui défile à l'horizontale (carrousels de l'accueil et de la recherche). */
export function RecipeCarousel({
  recipes,
  label,
  caption,
}: {
  recipes: RecipeCardData[];
  label: string;
  /** Sous chaque carte (« Léa l'a faite »). */
  caption?: (r: RecipeCardData, index: number) => ReactNode;
}) {
  return (
    <ScrollView
      horizontal
      accessibilityLabel={label}
      showsHorizontalScrollIndicator={false}
      // Le carrousel s'arrête à la marge droite (les intercalaires restent visibles) ; pb-1 laisse voir l'ombre tampon.
      contentContainerClassName="gap-3 pb-1 pr-1"
    >
      {recipes.map((r, i) => (
        <View key={r.id} className="w-[152px] gap-1.5">
          <RecipeCard recipe={r} variant="mini" onPress={() => openRecipe(r.id)} />
          {caption?.(r, i)}
        </View>
      ))}
    </ScrollView>
  );
}

/** Raccourci vers « Dans mon frigo » (parcours P2 : Accueil → frigo). */
export function FridgeEntry() {
  const { colors } = useTheme();
  return (
    <Card
      onPress={() => router.push("/fridge")}
      accessibilityLabel="Dans mon frigo : trouve quoi cuisiner avec ce que tu as"
      className="p-3.5"
    >
      <View className="flex-row items-center gap-3">
        <View className="h-11 w-11 items-center justify-center rounded-full bg-mie">
          <Icon name="basket" size={22} color={colors.ink} />
        </View>
        <View className="flex-1">
          <Text variant="subtitle">Dans mon frigo</Text>
          <Text variant="bodySmall" tone="soft">
            Dis-moi ce que tu as, je te dis quoi cuisiner.
          </Text>
        </View>
        <Icon name="forward" size={20} color={colors.ink} />
      </View>
    </Card>
  );
}

/** Squelettes pendant le premier chargement d'une liste. */
export function ListSkeleton({ count = 3, variant = "large" }: { count?: number; variant?: "large" | "list" }) {
  return (
    <View className="gap-4">
      {Array.from({ length: count }, (_, i) => (
        <RecipeCardSkeleton key={i} variant={variant} />
      ))}
    </View>
  );
}

/** Erreur de chargement : « hors ligne » si le serveur n'a pas pu être joint, sinon une erreur, avec « Réessayer ». */
export function LoadError({ error, onRetry, title }: { error: unknown; onRetry: () => void; title?: string }) {
  const offline = isOfflineError(error);
  return (
    <EmptyState
      kind={offline ? "offline" : "error"}
      title={offline ? "Pas de réseau" : (title ?? "Impossible de charger")}
      note={offline ? "vérifie ta connexion, on t'attend" : "un petit souci de notre côté"}
      actionLabel="Réessayer"
      onAction={onRetry}
    />
  );
}

/** Pied d'une liste paginée : chargement de la page suivante, ou bouton pour réessayer si elle a échoué. */
export function ListFooter({ loading, failed, onRetry }: { loading: boolean; failed: boolean; onRetry: () => void }) {
  if (loading)
    return (
      <View className="items-center py-4">
        <Loader label="Chargement de la suite" />
      </View>
    );
  if (failed)
    return (
      <View className="items-center gap-2 py-2">
        <Text variant="bodySmall" tone="soft">
          La suite n&apos;a pas pu être chargée.
        </Text>
        <Button label="Réessayer" variant="secondary" size="sm" onPress={onRetry} />
      </View>
    );
  return null;
}

/** Contrôle « tirer pour rafraîchir » aux couleurs du tampon (jour et nuit). */
export function useRefreshControl(refreshing: boolean, onRefresh: () => void) {
  const { colors } = useTheme();
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      colors={[colors.tomato]}
      tintColor={colors.tomato}
      progressBackgroundColor={colors.card}
      accessibilityLabel="Tirer pour rafraîchir"
    />
  );
}
