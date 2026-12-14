import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { IconButton } from "@/components/Button";
import { Chip, Tag } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { TextField } from "@/components/Field";
import { RecipeCard } from "@/components/RecipeCard";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { missingLabel } from "@/features/discover/fridge";
import { ListSkeleton, LoadError, openRecipe } from "@/features/discover/parts";
import { useFridge, useIngredientSuggestions } from "@/features/discover/queries";
import { useMe } from "@/lib/me";
import { useStoredList } from "@/lib/stored-list";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

/** Découpe une saisie « poireaux, lardons ; crème » en ingrédients. */
function splitInput(text: string): string[] {
  return text
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Dans mon frigo (écran 15, parcours P2) : je saisis ce que j'ai, j'obtiens les recettes faisables, triées par
 * nombre d'ingrédients manquants. Mes ingrédients de base ne comptent jamais comme manquants. Le contenu du
 * frigo reste sur le téléphone pour la prochaine fois.
 */
export default function Fridge() {
  const me = useMe();
  const fridge = useStoredList("fridge", 40);
  const [input, setInput] = useState("");
  const typed = useDebouncedValue(input.trim(), 250);
  const suggestions = useIngredientSuggestions(typed);
  const results = useFridge(fridge.items);
  const staples = me.data?.preferences.pantryStaples ?? [];
  const have = new Set(fridge.items.map((i) => i.toLowerCase()));
  const proposals = (suggestions.data?.items ?? []).filter((s) => !have.has(s.name.toLowerCase())).slice(0, 5);

  function add(text: string) {
    const values = splitInput(text);
    if (!values.length) return;
    fridge.add(...values);
    setInput("");
  }

  return (
    <Screen
      section="decouvrir"
      header={<TopBar title="Dans mon frigo" onLeft={() => (router.canGoBack() ? router.back() : router.replace("/"))} />}
    >
      <Text variant="note">qu&apos;est-ce qu&apos;on fait avec ça ?</Text>
      <View className="gap-2">
        <TextField
          label="Ce que tu as"
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => add(input)}
          submitBehavior="submit"
          returnKeyType="done"
          autoCapitalize="none"
          placeholder="poireaux, lardons, crème…"
          right={
            input.trim() ? <IconButton icon="plus" label={`Ajouter ${input.trim()}`} variant="plain" onPress={() => add(input)} /> : null
          }
        />
        {proposals.length ? (
          <View className="flex-row flex-wrap gap-x-2" accessibilityLabel="Suggestions">
            {proposals.map((s) => (
              <Chip key={s.id} label={s.name} icon="plus" onPress={() => add(s.name)} />
            ))}
          </View>
        ) : null}
        {staples.length ? (
          <Text variant="bodySmall" tone="soft">
            Pas besoin d&apos;ajouter {staples.join(", ")} : on les compte comme acquis.
          </Text>
        ) : null}
      </View>

      {fridge.items.length ? (
        <View className="gap-1">
          <View className="flex-row items-center justify-between">
            <Text variant="label" accessibilityRole="header">
              Dans ton frigo
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retirer tous les ingrédients"
              onPress={fridge.clear}
              hitSlop={8}
              className="min-h-12 justify-center"
            >
              <Text variant="bodySmall" tone="tomato" className="font-semibold">
                Tout retirer
              </Text>
            </Pressable>
          </View>
          <View className="flex-row flex-wrap gap-x-2">
            {fridge.items.map((item) => (
              <Chip key={item} label={item} onRemove={() => fridge.remove(item)} />
            ))}
          </View>
        </View>
      ) : null}

      {!fridge.items.length ? (
        <EmptyState kind="empty" title="Qu'y a-t-il dans ton frigo ?" note="ajoute 2 ou 3 ingrédients pour commencer" />
      ) : results.isPending ? (
        <ListSkeleton count={3} variant="list" />
      ) : results.isError ? (
        <LoadError error={results.error} onRetry={() => void results.refetch()} title="Impossible de chercher" />
      ) : results.data.items.length === 0 ? (
        <EmptyState kind="search" title="Rien de faisable avec ça" note="ajoute un ingrédient ou deux" />
      ) : (
        <View className="gap-3" accessibilityLiveRegion="polite">
          <Text variant="label" accessibilityRole="header">
            {results.data.items.length > 1 ? `${results.data.items.length} recettes possibles` : "1 recette possible"}
          </Text>
          {results.data.items.map((m) => {
            const label = missingLabel(m);
            return (
              <RecipeCard
                key={m.recipe.id}
                recipe={m.recipe}
                variant="list"
                onPress={() => openRecipe(m.recipe.id)}
                badge={<Tag label={label.text} variant={m.missingCount === 0 ? "success" : "warning"} />}
                badgeLabel={label.spoken}
              />
            );
          })}
        </View>
      )}
    </Screen>
  );
}
