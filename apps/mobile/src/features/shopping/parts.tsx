import { formatAmount, parseIngredientLine, shoppingItemInputSchema } from "@feuillete/shared";
import { type ComponentRef, useRef, useState } from "react";
import { Pressable, type TextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { TextField } from "@/components/Field";
import { Icon } from "@/components/Icon";
import { BottomSheet } from "@/components/Sheet";
import { Skeleton, SkeletonGroup } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { useIngredientSuggestions } from "@/features/discover/queries";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { useTheme } from "@/theme";

import { type ListRecipe } from "./list";
import { type NewItem } from "./store";
import { locale } from "@/lib/i18n";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/** Bandeau hors ligne / synchronisation : la liste reste utilisable, les changements partiront plus tard. */
export function SyncBanner({ offline, pendingCount }: { offline: boolean; pendingCount: number }) {
  const { colors } = useTheme();
  if (!offline && !pendingCount) return null;
  const text = offline
    ? pendingCount
      ? `Hors ligne : ${plural(pendingCount, "changement")} ${pendingCount > 1 ? "partiront" : "partira"} au retour du réseau.`
      : "Hors ligne : voici ta dernière liste."
    : "Synchronisation…";
  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-2.5 rounded-card border-[1.5px] border-dashed border-ink bg-card px-3 py-2"
    >
      <Icon name={offline ? "wifioff" : "reset"} size={18} color={colors.ink} />
      <Text variant="bodySmall" className="flex-1">
        {text}
      </Text>
    </View>
  );
}

/** Puce d'une recette de la liste (maquette « Mes courses ») ; un appui ouvre ses actions. */
export function RecipeChip({ recipe, onPress }: { recipe: ListRecipe; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${recipe.title}, ${plural(recipe.itemCount, "article")}`}
      accessibilityHint="Voir la recette ou retirer ses articles"
      onPress={onPress}
      className="min-h-12 justify-center"
    >
      {({ pressed }) => (
        <View
          className={`min-h-8 max-w-[220px] flex-row items-center gap-1.5 rounded-full border-[1.5px] border-ink px-3 ${pressed ? "bg-mie" : "bg-ink"}`}
        >
          <Text variant="bodySmall" numberOfLines={1} className="font-medium" style={{ color: pressed ? colors.ink : colors.paper }}>
            {recipe.title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** Squelette du premier chargement : trois rayons. */
export function ShoppingSkeleton() {
  return (
    <SkeletonGroup label="Chargement de ta liste">
      <View className="gap-3 rounded-card border-[1.5px] border-ink bg-card p-3.5">
        {[3, 2, 2].map((n, i) => (
          <View key={i} className="gap-2.5">
            <Skeleton width={110} height={12} />
            {Array.from({ length: n }, (_, j) => (
              <Skeleton key={j} height={22} soft />
            ))}
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

type AddItemSheetProps = { visible: boolean; onClose: () => void; onAdd: (item: NewItem) => void };

/**
 * Ajouter un article (écran 30) : une saisie libre analysée comme les ingrédients d'une recette (« 2 l lait »,
 * « 6 œufs », « liquide vaisselle »), avec les suggestions du référentiel. La feuille reste ouverte pour en
 * ajouter plusieurs à la suite.
 */
export function AddItemSheet({ visible, onClose, onAdd }: AddItemSheetProps) {
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const parsed = parseIngredientLine(input);
  const name = useDebouncedValue(parsed.name.trim(), 250);
  const suggestions = useIngredientSuggestions(name);
  const amount = formatAmount(parsed);
  const lower = parsed.name.trim().toLocaleLowerCase(locale);
  const match = suggestions.data?.items.find(
    (s) => s.name.toLocaleLowerCase(locale) === lower || s.plural?.toLocaleLowerCase(locale) === lower,
  );
  const proposals = lower ? (suggestions.data?.items ?? []).filter((s) => s !== match).slice(0, 4) : [];

  function close() {
    setInput("");
    setError(null);
    setAdded(null);
    onClose();
  }

  function submit() {
    const label = parsed.note ? `${parsed.name} (${parsed.note})` : parsed.name;
    const check = shoppingItemInputSchema.safeParse({ label, quantity: parsed.quantity, unit: parsed.unit });
    if (!parsed.name.trim()) {
      setError("Écris ce qu'il te faut, par exemple « 2 l lait ».");
      return;
    }
    if (!check.success) {
      setError(check.error.issues[0]?.path[0] === "quantity" ? "Cette quantité n'est pas valable." : "80 caractères au plus.");
      return;
    }
    onAdd({ label: check.data.label, quantity: check.data.quantity, unit: check.data.unit, aisle: match?.aisle });
    setAdded(check.data.label.charAt(0).toLocaleUpperCase(locale) + check.data.label.slice(1));
    setInput("");
    setError(null);
    field.current?.focus();
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      title="Ajouter un article"
      footer={<Button label="Ajouter" icon="plus" onPress={submit} />}
    >
      <TextField
        ref={field}
        label="Article"
        value={input}
        onChangeText={(t) => {
          setInput(t);
          setError(null);
        }}
        onSubmitEditing={submit}
        submitBehavior="submit"
        returnKeyType="done"
        autoFocus
        placeholder="2 l lait, pain, liquide vaisselle…"
        error={error}
        hint={amount && parsed.name ? `${parsed.name} · ${amount}` : undefined}
      />
      {proposals.length ? (
        <View className="flex-row flex-wrap gap-x-2" accessibilityLabel="Suggestions">
          {proposals.map((s) => (
            <Chip
              key={s.id}
              label={s.name}
              icon="plus"
              onPress={() => {
                setInput(`${amount ? `${amount} ` : ""}${s.name}`);
                field.current?.focus();
              }}
            />
          ))}
        </View>
      ) : null}
      {added ? (
        <Text variant="bodySmall" tone="basil" accessibilityLiveRegion="polite">
          « {added} » est sur ta liste.
        </Text>
      ) : null}
    </BottomSheet>
  );
}

type RecipeSheetProps = {
  recipe: ListRecipe | null;
  onClose: () => void;
  onOpen: (recipeId: string) => void;
  onRemove: (recipe: ListRecipe) => void;
};

/** Actions sur une recette de la liste : l'ouvrir, ou retirer d'un coup les articles qu'elle a ajoutés. */
export function RecipeSheet({ recipe, onClose, onOpen, onRemove }: RecipeSheetProps) {
  return (
    <BottomSheet visible={recipe !== null} onClose={onClose} title={recipe?.title}>
      {recipe ? (
        <>
          <Text tone="soft">
            {plural(recipe.itemCount, "article")} de ta liste {recipe.itemCount > 1 ? "viennent" : "vient"} de cette recette. Un article
            partagé avec une autre recette garde la part de l&apos;autre.
          </Text>
          <Button label="Voir la recette" variant="secondary" icon="forward" onPress={() => onOpen(recipe.recipeId)} />
          <Button label="Retirer ses articles" variant="danger" icon="trash" onPress={() => onRemove(recipe)} />
        </>
      ) : null}
    </BottomSheet>
  );
}
