import { formatAmount } from "@feuillete/shared";
import { Pressable, ScrollView, View } from "react-native";

import { Button, StampShadow } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Text } from "@/components/Text";
import { formatTimer, spokenTimer } from "@/lib/format";
import { useTheme } from "@/theme";

import { type Ingredient } from "./ingredients";
import { type CookingTimer, type CookingTimers } from "./timers";

/**
 * Minuteur de l'étape affichée, en grand. Son état vit dans `useCookingTimers` : il continue de tourner quand
 * on passe à une autre étape, et on le retrouve en revenant.
 */
export function TimerCard({
  stepId,
  seconds,
  label,
  timer,
  controls,
}: {
  stepId: string;
  seconds: number;
  label: string;
  timer: CookingTimer | undefined;
  controls: Pick<CookingTimers, "start" | "pause" | "resume" | "addMinute" | "reset">;
}) {
  const status = timer?.status ?? "idle";
  const remaining = timer?.remaining ?? seconds;
  const running = status === "running";
  const done = status === "done";
  const mainLabel = running ? "Pause" : status === "paused" ? "Reprendre" : done ? "Relancer" : "Lancer";
  const timeText = done ? "C'est prêt !" : formatTimer(remaining);
  const spoken = done ? "Minuteur terminé, c'est prêt" : `Minuteur, ${spokenTimer(remaining)}${status === "paused" ? ", en pause" : ""}`;

  const onMain = () => {
    if (running) controls.pause(stepId);
    else if (status === "paused") controls.resume(stepId);
    else controls.start(stepId, seconds, label);
  };

  return (
    <View className="relative">
      <StampShadow rounded="rounded-card" />
      <View className={`gap-3 rounded-card border-[1.5px] bg-card px-3.5 py-3 ${done ? "border-basil" : "border-ink"}`}>
        <View className="flex-row items-center justify-between gap-3">
          <View accessible accessibilityLabel={spoken} accessibilityLiveRegion={done ? "assertive" : "none"} className="flex-1">
            <Text variant="bodySmall">Minuteur</Text>
            <Text variant="display" tone={done ? "basil" : running ? "tomato" : "ink"} className="tabular-nums">
              {timeText}
            </Text>
          </View>
          <Button
            label={mainLabel}
            accessibilityLabel={running ? "Mettre le minuteur en pause" : `${mainLabel} le minuteur`}
            icon={running ? "pause" : "play"}
            size="sm"
            onPress={onMain}
          />
        </View>
        {status !== "idle" ? (
          <View className="flex-row gap-2">
            <Button
              label="+1 min"
              accessibilityLabel="Ajouter une minute"
              variant="secondary"
              size="sm"
              onPress={() => controls.addMinute(stepId)}
              className="flex-1"
            />
            <Button
              label="Remettre à zéro"
              variant="ghost"
              size="sm"
              icon="reset"
              onPress={() => controls.reset(stepId)}
              className="flex-1"
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Les minuteurs des autres étapes qui tournent (ou ont sonné) : un appui ramène à leur étape. */
export function TimerStrip({ timers, onOpen }: { timers: CookingTimer[]; onOpen: (stepId: string) => void }) {
  const { colors } = useTheme();
  if (!timers.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2" accessibilityLabel="Autres minuteurs">
      {timers.map((t) => {
        const done = t.status === "done";
        const text = done ? "prêt !" : formatTimer(t.remaining);
        return (
          <Pressable
            key={t.stepId}
            accessibilityRole="button"
            accessibilityLabel={`${t.label} : ${done ? "minuteur terminé" : `${spokenTimer(t.remaining)}${t.status === "paused" ? ", en pause" : ""}`}. Aller à l'étape`}
            onPress={() => onOpen(t.stepId)}
            className={`min-h-12 flex-row items-center gap-1.5 rounded-full border-[1.5px] px-3 ${
              done ? "border-basil bg-basil" : t.status === "running" ? "border-tomato bg-card" : "border-ink bg-card"
            }`}
          >
            <Icon
              name={t.status === "paused" ? "pause" : "clock"}
              size={16}
              color={done ? colors.onBasil : t.status === "running" ? colors.tomato : colors.ink}
            />
            <Text variant="bodySmall" tone={done ? "onBasil" : "ink"} className="font-semibold tabular-nums">
              {t.label} · {text}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Ingrédients rappelés à l'étape, quantités aux portions choisies sur la fiche. */
export function StepIngredients({ ingredients }: { ingredients: Ingredient[] }) {
  if (!ingredients.length) return null;
  return (
    <View className="gap-1.5" accessibilityLabel="Ingrédients de l'étape">
      <Text variant="label" tone="soft">
        Pour cette étape
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {ingredients.map((i) => {
          const amount = formatAmount(i);
          return (
            <View key={i.id} className="min-h-8 justify-center rounded-full border-[1.5px] border-ink bg-card px-3">
              <Text variant="body">{amount ? `${amount} ${i.name}` : i.name}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
