import { LIMITS } from "@feuillete/shared";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Button } from "@/components/Button";
import { Stepper, TextArea } from "@/components/Field";
import { Icon } from "@/components/Icon";
import { Text } from "@/components/Text";
import { formatTimer, spokenTimer } from "@/lib/format";
import { useTheme } from "@/theme";

import { emptyStep, type FieldErrors, move, type RecipeForm, type StepEntry, stepTimer } from "./form";
import { FieldError, PhotoTile, SectionLabel, SmallIconButton, usePhotoPicker } from "./parts";
import { type RecipeEditorApi } from "./useRecipeEditor";

/**
 * Minuteur d'une étape, sous la forme de la pastille de la DA (horloge + durée). Détecté dans le texte
 * (« cuire 10 min ») tant qu'on ne le change pas ; on peut l'ajuster à la minute ou le retirer.
 */
function TimerEditor({ step, onChange }: { step: StepEntry; onChange: (patch: Partial<StepEntry>) => void }) {
  const { colors } = useTheme();
  const [adjusting, setAdjusting] = useState(false);
  const seconds = stepTimer(step);

  if (!seconds) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ajouter un minuteur à cette étape"
        onPress={() => {
          onChange({ timer: "manual", timerSeconds: 5 * 60 });
          setAdjusting(true);
        }}
        className="min-h-12 flex-row items-center gap-1.5 self-start"
      >
        <Icon name="clock" size={16} color={colors.inkSoft} />
        <Text variant="bodySmall" tone="soft" className="underline">
          Ajouter un minuteur
        </Text>
      </Pressable>
    );
  }

  const minutes = Math.max(1, Math.round(seconds / 60));
  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap items-center gap-2">
        <View
          accessible
          accessibilityLabel={`Minuteur de ${spokenTimer(seconds)}${step.timer === "auto" ? ", détecté dans le texte" : ""}`}
          className="min-h-9 flex-row items-center gap-1.5 self-start rounded-full border-[1.5px] border-ink bg-card px-3"
        >
          <Icon name="clock" size={16} color={colors.ink} />
          <Text variant="bodySmall" className="font-semibold tabular-nums">
            {formatTimer(seconds)}
          </Text>
        </View>
        {step.timer === "auto" ? (
          <Text variant="caption" tone="basil" className="font-semibold">
            détecté dans le texte
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ajuster le minuteur"
          onPress={() => setAdjusting((a) => !a)}
          className="min-h-12 justify-center px-1"
        >
          <Text variant="bodySmall" className="font-semibold underline">
            {adjusting ? "OK" : "Ajuster"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retirer le minuteur"
          onPress={() => {
            setAdjusting(false);
            onChange({ timer: "off", timerSeconds: null });
          }}
          className="min-h-12 justify-center px-1"
        >
          <Text variant="bodySmall" tone="tomato" className="font-semibold underline">
            Retirer
          </Text>
        </Pressable>
      </View>
      {adjusting ? (
        <Stepper
          label="Durée du minuteur, en minutes"
          value={minutes}
          min={1}
          max={24 * 60}
          format={(v) => `${v} min`}
          onChange={(v) => onChange({ timer: "manual", timerSeconds: v * 60 })}
        />
      ) : null}
    </View>
  );
}

function StepPhoto({ step, editor, index }: { step: StepEntry; editor: RecipeEditorApi; index: number }) {
  const picker = usePhotoPicker((photo) => editor.addPhoto(photo, step.id));
  const { colors } = useTheme();
  return (
    <>
      {step.photo ? (
        <View className="pt-2">
          <PhotoTile
            photo={step.photo}
            size={80}
            label={`Photo de l'étape ${index}`}
            onRetry={() => editor.retryPhoto(step.photo!.id)}
            onRemove={() => editor.removePhoto(step.photo!.id)}
          />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ajouter une photo à l'étape ${index}`}
          onPress={picker.open}
          className="min-h-12 flex-row items-center gap-1.5 self-start"
        >
          <Icon name="camera" size={16} color={colors.inkSoft} />
          <Text variant="bodySmall" tone="soft" className="underline">
            Ajouter une photo
          </Text>
        </Pressable>
      )}
      {picker.sheet}
    </>
  );
}

/**
 * Écran 27 · Étapes : texte de chaque étape, minuteur détecté (« 10 min »), photo facultative, ordre modifiable
 * (boutons monter / descendre, utilisables au lecteur d'écran), puis l'astuce de l'auteur en note manuscrite.
 */
export function StepsStep({ form, errors, editor }: { form: RecipeForm; errors: FieldErrors; editor: RecipeEditorApi }) {
  const setSteps = (change: (steps: StepEntry[]) => StepEntry[]) => editor.edit((f) => ({ ...f, steps: change(f.steps) }));
  const patch = (id: string, change: Partial<StepEntry>) => setSteps((steps) => steps.map((s) => (s.id === id ? { ...s, ...change } : s)));
  const full = form.steps.length >= LIMITS.stepsMax;

  return (
    <View className="gap-4">
      <Text variant="note">une action par étape, c&apos;est plus facile en cuisine</Text>
      <FieldError message={errors.steps} />
      {form.steps.map((step, i) => {
        const n = i + 1;
        return (
          <View key={step.id} className="gap-2 border-b-[1.5px] border-dashed border-grid pb-3">
            <View className="flex-row items-center gap-2">
              <View className="h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-ink bg-card">
                <Text variant="subtitle" className="font-display text-[15px]" maxFontSizeMultiplier={1.3}>
                  {n}
                </Text>
              </View>
              <Text variant="label" className="flex-1">
                Étape {n}
              </Text>
              <SmallIconButton
                icon="back"
                rotate={90}
                label={`Monter l'étape ${n}`}
                disabled={i === 0}
                onPress={() => setSteps((s) => move(s, i, i - 1))}
              />
              <SmallIconButton
                icon="back"
                rotate={-90}
                label={`Descendre l'étape ${n}`}
                disabled={i === form.steps.length - 1}
                onPress={() => setSteps((s) => move(s, i, i + 1))}
              />
              <SmallIconButton
                icon="trash"
                label={`Retirer l'étape ${n}`}
                onPress={() => setSteps((s) => (s.length > 1 ? s.filter((x) => x.id !== step.id) : [emptyStep()]))}
              />
            </View>
            <TextArea
              accessibilityLabel={`Texte de l'étape ${n}`}
              value={step.text}
              onChangeText={(text) => patch(step.id, { text })}
              placeholder={n === 1 ? "Préchauffe le four à 180 °C. Épluche les pommes…" : "Enfourne 35 min…"}
              maxLength={LIMITS.stepMax}
              hint={step.text.length > LIMITS.stepMax - 200 ? `${step.text.length} / ${LIMITS.stepMax}` : undefined}
              error={errors[`steps.${step.id}`]}
            />
            <TimerEditor step={step} onChange={(change) => patch(step.id, change)} />
            <StepPhoto step={step} editor={editor} index={n} />
          </View>
        );
      })}
      <Button
        label="Ajouter une étape"
        icon="plus"
        variant="secondary"
        size="sm"
        disabled={full}
        onPress={() => setSteps((s) => [...s, emptyStep()])}
      />

      <View className="gap-2 pt-2">
        <SectionLabel hint="Facultatif : elle s'affiche comme une note dans la marge.">Ton astuce</SectionLabel>
        <TextArea
          accessibilityLabel="Ton astuce"
          value={form.tip}
          onChangeText={(tip) => editor.edit((f) => ({ ...f, tip }))}
          placeholder="Mamie en met toujours un peu plus !"
          maxLength={LIMITS.tipMax}
          handwritten
          error={errors.tip}
        />
      </View>
    </View>
  );
}
