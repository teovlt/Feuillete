import { type RecipeDetail } from "@feuillete/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { formatTimer, spokenTimer } from "@/lib/format";
import { useTheme } from "@/theme";

import { Button, StampShadow } from "./Button";
import { Icon } from "./Icon";
import { Text } from "./Text";

export type RecipeStep = RecipeDetail["steps"][number];

export type CountdownStatus = "idle" | "running" | "paused" | "done";

/**
 * Compte à rebours d'un minuteur d'étape. Il se cale sur l'horloge (heure de fin) plutôt que de compter les
 * secondes : pas de dérive si l'app ralentit. La notification persistante viendra avec le mode cuisine.
 */
export function useCountdown(seconds: number, onDone?: () => void) {
  const [remaining, setRemaining] = useState(seconds);
  const [status, setStatus] = useState<CountdownStatus>("idle");
  const endAt = useRef(0);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (status !== "running") return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        // On arrête tout de suite : « c'est prêt » ne doit sonner qu'une fois.
        clearInterval(id);
        setStatus("done");
        doneRef.current?.();
      }
    }, 250);
    return () => clearInterval(id);
  }, [status]);

  const start = useCallback(() => {
    const from = status === "done" ? seconds : remaining;
    endAt.current = Date.now() + from * 1000;
    setRemaining(from);
    setStatus("running");
  }, [remaining, seconds, status]);

  const pause = useCallback(() => setStatus("paused"), []);

  const reset = useCallback(() => {
    setStatus("idle");
    setRemaining(seconds);
  }, [seconds]);

  const addMinute = useCallback(() => {
    endAt.current += 60_000;
    setRemaining((r) => r + 60);
    setStatus((s) => (s === "done" ? "paused" : s));
  }, []);

  return { remaining, status, start, pause, reset, addMinute };
}

type TimerProps = {
  seconds: number;
  /** Grand format du mode cuisine, ou pastille compacte dans la liste des étapes. */
  size?: "large" | "compact";
  onDone?: () => void;
};

/** Minuteur d'étape : Lancer, Pause / Reprendre, +1 min, Remettre à zéro. */
export function StepTimer({ seconds, size = "large", onDone }: TimerProps) {
  const { colors } = useTheme();
  const { remaining, status, start, pause, reset, addMinute } = useCountdown(seconds, onDone);
  const running = status === "running";
  const mainLabel = running ? "Pause" : status === "paused" ? "Reprendre" : status === "done" ? "Relancer" : "Lancer";
  const timeText = status === "done" ? "C'est prêt !" : formatTimer(remaining);
  const spoken = status === "done" ? "Minuteur terminé, c'est prêt" : `Minuteur, ${spokenTimer(remaining)}`;

  if (size === "compact") {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${spoken}. ${mainLabel}`}
        onPress={running ? pause : start}
        className={`min-h-12 flex-row items-center gap-1.5 self-start rounded-full border-[1.5px] px-3 ${
          status === "done" ? "border-basil bg-basil" : running ? "border-tomato bg-card" : "border-ink bg-card"
        }`}
      >
        <Icon
          name={running ? "pause" : "clock"}
          size={16}
          color={status === "done" ? colors.onBasil : running ? colors.tomato : colors.ink}
        />
        <Text variant="bodySmall" tone={status === "done" ? "onBasil" : running ? "tomato" : "ink"} className="font-semibold tabular-nums">
          {timeText}
        </Text>
      </Pressable>
    );
  }

  return (
    <View className="relative">
      <StampShadow rounded="rounded-card" />
      <View className="gap-3 rounded-card border-[1.5px] border-ink bg-card px-3.5 py-3">
        <View className="flex-row items-center justify-between gap-3">
          <View
            accessible
            accessibilityLabel={spoken}
            accessibilityLiveRegion={status === "done" ? "assertive" : "none"}
            className="flex-1"
          >
            <Text variant="bodySmall">Minuteur</Text>
            <Text variant="display" tone={status === "done" ? "basil" : "ink"} className="tabular-nums" accessibilityRole="text">
              {timeText}
            </Text>
          </View>
          <Button label={mainLabel} icon={running ? "pause" : "play"} size="sm" onPress={running ? pause : start} />
        </View>
        {status !== "idle" ? (
          <View className="flex-row gap-2">
            <Button label="+1 min" variant="secondary" size="sm" onPress={addMinute} className="flex-1" />
            <Button label="Remettre à zéro" variant="ghost" size="sm" icon="reset" onPress={reset} className="flex-1" />
          </View>
        ) : null}
      </View>
    </View>
  );
}

type StepRowProps = {
  step: RecipeStep;
  /** Numéro de l'étape, à partir de 1. */
  index: number;
  total: number;
  /** Liste de la fiche recette, ou grand texte du mode cuisine. */
  variant?: "list" | "cooking";
  /**
   * Fiche recette : la durée seule (« 12 min »), sans bouton. Les minuteurs qui sonnent, avec la notification
   * de fin, sont ceux du mode cuisine.
   */
  staticTimer?: boolean;
  onTimerDone?: () => void;
};

/** Durée d'un minuteur d'étape, affichée sans bouton (liste des étapes de la fiche). */
export function TimerBadge({ seconds }: { seconds: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`Minuteur de ${spokenTimer(seconds)}`}
      className="min-h-8 flex-row items-center gap-1.5 self-start rounded-full border-[1.5px] border-ink bg-card px-3"
    >
      <Icon name="clock" size={14} color={colors.ink} />
      <Text variant="bodySmall" className="font-semibold tabular-nums">
        {formatTimer(seconds)}
      </Text>
    </View>
  );
}

/** Étape de recette, avec son minuteur s'il y en a un. */
export function StepRow({ step, index, total, variant = "list", staticTimer, onTimerDone }: StepRowProps) {
  if (variant === "cooking") {
    return (
      <View className="gap-5">
        <Text variant="label" tone="soft">
          Étape {index} sur {total}
        </Text>
        <Text variant="cookingStep">{step.text}</Text>
        {step.timerSeconds ? <StepTimer seconds={step.timerSeconds} onDone={onTimerDone} /> : null}
      </View>
    );
  }
  return (
    <View className="flex-row gap-3 border-b-[1.5px] border-dashed border-grid py-3">
      <View
        accessible
        accessibilityLabel={`Étape ${index} sur ${total}`}
        className="h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-ink bg-card"
      >
        <Text variant="subtitle" className="font-display text-[15px]" maxFontSizeMultiplier={1.3}>
          {index}
        </Text>
      </View>
      <View className="flex-1 gap-2">
        <Text>{step.text}</Text>
        {step.timerSeconds ? (
          staticTimer ? (
            <TimerBadge seconds={step.timerSeconds} />
          ) : (
            <StepTimer seconds={step.timerSeconds} size="compact" onDone={onTimerDone} />
          )
        ) : null}
      </View>
    </View>
  );
}
