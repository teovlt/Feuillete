import { type Allergen, type Craving, type Diet } from "@feuillete/shared";
import { createContext, type ReactNode, useContext, useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { type IconName } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { StepProgress } from "@/components/Tabs";
import { Text } from "@/components/Text";
import { useMe } from "@/lib/me";

export type OnboardingChoices = { diets: Diet[]; allergies: Allergen[]; cravings: Craving[] };

type Ctx = {
  choices: OnboardingChoices;
  toggle: <K extends keyof OnboardingChoices>(key: K, value: OnboardingChoices[K][number]) => void;
};

const OnboardingContext = createContext<Ctx | null>(null);

/** Garde les choix des trois écrans jusqu'à l'envoi final (POST /v1/me/onboarding). */
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { data: me } = useMe();
  const [choices, setChoices] = useState<OnboardingChoices>(() => ({
    diets: me?.preferences.diets ?? [],
    allergies: me?.preferences.allergies ?? [],
    cravings: me?.preferences.cravings ?? [],
  }));
  const toggle: Ctx["toggle"] = (key, value) =>
    setChoices((c) => {
      const list = c[key] as string[];
      const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
      return { ...c, [key]: next };
    });
  return <OnboardingContext.Provider value={{ choices, toggle }}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): Ctx {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error("useOnboarding hors de OnboardingProvider");
  return ctx;
}

type StepProps = {
  step: number;
  title: string;
  note?: string;
  intro?: string;
  children: ReactNode;
  /** Bouton principal du pied de page. */
  next: { label: string; onPress: () => void; loading?: boolean };
  /** « Passer » : chaque étape est facultative. */
  onSkip?: () => void;
};

export const ONBOARDING_STEPS = 3;

/** Écran d'onboarding : progression et « Passer » en haut, titre, contenu, bouton principal en pied. */
export function OnboardingStep({ step, title, note, intro, children, next, onSkip }: StepProps) {
  return (
    <Screen
      header={
        <View className="min-h-14 flex-row items-center gap-3">
          <View className="flex-1">
            <StepProgress current={step} total={ONBOARDING_STEPS} />
          </View>
          {onSkip ? <Button label="Passer" variant="ghost" size="sm" onPress={onSkip} /> : null}
        </View>
      }
      footer={<Button label={next.label} onPress={next.onPress} loading={next.loading} />}
    >
      <View className="gap-1">
        {note ? <Text variant="note">{note}</Text> : null}
        <Text variant="title">{title}</Text>
      </View>
      {intro ? <Text tone="soft">{intro}</Text> : null}
      {children}
    </Screen>
  );
}

/** Groupe de puces à choix multiple, avec son titre de section. */
export function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-1" accessibilityRole="list" accessibilityLabel={label}>
      <Text variant="label">{label}</Text>
      <View className="flex-row flex-wrap gap-x-2">{children}</View>
    </View>
  );
}

/** Icône de chaque envie (onboarding et réglages). */
export const CRAVING_ICONS: Record<Craving, IconName> = {
  quick: "clock",
  cheap: "basket",
  veggie: "leaf",
  comfort: "flame",
  light: "heart",
  batch: "calendar",
  festive: "users",
};
