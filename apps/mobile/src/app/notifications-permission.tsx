import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, View } from "react-native";

import { Button } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { markNotificationsExplained, requestNotifications } from "@/lib/notifications";
import { useTheme } from "@/theme";

type Reason = "timer" | "stamp" | "settings";

const INTRO: Record<Reason, { note: string; title: string }> = {
  timer: { note: "ton minuteur est lancé", title: "On te prévient quand c'est prêt ?" },
  stamp: { note: "quelqu'un a fait ta recette", title: "Tu veux le savoir tout de suite ?" },
  settings: { note: "c'est toi qui choisis", title: "Activer les notifications ?" },
};

const REASONS: { icon: IconName; text: string }[] = [
  { icon: "clock", text: "La fin de tes minuteurs, même téléphone verrouillé." },
  { icon: "check", text: "Quand un proche tamponne une de tes recettes." },
  { icon: "users", text: "Les nouveaux abonnés et les commentaires." },
];

/**
 * Explication avant la demande de permission (docs/SPEC.md P1, principe « rien n'est demandé sans
 * explication ») : présentée une seule fois, au premier minuteur ou au premier tampon reçu, et à la demande
 * depuis les réglages.
 */
export default function NotificationsPermission() {
  const { reason = "timer" } = useLocalSearchParams<{ reason?: Reason }>();
  const intro = INTRO[reason] ?? INTRO.timer;
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);
  const [denied, setDenied] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  async function allow() {
    setLoading(true);
    const state = await requestNotifications();
    setLoading(false);
    if (state === "denied") setDenied(true);
    else close();
  }

  async function later() {
    await markNotificationsExplained();
    close();
  }

  return (
    <Screen
      footer={
        denied ? (
          <View className="gap-2">
            <Button label="Ouvrir les réglages du téléphone" onPress={() => void Linking.openSettings()} />
            <Button label="Fermer" variant="ghost" onPress={close} />
          </View>
        ) : (
          <View className="gap-2">
            <Button label="Activer les notifications" icon="bell" onPress={allow} loading={loading} />
            <Button label="Plus tard" variant="ghost" onPress={later} />
          </View>
        )
      }
    >
      <View className="items-center pt-8">
        <View className="h-20 w-20 items-center justify-center rounded-full border-[1.5px] border-ink bg-card">
          <Icon name="bell" size={36} color={colors.tomato} />
        </View>
      </View>
      <View className="gap-1">
        <Text variant="note">{intro.note}</Text>
        <Text variant="title">{denied ? "Les notifications sont coupées" : intro.title}</Text>
      </View>
      {denied ? (
        <Text>Ton téléphone les bloque pour Feuilleté. Tu peux les réactiver dans ses réglages, rubrique Notifications.</Text>
      ) : (
        <>
          <View className="gap-3">
            {REASONS.map((r) => (
              <View key={r.icon} className="flex-row items-start gap-3">
                <Icon name={r.icon} size={22} color={colors.ink} />
                <Text className="flex-1">{r.text}</Text>
              </View>
            ))}
          </View>
          <Text variant="bodySmall" tone="soft">
            Pas de pub, et tu règles chaque type de notification dans tes réglages.
          </Text>
        </>
      )}
    </Screen>
  );
}
