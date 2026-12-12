import { passwordSchema } from "@feuillete/shared";
import { router, useLocalSearchParams } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { type TextInput as RNTextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { PasswordField } from "@/components/Field";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { FormError } from "@/features/access/parts";
import { authClient, authErrorMessage, signOut, useSession } from "@/lib/auth-client";

/**
 * Nouveau mot de passe, ouvert depuis le lien du mail (feuillete://reset-password?token=…). Un lien expiré
 * arrive avec ?error=INVALID_TOKEN. Après le changement, toutes les sessions sont fermées (côté API).
 * Hors du groupe (auth) : le lien peut être ouvert avec une session déjà ouverte sur le téléphone, et doit
 * alors s'afficher quand même (lien expiré compris) au lieu de renvoyer en silence sur l'accueil.
 */
export default function ResetPassword() {
  const { token, error: linkError } = useLocalSearchParams<{ token?: string; error?: string }>();
  const toast = useToast();
  const { data: session } = useSession();
  const signedIn = Boolean(session);
  const leave = () => (signedIn ? router.replace("/") : router.dismissTo("/sign-in"));
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const confirmRef = useRef<ComponentRef<typeof RNTextInput>>(null);

  if (!token || linkError) {
    return (
      <Screen header={<TopBar title="Nouveau mot de passe" onLeft={leave} />}>
        <EmptyState
          kind="error"
          title="Ce lien n'est plus valable"
          note="il ne sert qu'une heure"
          actionLabel={signedIn ? "Retour à mon carnet" : "Demander un nouveau lien"}
          onAction={signedIn ? leave : () => router.replace("/forgot-password")}
        />
      </Screen>
    );
  }

  async function submit() {
    setFormError(null);
    const parsed = passwordSchema.safeParse(password);
    const next: typeof errors = {};
    if (!parsed.success) next.password = parsed.error.issues[0]?.message;
    else if (confirm !== password) next.confirm = "Les deux mots de passe ne sont pas les mêmes.";
    setErrors(next);
    if (next.password || next.confirm) return;
    setLoading(true);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setLoading(false);
    if (error) {
      setFormError(authErrorMessage(error));
      return;
    }
    // L'API a fermé toutes les sessions, y compris celle de ce téléphone s'il y en avait une : on l'oublie ici aussi.
    if (signedIn) await signOut().catch(() => undefined);
    toast.show({ message: "Mot de passe changé", detail: "Connecte-toi avec le nouveau.", variant: "success" });
    if (signedIn) router.replace("/sign-in");
    else router.dismissTo("/sign-in");
  }

  return (
    <Screen header={<TopBar title="Nouveau mot de passe" onLeft={leave} />}>
      <Text>Choisis un nouveau mot de passe. Tes autres appareils seront déconnectés.</Text>
      <View className="gap-4">
        <PasswordField
          label="Nouveau mot de passe"
          value={password}
          onChangeText={setPassword}
          autoComplete="new-password"
          textContentType="newPassword"
          hint="10 caractères minimum."
          returnKeyType="next"
          onSubmitEditing={() => confirmRef.current?.focus()}
          error={errors.password}
        />
        <PasswordField
          ref={confirmRef}
          label="Confirme-le"
          value={confirm}
          onChangeText={setConfirm}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={submit}
          error={errors.confirm}
        />
      </View>
      <FormError message={formError} />
      <Button label="Changer mon mot de passe" onPress={submit} loading={loading} />
    </Screen>
  );
}
