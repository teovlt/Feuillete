import { DEFAULT_PANTRY_STAPLES, type Me } from "@feuillete/shared";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { TextField } from "@/components/Field";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { ListSkeleton } from "@/features/discover/parts";
import { useUpdatePreferences } from "@/features/profile/queries";
import { goBack } from "@/features/recipe/parts";
import { errorMessage, isOfflineError, serverFieldError } from "@/lib/api";
import { useMe } from "@/lib/me";

const MAX_STAPLES = 30;

/**
 * Ingrédients de base (docs/SPEC.md §8 « Frigo », écran 34) : ce qu'on a toujours (sel, poivre, huile…).
 * « Dans mon frigo » les ignore, comme l'ajout aux courses. La liste est réglable.
 */
export default function Pantry() {
  const me = useMe();
  return (
    <Screen section="carnet" header={<TopBar title="Ingrédients de base" onLeft={goBack} />}>
      {me.data ? <PantryForm me={me.data} /> : <ListSkeleton count={2} variant="list" />}
    </Screen>
  );
}

function PantryForm({ me }: { me: Me }) {
  const toast = useToast();
  const update = useUpdatePreferences();
  const [staples, setStaples] = useState<string[]>(me.preferences.pantryStaples);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | undefined>();

  function add() {
    const name = draft.trim().toLowerCase();
    if (!name) return;
    if (name.length > 40) return setError("40 caractères maximum.");
    if (staples.includes(name)) return setError("Déjà dans la liste.");
    if (staples.length >= MAX_STAPLES) return setError(`${MAX_STAPLES} ingrédients maximum.`);
    setError(undefined);
    setStaples((s) => [...s, name]);
    setDraft("");
  }

  function save() {
    update.mutate(
      { pantryStaples: staples },
      {
        onSuccess: () => {
          toast.show({ message: "Ingrédients de base enregistrés", variant: "success" });
          goBack();
        },
        onError: (e) =>
          setError(
            serverFieldError(e, "pantryStaples") ?? (isOfflineError(e) ? "Pas de réseau : réessaie dans un instant." : errorMessage(e)),
          ),
      },
    );
  }

  const missingDefaults = DEFAULT_PANTRY_STAPLES.filter((s) => !staples.includes(s));

  return (
    <>
      <Text tone="soft">Tu les as toujours dans tes placards : « Dans mon frigo » ne te les demande pas.</Text>
      <View className="gap-1" accessibilityRole="list" accessibilityLabel="Mes ingrédients de base">
        <Text variant="label">Ma liste</Text>
        {staples.length ? (
          <View className="flex-row flex-wrap gap-x-2">
            {staples.map((s) => (
              <Chip key={s} label={s} selected onRemove={() => setStaples((list) => list.filter((x) => x !== s))} />
            ))}
          </View>
        ) : (
          <Text variant="bodySmall" tone="soft">
            Aucun : tous les ingrédients compteront.
          </Text>
        )}
      </View>
      <TextField
        label="Ajouter un ingrédient"
        placeholder="huile d'olive"
        value={draft}
        onChangeText={(t) => {
          setDraft(t);
          if (error) setError(undefined);
        }}
        error={error}
        maxLength={40}
        autoCapitalize="none"
        returnKeyType="done"
        onSubmitEditing={add}
        blurOnSubmit={false}
      />
      <Button label="Ajouter" variant="secondary" size="sm" icon="plus" onPress={add} />
      {missingDefaults.length ? (
        <View className="gap-1">
          <Text variant="label">Suggestions</Text>
          <View className="flex-row flex-wrap gap-x-2">
            {missingDefaults.map((s) => (
              <Chip key={s} label={s} icon="plus" onPress={() => setStaples((list) => [...list, s])} />
            ))}
          </View>
        </View>
      ) : null}
      <Button label="Enregistrer" onPress={save} loading={update.isPending} />
    </>
  );
}
