import {
  type Budget,
  DIET_LABELS,
  DIETS,
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  DISH_TYPE_LABELS,
  DISH_TYPES,
  LIMITS,
  type Visibility,
} from "@feuillete/shared";
import { Pressable, View } from "react-native";

import { Chip } from "@/components/Chip";
import { Stepper, TextField } from "@/components/Field";
import { Icon } from "@/components/Icon";
import { Radio } from "@/components/Selection";
import { Text } from "@/components/Text";
import { BUDGET_LABELS, formatBudget, formatDuration } from "@/lib/format";
import { useTheme } from "@/theme";

import { type FieldErrors, type RecipeForm } from "./form";
import { DashedZone, FieldError, PhotoTile, SectionLabel, usePhotoPicker } from "./parts";
import { type RecipeEditorApi } from "./useRecipeEditor";

const VISIBILITY: { key: Visibility; label: string; hint: string }[] = [
  { key: "public", label: "Publique", hint: "visible par tout le monde, dans la recherche et le fil" },
  { key: "followers", label: "Mes abonnés", hint: "seulement les personnes que tu as acceptées" },
  { key: "private", label: "Privée", hint: "seulement dans ton carnet" },
];

/** Garde les chiffres d'une saisie de minutes (le clavier numérique peut laisser passer un point ou une virgule). */
const digits = (text: string) => text.replace(/\D/g, "").slice(0, 4);

/**
 * Écran 25 · Infos : photos (3 au plus), titre, temps, portions, difficulté, budget, type de plat, régimes,
 * visibilité. Chaque erreur s'affiche sous son champ.
 */
export function InfoStep({ form, errors, editor }: { form: RecipeForm; errors: FieldErrors; editor: RecipeEditorApi }) {
  const { colors } = useTheme();
  const set = <K extends keyof RecipeForm>(key: K, value: RecipeForm[K]) => editor.edit((f) => ({ ...f, [key]: value }));
  const picker = usePhotoPicker((photo) => editor.addPhoto(photo));
  const total = (parseInt(form.prepMinutes, 10) || 0) + (parseInt(form.cookMinutes, 10) || 0);
  const canAddPhoto = form.photos.length < LIMITS.recipePhotos;

  return (
    <View className="gap-5">
      <View className="gap-2">
        {form.photos.length === 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Ajouter une photo de la recette" onPress={picker.open}>
            <DashedZone error={Boolean(errors.photos)}>
              <Icon name="camera" size={30} color={colors.ink} />
              <Text variant="subtitle">Ajouter une photo</Text>
              <Text variant="note">même ratée, c&apos;est la vraie !</Text>
            </DashedZone>
          </Pressable>
        ) : (
          <View className="gap-1.5">
            <SectionLabel hint={`${form.photos.length} sur ${LIMITS.recipePhotos}. La première sert de couverture.`}>Photos</SectionLabel>
            <View className="flex-row flex-wrap gap-4 pt-2">
              {form.photos.map((p, i) => (
                <PhotoTile
                  key={p.id}
                  photo={p}
                  label={i === 0 ? "Photo de couverture" : `Photo ${i + 1}`}
                  onRetry={() => editor.retryPhoto(p.id)}
                  onRemove={() => editor.removePhoto(p.id)}
                />
              ))}
              {canAddPhoto ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ajouter une autre photo"
                  onPress={picker.open}
                  className="h-24 w-24 items-center justify-center rounded-[4px] border-2 border-dashed border-ink active:bg-mie"
                >
                  <Icon name="plus" size={26} color={colors.ink} />
                </Pressable>
              ) : null}
            </View>
          </View>
        )}
        <FieldError message={errors.photos} />
      </View>

      <TextField
        label="Titre"
        value={form.title}
        onChangeText={(t) => set("title", t)}
        placeholder="Tarte aux pommes du dimanche"
        maxLength={LIMITS.titleMax}
        autoCapitalize="sentences"
        returnKeyType="next"
        error={errors.title}
      />

      <View className="gap-1.5">
        <View className="flex-row gap-3">
          <TextField
            className="flex-1"
            label="Préparation"
            accessibilityLabel="Temps de préparation, en minutes"
            value={form.prepMinutes}
            onChangeText={(t) => set("prepMinutes", digits(t))}
            keyboardType="number-pad"
            placeholder="20"
            right={<Text tone="soft">min</Text>}
            error={errors.prepMinutes}
          />
          <TextField
            className="flex-1"
            label="Cuisson"
            accessibilityLabel="Temps de cuisson, en minutes"
            value={form.cookMinutes}
            onChangeText={(t) => set("cookMinutes", digits(t))}
            keyboardType="number-pad"
            placeholder="35"
            right={<Text tone="soft">min</Text>}
            error={errors.cookMinutes}
          />
        </View>
        {total > 0 ? (
          <Text variant="bodySmall" tone="soft">
            Total : {formatDuration(total)}
          </Text>
        ) : null}
      </View>

      <View className="gap-1.5">
        <SectionLabel>Portions</SectionLabel>
        <Stepper
          label="Nombre de portions"
          value={form.servings}
          onChange={(v) => set("servings", v)}
          min={1}
          max={LIMITS.servingsMax}
          format={(v) => `${v} pers.`}
        />
        <FieldError message={errors.servings} />
      </View>

      <View className="gap-1">
        <SectionLabel>Difficulté</SectionLabel>
        <View accessibilityRole="radiogroup" accessibilityLabel="Difficulté" className="flex-row flex-wrap gap-x-2">
          {DIFFICULTIES.map((d) => (
            <Chip key={d} label={DIFFICULTY_LABELS[d]} selected={form.difficulty === d} onPress={() => set("difficulty", d)} />
          ))}
        </View>
      </View>

      <View className="gap-1">
        <SectionLabel>Budget</SectionLabel>
        <View accessibilityRole="radiogroup" accessibilityLabel="Budget" className="flex-row flex-wrap gap-x-2">
          {([1, 2, 3] as Budget[]).map((b) => (
            <Chip
              key={b}
              label={`${formatBudget(b)} · ${BUDGET_LABELS[b]}`}
              selected={form.budget === b}
              onPress={() => set("budget", b)}
            />
          ))}
        </View>
      </View>

      <View className="gap-1">
        <SectionLabel>Type de plat</SectionLabel>
        <View accessibilityRole="radiogroup" accessibilityLabel="Type de plat" className="flex-row flex-wrap gap-x-2">
          {DISH_TYPES.map((t) => (
            <Chip key={t} label={DISH_TYPE_LABELS[t]} selected={form.dishType === t} onPress={() => set("dishType", t)} />
          ))}
        </View>
      </View>

      <View className="gap-1">
        <SectionLabel hint="Facultatif : aide à trouver ta recette avec les filtres.">Régimes</SectionLabel>
        <View className="flex-row flex-wrap gap-x-2">
          {DIETS.map((d) => {
            const on = form.diets.includes(d);
            return (
              <Chip
                key={d}
                label={DIET_LABELS[d]}
                tone="basil"
                selected={on}
                onPress={() => set("diets", on ? form.diets.filter((x) => x !== d) : [...form.diets, d])}
              />
            );
          })}
        </View>
      </View>

      <View className="gap-0.5">
        <SectionLabel>Qui peut la voir ?</SectionLabel>
        <View accessibilityRole="radiogroup" accessibilityLabel="Visibilité">
          {VISIBILITY.map((v) => (
            <View key={v.key}>
              <Radio label={v.label} selected={form.visibility === v.key} onSelect={() => set("visibility", v.key)} />
              <Text variant="caption" tone="soft" className="-mt-2 mb-1 pl-[34px]">
                {v.hint}
              </Text>
            </View>
          ))}
        </View>
      </View>
      {picker.sheet}
    </View>
  );
}
