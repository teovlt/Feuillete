import { DIET_LABELS, type Diet, DIFFICULTY_LABELS, DISH_TYPE_LABELS } from "@feuillete/shared";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { Tag } from "@/components/Chip";
import { RecipePhoto } from "@/components/Photo";
import { IngredientRow } from "@/components/Rows";
import { StepRow } from "@/components/StepRow";
import { Text } from "@/components/Text";
import { formatBudget, formatDuration } from "@/lib/format";

import { analyseLine, type FieldErrors, type RecipeForm, stepTimer } from "./form";
import { FieldError } from "./parts";

const VISIBILITY_TEXT = {
  public: "Publique : visible par tout le monde.",
  followers: "Pour tes abonnés seulement.",
  private: "Privée : seulement dans ton carnet.",
} as const;

/**
 * Écran 28 · Aperçu avant publication : la recette telle qu'elle apparaîtra (couverture, infos, ingrédients par
 * groupe, étapes avec leurs minuteurs, astuce), puis la suppression en bas de page.
 */
export function PreviewStep({ form, errors, onDelete }: { form: RecipeForm; errors: FieldErrors; onDelete: () => void }) {
  const cover = form.photos.find((p) => p.status === "done") ?? form.photos[0];
  const total = (parseInt(form.prepMinutes, 10) || 0) + (parseInt(form.cookMinutes, 10) || 0);
  const steps = form.steps.filter((s) => s.text.trim());
  const errorCount = Object.keys(errors).length;

  return (
    <View className="gap-5">
      {errorCount ? (
        <FieldError
          message={
            errors.form ??
            (errorCount > 1
              ? `${errorCount} points à corriger avant de publier : touche les étapes marquées.`
              : "Un point à corriger avant de publier : touche l'étape marquée.")
          }
        />
      ) : (
        <Text variant="note">dernier coup d&apos;œil avant le tampon</Text>
      )}

      <View className="overflow-hidden rounded-card border-[1.5px] border-ink bg-card">
        <RecipePhoto uri={cover?.uri ?? cover?.url} height={180} label={cover ? "Photo de couverture" : undefined} />
        <View className="gap-2 p-3.5">
          <Text variant="cardTitle">{form.title.trim() || "Sans titre"}</Text>
          <View className="flex-row flex-wrap gap-1.5">
            {total ? <Tag label={formatDuration(total)} icon="clock" /> : null}
            <Tag label={`${form.servings} pers.`} />
            <Tag label={DIFFICULTY_LABELS[form.difficulty]} />
            <Tag label={formatBudget(form.budget)} />
            <Tag label={DISH_TYPE_LABELS[form.dishType]} />
            {form.diets.map((d: Diet) => (
              <Tag key={d} label={DIET_LABELS[d]} variant="seasonal" />
            ))}
          </View>
          <Text variant="bodySmall" tone="soft">
            {VISIBILITY_TEXT[form.visibility]}
          </Text>
        </View>
      </View>

      <View className="gap-1">
        <Text variant="cardTitle" accessibilityRole="header">
          Ingrédients
        </Text>
        {form.ingredients.map((entry) => {
          if (entry.kind === "group") {
            const group = entry.label.trim();
            return group ? (
              <Text key={entry.id} variant="label" tone="tomato" className="pt-2">
                {group}
              </Text>
            ) : null;
          }
          if (!entry.text.trim()) return null;
          const { parsed, problem } = analyseLine(entry.text);
          if (problem) return null;
          return <IngredientRow key={entry.id} ingredient={parsed} />;
        })}
      </View>

      <View>
        <Text variant="cardTitle" accessibilityRole="header">
          Étapes
        </Text>
        {steps.map((s, i) => (
          <StepRow
            key={s.id}
            index={i + 1}
            total={steps.length}
            step={{ id: s.id, text: s.text.trim(), timerSeconds: stepTimer(s), photoKey: null, photo: null }}
          />
        ))}
      </View>

      {form.tip.trim() ? <Text variant="note">{form.tip.trim()}</Text> : null}

      <Button
        label={form.status === "new" ? "Jeter ce brouillon" : form.status === "draft" ? "Supprimer le brouillon" : "Supprimer la recette"}
        variant="danger"
        icon="trash"
        onPress={onDelete}
      />
    </View>
  );
}
