import { DIFFICULTY_LABELS } from "@feuillete/shared";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { Card } from "@/components/Card";
import { RecipePhoto } from "@/components/Photo";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { ListSkeleton, LoadError } from "@/features/discover/parts";
import { api } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { formatDuration } from "@/lib/format";

/**
 * Fiche recette PROVISOIRE : les écrans Découvrir et Recherche y mènent déjà. La vraie fiche (ingrédients,
 * portions, étapes, mode cuisine, Je l'ai fait) est le lot 3 de la phase 6.
 */
export default function RecipePlaceholder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: session } = useSession();
  const recipe = useQuery({
    queryKey: ["recipes", session?.user.id ?? null, "detail", id],
    queryFn: () => api.recipe(id),
    enabled: Boolean(id && session),
  });

  return (
    <Screen
      section="recettes"
      header={<TopBar title="Recette" onLeft={() => (router.canGoBack() ? router.back() : router.replace("/"))} />}
    >
      {recipe.isPending ? (
        <ListSkeleton count={1} />
      ) : recipe.isError ? (
        <LoadError error={recipe.error} onRetry={() => void recipe.refetch()} title="Impossible d'ouvrir la recette" />
      ) : (
        <>
          <RecipePhoto uri={recipe.data.cover} height={200} rounded />
          <View className="gap-1">
            <Text variant="title">{recipe.data.title}</Text>
            <Text variant="bodySmall" tone="soft">
              par {recipe.data.author.name} · {formatDuration(recipe.data.totalMinutes)} · {DIFFICULTY_LABELS[recipe.data.difficulty]}
            </Text>
          </View>
          <Card>
            <View className="p-4">
              <Text variant="body" tone="soft">
                La fiche complète (ingrédients, portions, étapes et mode cuisine) arrive avec le lot 3.
              </Text>
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}
