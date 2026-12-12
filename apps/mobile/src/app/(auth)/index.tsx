import { APP_NAME } from "@feuillete/shared";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { Mark } from "@/components/Mark";
import { Screen } from "@/components/Screen";
import { Body, Button, Note } from "@/components/ui";
import { DevCatalogueLink } from "@/dev/DevCatalogueLink";

/** Bienvenue : seul écran avec le logo empilé (règle d'usage de la DA). */
export default function Welcome() {
  return (
    <Screen>
      <View className="flex-1 items-center justify-center gap-3">
        <Mark size={104} />
        <Text accessibilityRole="header" className="font-display text-[34px] leading-[38px] text-ink">
          {APP_NAME}
        </Text>
        <View className="mt-6 items-center gap-2">
          <Text className="text-center font-display text-[22px] leading-[28px] text-ink">
            Les recettes qu&apos;on se passe, enfin au même endroit.
          </Text>
          <Note>celles de mamie, des potes… et les tiennes</Note>
        </View>
      </View>
      <View className="gap-3">
        <Button label="Créer mon carnet" onPress={() => router.push("/sign-up")} />
        <Button label="J'ai déjà un compte" variant="secondary" onPress={() => router.push("/sign-in")} />
        <View className="items-center pt-1">
          <Body soft>Gratuit, sans pub.</Body>
        </View>
        <DevCatalogueLink />
      </View>
    </Screen>
  );
}
