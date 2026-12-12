import {
  ALLERGEN_LABELS,
  ALLERGENS,
  DIET_LABELS,
  DIETS,
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  DISH_TYPE_LABELS,
  DISH_TYPES,
} from "@feuillete/shared";
import { type ReactNode, useState } from "react";
import { ScrollView, View } from "react-native";

import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { Switch } from "@/components/Selection";
import { BottomSheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { formatBudget, formatDuration } from "@/lib/format";

import { type SearchFilters, type SearchSort, SORT_LABELS, TIME_OPTIONS, toggle } from "./filters";

type Props = {
  visible: boolean;
  value: SearchFilters;
  /** Filtres de départ (mes régimes et allergies) : « Réinitialiser » y revient. */
  defaults: SearchFilters;
  onApply: (filters: SearchFilters) => void;
  onClose: () => void;
};

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-1">
      <Text variant="label" accessibilityRole="header">
        {title}
      </Text>
      <View className="flex-row flex-wrap gap-x-2">{children}</View>
    </View>
  );
}

/**
 * Feuille de filtres de la recherche (écran 14) : on règle tout, puis « Voir les recettes » applique d'un coup.
 * Un appui sur une puce déjà choisie la retire (choix unique : temps, budget, difficulté, type de plat).
 */
export function FilterSheet({ visible, value, defaults, onApply, onClose }: Props) {
  const [draft, setDraft] = useState(value);
  // À chaque ouverture, le brouillon repart des filtres appliqués (ajusté au rendu, sans effet).
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(value);
  }

  const set = (patch: Partial<SearchFilters>) => setDraft((d) => ({ ...d, ...patch }));
  const one = <T,>(current: T | undefined, next: T) => (current === next ? undefined : next);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Filtres"
      footer={
        <View className="flex-row gap-3">
          <Button label="Réinitialiser" variant="secondary" onPress={() => setDraft(defaults)} className="flex-1" />
          <Button label="Voir les recettes" onPress={() => onApply(draft)} className="flex-1" />
        </View>
      }
    >
      <ScrollView className="max-h-[440px]" contentContainerClassName="gap-4 pb-2" keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between gap-3">
          <Text variant="subtitle">Seulement de saison</Text>
          <Switch label="Seulement de saison" value={draft.seasonal} onValueChange={(seasonal) => set({ seasonal })} />
        </View>
        <Group title="Temps maximum">
          {TIME_OPTIONS.map((m) => (
            <Chip
              key={m}
              label={formatDuration(m)}
              selected={draft.maxMinutes === m}
              onPress={() => set({ maxMinutes: one(draft.maxMinutes, m) })}
            />
          ))}
        </Group>
        <Group title="Budget maximum">
          {[1, 2, 3].map((b) => (
            <Chip key={b} label={formatBudget(b)} selected={draft.budget === b} onPress={() => set({ budget: one(draft.budget, b) })} />
          ))}
        </Group>
        <Group title="Difficulté">
          {DIFFICULTIES.map((d) => (
            <Chip
              key={d}
              label={DIFFICULTY_LABELS[d]}
              selected={draft.difficulty === d}
              onPress={() => set({ difficulty: one(draft.difficulty, d) })}
            />
          ))}
        </Group>
        <Group title="Type de plat">
          {DISH_TYPES.map((t) => (
            <Chip
              key={t}
              label={DISH_TYPE_LABELS[t]}
              selected={draft.dishType === t}
              onPress={() => set({ dishType: one(draft.dishType, t) })}
            />
          ))}
        </Group>
        <Group title="Régime">
          {DIETS.map((d) => (
            <Chip
              key={d}
              label={DIET_LABELS[d]}
              tone="basil"
              selected={draft.diets.includes(d)}
              onPress={() => set({ diets: toggle(draft.diets, d) })}
            />
          ))}
        </Group>
        <Group title="Sans ces allergènes">
          {ALLERGENS.map((a) => (
            <Chip
              key={a}
              label={ALLERGEN_LABELS[a]}
              selected={draft.excludeAllergens.includes(a)}
              onPress={() => set({ excludeAllergens: toggle(draft.excludeAllergens, a) })}
            />
          ))}
        </Group>
        <Group title="Trier par">
          {(Object.keys(SORT_LABELS) as SearchSort[]).map((s) => (
            <Chip key={s} label={SORT_LABELS[s]} selected={draft.sort === s} onPress={() => set({ sort: s })} />
          ))}
        </Group>
      </ScrollView>
    </BottomSheet>
  );
}
