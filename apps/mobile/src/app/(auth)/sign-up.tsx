import { signUpSchema } from "@feuillete/shared";
import { Link } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { Mark } from "@/components/Mark";
import { Screen } from "@/components/Screen";
import { Body, Button, Checkbox, Field, Title } from "@/components/ui";
import { authClient, authErrorMessage } from "@/lib/auth-client";

type Values = { name: string; username: string; email: string; password: string; acceptTerms: boolean };

export default function SignUp() {
  const [values, setValues] = useState<Values>({ name: "", username: "", email: "", password: "", acceptTerms: false });
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const set =
    <K extends keyof Values>(key: K) =>
    (value: Values[K]) =>
      setValues((v) => ({ ...v, [key]: value }));

  async function submit() {
    setFormError(null);
    const parsed = signUpSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message])));
      return;
    }
    setErrors({});
    setLoading(true);
    // acceptTerms est vérifié par l'API (hook Better Auth) avant toute création de compte.
    const { error } = await authClient.signUp.email(parsed.data as Parameters<typeof authClient.signUp.email>[0]);
    setLoading(false);
    if (error) setFormError(authErrorMessage(error));
  }

  return (
    <Screen>
      <Mark size={48} />
      <Title>Ton carnet t&apos;attend</Title>
      <View className="gap-4">
        <Field
          label="Prénom ou nom"
          value={values.name}
          onChangeText={set("name")}
          autoComplete="name"
          textContentType="name"
          error={errors.name}
        />
        <Field
          label="Pseudo"
          value={values.username}
          onChangeText={set("username")}
          autoCapitalize="none"
          autoComplete="username"
          placeholder="lea.cuisine"
          error={errors.username}
        />
        <Field
          label="Email"
          value={values.email}
          onChangeText={set("email")}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          error={errors.email}
        />
        <Field
          label="Mot de passe"
          value={values.password}
          onChangeText={set("password")}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          placeholder="10 caractères minimum"
          error={errors.password}
        />
        <Checkbox checked={values.acceptTerms} onChange={set("acceptTerms")}>
          <Body>J&apos;accepte les conditions d&apos;utilisation et la politique de confidentialité.</Body>
        </Checkbox>
        {errors.acceptTerms ? <Text className="font-body text-[13px] text-tomato">{errors.acceptTerms}</Text> : null}
      </View>
      {formError ? (
        <Text accessibilityLiveRegion="assertive" className="font-medium text-[14px] text-tomato">
          {formError}
        </Text>
      ) : null}
      <Button label="Créer mon carnet" onPress={submit} loading={loading} />
      <View className="flex-row justify-center gap-1">
        <Body soft>Déjà un compte ?</Body>
        <Link href="/sign-in" replace className="font-semibold text-[15px] text-tomato">
          Me connecter
        </Link>
      </View>
    </Screen>
  );
}
