import { type NotificationType } from "@feuillete/shared";
import { type ReactNode } from "react";
import { View } from "react-native";

import { Card } from "@/components/Card";
import { Text } from "@/components/Text";
import { type ThemeChoice } from "@/theme";

/** Un groupe de réglages : son titre, puis ses lignes sur une carte à plat. */
export function SettingsSection({ title, children, footnote }: { title: string; children: ReactNode; footnote?: string }) {
  return (
    <View className="gap-2">
      <Text variant="label" accessibilityRole="header">
        {title}
      </Text>
      <Card flat className="px-4 py-1">
        {children}
      </Card>
      {footnote ? (
        <Text variant="caption" tone="soft">
          {footnote}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Réglages des notifications, regroupés comme le tableau de docs/SPEC.md §8 : un interrupteur peut couvrir
 * plusieurs types de l'API (nouvel abonné et demande ; commentaire et réponse).
 */
export const NOTIFICATION_SETTINGS: { label: string; types: NotificationType[]; hint?: string }[] = [
  { label: "Un ami a tamponné ma recette", types: ["stamp"] },
  { label: "Nouvel abonné ou demande", types: ["follow", "follow_request"] },
  { label: "Commentaire ou réponse", types: ["comment", "reply"] },
  { label: "Minuteurs", types: ["timer"], hint: "nécessaire au mode cuisine" },
  { label: "Suggestion du soir", types: ["evening_suggestion"], hint: "une par jour au plus" },
];

export const THEME_LABELS: Record<ThemeChoice, string> = {
  system: "Comme le téléphone",
  light: "Jour",
  dark: "Carnet de nuit",
};
