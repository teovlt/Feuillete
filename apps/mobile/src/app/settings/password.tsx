import { passwordSchema } from "@feuillete/shared";
import { useState } from "react";

import { Button } from "@/components/Button";
import { PasswordField } from "@/components/Field";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { goBack } from "@/features/recipe/parts";
import { changePassword } from "@/features/settings/account";
import { authErrorField, authErrorMessage } from "@/lib/auth-client";

type Errors = { current?: string; next?: string; confirm?: string; form?: string };

/** Changer de mot de passe : l'actuel, puis le nouveau deux fois. Les autres appareils sont déconnectés. */
export default function ChangePassword() {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function submit() {
    const found: Errors = {};
    if (!current) found.current = "Mot de passe actuel requis.";
    const parsed = passwordSchema.safeParse(next);
    if (!parsed.success) found.next = parsed.error.issues[0]?.message;
    else if (next === current) found.next = "Choisis un mot de passe différent de l'actuel.";
    if (!found.next && confirm !== next) found.confirm = "Les deux mots de passe ne sont pas identiques.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    const { error } = await changePassword(current, next);
    setLoading(false);
    if (error) {
      // INVALID_PASSWORD concerne le mot de passe actuel ; les règles de longueur, le nouveau.
      const field = authErrorField(error);
      const message = authErrorMessage(error);
      if (field === "password") setErrors(error.code === "INVALID_PASSWORD" ? { current: message } : { next: message });
      else setErrors({ form: message });
      return;
    }
    toast.show({ message: "Mot de passe changé", detail: "Tes autres appareils sont déconnectés.", variant: "success" });
    goBack();
  }

  return (
    <Screen section="carnet" header={<TopBar title="Mot de passe" onLeft={goBack} />}>
      <PasswordField
        label="Mot de passe actuel"
        value={current}
        onChangeText={setCurrent}
        error={errors.current}
        autoComplete="current-password"
      />
      <PasswordField
        label="Nouveau mot de passe"
        value={next}
        onChangeText={setNext}
        error={errors.next}
        hint="10 caractères minimum."
        autoComplete="new-password"
      />
      <PasswordField
        label="Confirme le nouveau mot de passe"
        value={confirm}
        onChangeText={setConfirm}
        error={errors.confirm}
        autoComplete="new-password"
        onSubmitEditing={() => void submit()}
      />
      {errors.form ? (
        <Text variant="bodySmall" tone="tomato" accessibilityRole="alert">
          {errors.form}
        </Text>
      ) : null}
      <Button label="Changer de mot de passe" onPress={() => void submit()} loading={loading} />
    </Screen>
  );
}
