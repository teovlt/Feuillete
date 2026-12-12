import { emailSchema } from "@feuillete/shared";
import * as Linking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { TextField } from "@/components/Field";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { FormError } from "@/features/access/parts";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { useTheme } from "@/theme";

/**
 * Mot de passe oublié, puis « lien envoyé ». La réponse est la même que le compte existe ou non : on ne
 * révèle pas quels emails ont un carnet. Le lien du mail rouvre l'app sur /reset-password.
 */
export default function ForgotPassword() {
  const params = useLocalSearchParams<{ email?: string }>();
  const { colors } = useTheme();
  const [email, setEmail] = useState(params.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function send() {
    setFormError(null);
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Adresse email invalide.");
      return;
    }
    setError(null);
    setLoading(true);
    const { error: apiError } = await authClient.requestPasswordReset({
      email: parsed.data,
      redirectTo: Linking.createURL("/reset-password"),
    });
    setLoading(false);
    if (apiError) setFormError(authErrorMessage(apiError));
    else setSentTo(parsed.data);
  }

  if (sentTo) {
    return (
      <Screen header={<TopBar title="Lien envoyé" onLeft={() => router.back()} />}>
        <View className="items-center gap-4 pt-6">
          <View className="h-20 w-20 items-center justify-center rounded-full border-[1.5px] border-ink bg-card">
            <Icon name="mail" size={36} color={colors.tomato} />
          </View>
          <Text variant="title" className="text-center">
            Regarde tes mails
          </Text>
          <Text className="text-center">
            Si un carnet existe pour <Text className="font-semibold">{sentTo}</Text>, tu vas recevoir un lien pour choisir un nouveau mot de
            passe. Il est valable une heure.
          </Text>
          <Text variant="note">pense à regarder les spams</Text>
        </View>
        <View className="mt-auto gap-3">
          <Button label="Retour à la connexion" onPress={() => router.dismissTo("/sign-in")} />
          <Button label="Renvoyer le lien" variant="ghost" loading={loading} onPress={send} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen header={<TopBar title="Mot de passe oublié" onLeft={() => router.back()} />}>
      <Text>Donne l&apos;email de ton carnet : on t&apos;envoie un lien pour choisir un nouveau mot de passe.</Text>
      <TextField
        label="Email"
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          if (error) setError(null);
        }}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={send}
        error={error}
      />
      <FormError message={formError} />
      <Button label="Envoyer le lien" onPress={send} loading={loading} />
    </Screen>
  );
}
