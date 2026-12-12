import {
  ALLERGEN_LABELS,
  ALLERGENS,
  type Allergen,
  CRAVING_LABELS,
  CRAVINGS,
  type Craving,
  type Diet,
  DIET_LABELS,
  DIETS,
  type Me,
} from "@feuillete/shared";
import { useState } from "react";

import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { ChipGroup, CRAVING_ICONS } from "@/features/access/onboarding";
import { ListSkeleton } from "@/features/discover/parts";
import { useUpdatePreferences } from "@/features/profile/queries";
import { goBack } from "@/features/recipe/parts";
import { errorMessage, isOfflineError } from "@/lib/api";
import { useMe } from "@/lib/me";

type Choices = { diets: Diet[]; allergies: Allergen[]; cravings: Craving[] };

/**
 * Régimes, allergies et envies (les mêmes puces que l'onboarding) : ils filtrent la recherche d'office et
 * personnalisent « Pour toi ».
 */
export default function Tastes() {
  const me = useMe();
  return (
    <Screen section="carnet" header={<TopBar title="Mes goûts" onLeft={goBack} />}>
      {me.data ? <TastesForm me={me.data} /> : <ListSkeleton count={2} variant="list" />}
    </Screen>
  );
}

function TastesForm({ me }: { me: Me }) {
  const toast = useToast();
  const update = useUpdatePreferences();
  const [choices, setChoices] = useState<Choices>({
    diets: me.preferences.diets,
    allergies: me.preferences.allergies,
    cravings: me.preferences.cravings,
  });

  function toggle<K extends keyof Choices>(key: K, value: Choices[K][number]) {
    setChoices((c) => {
      const list = c[key] as string[];
      return { ...c, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] };
    });
  }

  function save() {
    update.mutate(choices, {
      onSuccess: () => {
        toast.show({ message: "Tes goûts sont enregistrés", detail: "Tes suggestions en tiennent compte.", variant: "success" });
        goBack();
      },
    });
  }

  return (
    <>
      <Text tone="soft">On ne te propose jamais ce que tu ne manges pas, et tes envies guident tes suggestions.</Text>
      <ChipGroup label="Régimes">
        {DIETS.map((d) => (
          <Chip key={d} label={DIET_LABELS[d]} selected={choices.diets.includes(d)} onPress={() => toggle("diets", d)} />
        ))}
      </ChipGroup>
      <ChipGroup label="Allergies et intolérances">
        {ALLERGENS.map((a) => (
          <Chip key={a} label={ALLERGEN_LABELS[a]} selected={choices.allergies.includes(a)} onPress={() => toggle("allergies", a)} />
        ))}
      </ChipGroup>
      <ChipGroup label="Mes envies">
        {CRAVINGS.map((c) => (
          <Chip
            key={c}
            label={CRAVING_LABELS[c]}
            icon={CRAVING_ICONS[c]}
            tone={c === "veggie" ? "basil" : "ink"}
            selected={choices.cravings.includes(c)}
            onPress={() => toggle("cravings", c)}
          />
        ))}
      </ChipGroup>
      {update.isError ? (
        <Text variant="bodySmall" tone="tomato" accessibilityRole="alert">
          {isOfflineError(update.error) ? "Pas de réseau : réessaie dans un instant." : errorMessage(update.error)}
        </Text>
      ) : null}
      <Button label="Enregistrer" onPress={save} loading={update.isPending} />
    </>
  );
}
