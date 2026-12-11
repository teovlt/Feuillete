import { useQuery, useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";

import { Screen } from "@/components/Screen";
import { Body, Button, Card, Note, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { signOut } from "@/lib/auth-client";

export default function Profile() {
  const queryClient = useQueryClient();
  const { data: me, isPending, isError } = useQuery({ queryKey: ["me"], queryFn: api.me });

  return (
    <Screen>
      <Note>mon carnet</Note>
      <Title>{me?.name ?? "Profil"}</Title>
      <Card>
        {isPending ? <Body soft>Chargement…</Body> : null}
        {isError ? <Body>Impossible de charger le profil.</Body> : null}
        {me ? (
          <View className="gap-1" testID="me">
            <Body>@{me.username ?? "—"}</Body>
            <Body soft>{me.email}</Body>
            <Body soft>{me.profile.isPrivate ? "Compte privé" : "Compte public"}</Body>
          </View>
        ) : null}
      </Card>
      <Button
        label="Me déconnecter"
        variant="secondary"
        onPress={async () => {
          await signOut();
          queryClient.clear();
        }}
      />
    </Screen>
  );
}
