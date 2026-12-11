import { signInSchema } from "@feuillete/shared";
import { Link } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { Mark } from "@/components/Mark";
import { Screen } from "@/components/Screen";
import { Body, Button, Field, Title } from "@/components/ui";
import { authClient, authErrorMessage } from "@/lib/auth-client";

export default function SignIn() {
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof values, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setFormError(null);
    const parsed = signInSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message])));
      return;
    }
    setErrors({});
    setLoading(true);
    const { error } = await authClient.signIn.email(parsed.data);
    setLoading(false);
    if (error) setFormError(authErrorMessage(error));
    // En cas de succès, la session change et le routeur ouvre l'accueil.
  }

  return (
    <Screen>
      <Mark size={48} />
      <Title>Content de te revoir</Title>
      <View className="gap-4">
        <Field
          label="Email"
          value={values.email}
          onChangeText={(email) => setValues((v) => ({ ...v, email }))}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          error={errors.email}
        />
        <Field
          label="Mot de passe"
          value={values.password}
          onChangeText={(password) => setValues((v) => ({ ...v, password }))}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          error={errors.password}
          onSubmitEditing={submit}
        />
      </View>
      {formError ? (
        <Text accessibilityLiveRegion="assertive" className="font-medium text-[14px] text-tomato">
          {formError}
        </Text>
      ) : null}
      <Button label="Me connecter" onPress={submit} loading={loading} />
      <View className="flex-row justify-center gap-1">
        <Body soft>Pas encore de carnet ?</Body>
        <Link href="/sign-up" replace className="font-semibold text-[15px] text-tomato">
          Créer un compte
        </Link>
      </View>
    </Screen>
  );
}
