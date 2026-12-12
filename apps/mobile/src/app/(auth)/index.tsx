import { APP_NAME } from "@feuillete/shared";
import { router } from "expo-router";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { Mark } from "@/components/Mark";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { DevCatalogueLink } from "@/dev/DevCatalogueLink";

/** Bienvenue : seul écran avec le logo empilé (règle d'usage de la DA). */
export default function Welcome() {
  return (
    <Screen>
      <View className="flex-1 items-center justify-center gap-3">
        <Mark size={104} />
        <Text variant="display">{APP_NAME}</Text>
        <View className="mt-6 items-center gap-2">
          <Text variant="title" className="text-center text-[22px] leading-[28px]" accessibilityRole="text">
            Les recettes qu&apos;on se passe, enfin au même endroit.
          </Text>
          <Text variant="note">celles de mamie, des potes… et les tiennes</Text>
        </View>
      </View>
      <View className="gap-3">
        <Button label="Créer mon carnet" onPress={() => router.push("/sign-up")} />
        <Button label="J'ai déjà un compte" variant="secondary" onPress={() => router.push("/sign-in")} />
        <Text variant="bodySmall" tone="soft" className="pt-1 text-center">
          Gratuit, sans pub.
        </Text>
        <DevCatalogueLink />
      </View>
    </Screen>
  );
}
