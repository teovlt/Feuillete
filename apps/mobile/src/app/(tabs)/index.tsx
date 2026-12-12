import { View } from "react-native";

import { ApiStatus } from "@/components/ApiStatus";
import { Mark } from "@/components/Mark";
import { Screen } from "@/components/Screen";
import { Body, Card, Note, Title } from "@/components/ui";
import { DevCatalogueLink } from "@/dev/DevCatalogueLink";
import { useSession } from "@/lib/auth-client";

export default function Home() {
  const { data } = useSession();
  const firstName = data?.user.name.split(" ")[0] ?? "";

  return (
    <Screen>
      {/* Barre du haut : le tampon seul, à gauche (règle d'usage de la DA). */}
      <Mark size={44} />
      <View className="gap-1">
        <Note>Bonsoir {firstName},</Note>
        <Title>On mange quoi ce soir ?</Title>
      </View>
      <Card>
        <ApiStatus />
      </Card>
      <Card>
        <Body soft>Les suggestions « Pour toi » et le fil « Amis » arrivent avec les écrans de la phase 6.</Body>
      </Card>
      <DevCatalogueLink />
    </Screen>
  );
}
