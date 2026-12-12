import { CRAVING_LABELS, CRAVINGS, type Craving } from "@feuillete/shared";
import { router } from "expo-router";

import { Chip } from "@/components/Chip";
import { type IconName } from "@/components/Icon";
import { ChipGroup, OnboardingStep, useOnboarding } from "@/features/access/onboarding";

const CRAVING_ICONS: Record<Craving, IconName> = {
  quick: "clock",
  cheap: "basket",
  veggie: "leaf",
  comfort: "flame",
  light: "heart",
  batch: "calendar",
  festive: "users",
};

/** Onboarding 2/3 : les envies, qui personnalisent « Pour toi » dès le premier écran. */
export default function Cravings() {
  const { choices, toggle } = useOnboarding();
  const next = () => router.push("/friends");
  return (
    <OnboardingStep
      step={2}
      note="et en ce moment ?"
      title="Tu as envie de quoi ?"
      intro="Choisis autant d'envies que tu veux : on s'en sert pour tes suggestions."
      next={{ label: "Continuer", onPress: next }}
      onSkip={next}
    >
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
    </OnboardingStep>
  );
}
