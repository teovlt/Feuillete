import { signInSchema } from "@feuillete/shared";
import { router } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { type TextInput as RNTextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { PasswordField, TextField } from "@/components/Field";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { handOffEmail } from "@/features/access/email-handoff";
import { FormError, GoogleButton, InlineLink, LegalSentence, OrDivider } from "@/features/access/parts";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { fieldErrors } from "@/lib/forms";

type Values = { email: string; password: string };

export default function SignIn() {
  const [values, setValues] = useState<Values>({ email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof RNTextInput>>(null);

  const set = (key: keyof Values) => (value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function submit() {
    setFormError(null);
    const parsed = signInSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors<keyof Values>(parsed.error));
      return;
    }
    setErrors({});
    setLoading(true);
    const { error } = await authClient.signIn.email(parsed.data);
    setLoading(false);
    if (error) setFormError(authErrorMessage(error));
    // En cas de succès, la session change et le routeur ouvre l'accueil (ou l'onboarding s'il n'est pas fini).
  }

  return (
    <Screen header={<TopBar title="Me connecter" onLeft={() => router.back()} />}>
      <Text variant="note">ça fait plaisir de te revoir</Text>
      <GoogleButton onError={setFormError} />
      <LegalSentence prefix="En continuant avec Google, tu acceptes" />
      <OrDivider />
      <View className="gap-4">
        <TextField
          label="Email"
          value={values.email}
          onChangeText={set("email")}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={errors.email}
        />
        <PasswordField
          ref={passwordRef}
          label="Mot de passe"
          value={values.password}
          onChangeText={set("password")}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          error={errors.password}
        />
        <View className="items-end">
          <Button
            label="Mot de passe oublié ?"
            variant="ghost"
            size="sm"
            onPress={() => {
              handOffEmail(values.email);
              router.push("/forgot-password");
            }}
          />
        </View>
      </View>
      <FormError message={formError} />
      <Button label="Me connecter" onPress={submit} loading={loading} />
      <View className="flex-row flex-wrap items-center justify-center gap-1">
        <Text variant="bodySmall" tone="soft">
          Pas encore de carnet ?
        </Text>
        <InlineLink label="Créer un compte" onPress={() => router.replace("/sign-up")} />
      </View>
    </Screen>
  );
}
