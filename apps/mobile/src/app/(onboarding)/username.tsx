import { usernameSchema } from "@feuillete/shared";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { TextField } from "@/components/Field";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { FormError } from "@/features/access/parts";
import { ApiError, api } from "@/lib/api";
import { signOut } from "@/lib/auth-client";
import { useSetMe } from "@/lib/me";

/** Choix du @pseudo, pour un compte créé avec Google (l'inscription par email le demande déjà). */
export default function ChooseUsername() {
  const setMe = useSetMe();
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setFormError(null);
    const parsed = usernameSchema.safeParse(username);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Pseudo invalide.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const me = await api.updateProfile({ username: parsed.data });
      setMe(me);
      router.replace("/tastes");
    } catch (e) {
      if (e instanceof ApiError && e.code === "USERNAME_TAKEN") setError("Ce pseudo est déjà pris.");
      else setFormError(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen footer={<Button label="C'est mon pseudo" onPress={submit} loading={loading} />}>
      <View className="gap-1 pt-6">
        <Text variant="note">dernière petite chose</Text>
        <Text variant="title">Choisis ton @pseudo</Text>
      </View>
      <Text tone="soft">C&apos;est avec lui que tes proches te trouvent et s&apos;abonnent à ton carnet.</Text>
      <TextField
        label="Pseudo"
        value={username}
        onChangeText={(v) => {
          setUsername(v);
          if (error) setError(null);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        placeholder="lea.cuisine"
        hint="3 à 24 caractères : lettres, chiffres, point ou tiret bas."
        returnKeyType="go"
        onSubmitEditing={submit}
        error={error}
      />
      <FormError message={formError} />
      <Button label="Ce n'est pas mon compte" variant="ghost" size="sm" onPress={() => void signOut()} />
    </Screen>
  );
}
