import { ALLERGEN_LABELS, ALLERGENS, DIET_LABELS, DIETS } from "@feuillete/shared";
import { router } from "expo-router";

import { Chip } from "@/components/Chip";
import { ChipGroup, OnboardingStep, useOnboarding } from "@/features/access/onboarding";

/** Onboarding 1/3 : régimes et allergies, pour ne jamais proposer ce qu'on ne mange pas. */
export default function Tastes() {
  const { choices, toggle } = useOnboarding();
  const next = () => router.push("/cravings");
  return (
    <OnboardingStep
      step={1}
      note="pour commencer"
      title="Tu manges de tout ?"
      intro="Facultatif : coche ce qui compte pour toi. Ça sert seulement à filtrer les recettes, personne d'autre ne le voit, et tu pourras changer ça dans les réglages."
      next={{ label: "Continuer", onPress: next }}
      onSkip={next}
    >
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
    </OnboardingStep>
  );
}
