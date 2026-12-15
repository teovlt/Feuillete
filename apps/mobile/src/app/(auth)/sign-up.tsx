import { signUpSchema } from "@feuillete/shared";
import { router } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { type TextInput as RNTextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { PasswordField, TextField } from "@/components/Field";
import { Screen } from "@/components/Screen";
import { Checkbox } from "@/components/Selection";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { FormError, GoogleButton, InlineLink, LegalSentence, OrDivider } from "@/features/access/parts";
import { authClient, authErrorField, authErrorMessage } from "@/lib/auth-client";
import { fieldErrors } from "@/lib/forms";

type Values = { name: string; username: string; email: string; password: string; acceptTerms: boolean };
type Errors = Partial<Record<keyof Values, string>>;

const TERMS_ERROR = "Coche la case pour accepter les conditions.";
/** Conditions oubliées en appuyant sur « Créer mon carnet » : le message s'affiche près du bouton, pas sous la case. */
const TERMS_AT_BUTTON = "button";

/** Inscription : Google en un geste, ou email + pseudo + mot de passe. Les CGU sont à accepter dans les deux cas. */
export default function SignUp() {
  const [values, setValues] = useState<Values>({ name: "", username: "", email: "", password: "", acceptTerms: false });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const usernameRef = useRef<ComponentRef<typeof RNTextInput>>(null);
  const emailRef = useRef<ComponentRef<typeof RNTextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof RNTextInput>>(null);

  const set =
    <K extends keyof Values>(key: K) =>
    (value: Values[K]) => {
      setValues((v) => ({ ...v, [key]: value }));
      if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
    };

  function requireTerms() {
    if (values.acceptTerms) return true;
    setErrors((e) => ({ ...e, acceptTerms: TERMS_ERROR }));
    return false;
  }

  async function submit() {
    setFormError(null);
    const parsed = signUpSchema.safeParse(values);
    if (!parsed.success) {
      const next = fieldErrors<keyof Values>(parsed.error);
      // La case est en haut de l'écran : le message va près du bouton, là où l'on regarde en appuyant.
      if (next.acceptTerms) next.acceptTerms = TERMS_AT_BUTTON;
      setErrors(next);
      return;
    }
    setErrors({});
    setLoading(true);
    // acceptTerms est vérifié aussi par l'API (hook Better Auth) avant toute création de compte.
    const { error } = await authClient.signUp.email(parsed.data as Parameters<typeof authClient.signUp.email>[0]);
    setLoading(false);
    if (error) {
      const field = authErrorField(error);
      if (field) setErrors({ [field]: authErrorMessage(error) });
      else setFormError(authErrorMessage(error));
    }
    // En cas de succès, la session s'ouvre et le routeur passe à l'onboarding.
  }

  return (
    <Screen header={<TopBar title="Créer mon carnet" onLeft={() => router.back()} />}>
      <Text variant="note">ton carnet t&apos;attend</Text>
      <Checkbox
        checked={values.acceptTerms}
        onChange={set("acceptTerms")}
        label="J'accepte les conditions et la politique de confidentialité"
        error={Boolean(errors.acceptTerms)}
      />
      <View className="-mt-3 gap-1">
        <LegalSentence prefix="Lire" />
        {errors.acceptTerms === TERMS_ERROR ? (
          <Text variant="bodySmall" tone="tomato" className="font-semibold" accessibilityLiveRegion="polite">
            {errors.acceptTerms}
          </Text>
        ) : null}
      </View>
      <GoogleButton beforeStart={requireTerms} onError={setFormError} />
      <OrDivider />
      <View className="gap-4">
        <TextField
          label="Prénom ou nom"
          value={values.name}
          onChangeText={set("name")}
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => usernameRef.current?.focus()}
          error={errors.name}
        />
        <TextField
          ref={usernameRef}
          label="Pseudo"
          value={values.username}
          onChangeText={set("username")}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          placeholder="lea.cuisine"
          hint="Ton @pseudo, pour que tes proches te trouvent."
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          error={errors.username}
        />
        <TextField
          ref={emailRef}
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
          autoComplete="new-password"
          textContentType="newPassword"
          hint="10 caractères minimum."
          returnKeyType="go"
          onSubmitEditing={submit}
          error={errors.password}
        />
      </View>
      <FormError message={formError ?? (errors.acceptTerms === TERMS_AT_BUTTON ? TERMS_ERROR : null)} />
      <Button label="Créer mon carnet" onPress={submit} loading={loading} />
      <View className="flex-row flex-wrap items-center justify-center gap-1">
        <Text variant="bodySmall" tone="soft">
          Déjà un compte ?
        </Text>
        <InlineLink label="Me connecter" onPress={() => router.replace("/sign-in")} />
      </View>
    </Screen>
  );
}
