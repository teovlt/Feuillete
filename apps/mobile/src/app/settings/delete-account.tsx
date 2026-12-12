import { type Me } from "@feuillete/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { PasswordField, TextField } from "@/components/Field";
import { Screen } from "@/components/Screen";
import { StepProgress } from "@/components/Tabs";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { ListSkeleton } from "@/features/discover/parts";
import { goBack } from "@/features/recipe/parts";
import { deleteAccount, hasPassword } from "@/features/settings/account";
import { authErrorMessage, signOut, useSession } from "@/lib/auth-client";
import { useMe } from "@/lib/me";

const ERASED = [
  "tes recettes, publiées ou non, et leurs photos",
  "tes tampons « Je l'ai fait », tes notes et tes commentaires",
  "tes carnets, tes favoris et ta liste de courses",
  "tes abonnés, tes abonnements et ton profil",
];

/**
 * Supprimer mon compte (docs/SPEC.md, écran 36 et parcours P8), en deux temps : ce qui sera effacé, puis la
 * saisie du @pseudo (et du mot de passe pour un compte email). Les recettes publiées sont supprimées, pas
 * anonymisées. Exigée par le Play Store, comme la page web /compte/supprimer.
 */
export default function DeleteAccount() {
  const me = useMe();
  const [step, setStep] = useState<1 | 2>(1);
  return (
    <Screen section="carnet" header={<TopBar title="Supprimer mon compte" onLeft={step === 2 ? () => setStep(1) : goBack} />}>
      <StepProgress current={step} total={2} />
      {!me.data ? <ListSkeleton count={2} variant="list" /> : step === 1 ? <Explain onNext={() => setStep(2)} /> : <Confirm me={me.data} />}
    </Screen>
  );
}

function Explain({ onNext }: { onNext: () => void }) {
  return (
    <>
      <Text variant="note">on est triste de te voir partir</Text>
      <Text variant="title" accessibilityRole="header">
        Tout ton carnet sera effacé
      </Text>
      <Card flat className="gap-2 p-4">
        {ERASED.map((line) => (
          <Text key={line}>• {line}</Text>
        ))}
      </Card>
      <Text tone="soft">
        L&apos;effacement est définitif : il commence tout de suite et se termine sous 30 jours au plus. Tes recettes publiées disparaissent
        aussi des carnets de tes proches.
      </Text>
      <Button label="Continuer" variant="danger" onPress={onNext} />
      <Button label="Garder mon compte" variant="ghost" onPress={goBack} />
    </>
  );
}

function Confirm({ me }: { me: Me }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const accounts = useQuery({ queryKey: ["accounts", session?.user.id ?? null], queryFn: hasPassword, staleTime: Infinity });
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ username?: string; password?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);

  const expected = me.username ?? "";
  const matches = typed.trim().replace(/^@/, "").toLowerCase() === expected;
  // Tant qu'on ne sait pas, on demande le mot de passe : un compte Google n'en a pas.
  const needsPassword = accounts.data !== false;

  async function submit() {
    if (!matches) {
      setErrors({ username: `Écris @${expected} pour confirmer.` });
      return;
    }
    if (needsPassword && !password) {
      setErrors({ password: "Ton mot de passe est requis." });
      return;
    }
    setErrors({});
    setLoading(true);
    const { error } = await deleteAccount(needsPassword ? password : undefined);
    setLoading(false);
    if (error) {
      const message = authErrorMessage(error);
      setErrors(error.code === "INVALID_PASSWORD" ? { password: message } : { form: message });
      return;
    }
    // La session n'existe plus côté serveur : on oublie tout ce qui est en cache, l'app revient à l'accueil.
    await signOut().catch(() => undefined);
    queryClient.clear();
    toast.show({ message: "Ton compte est supprimé", detail: "Merci d'avoir cuisiné avec nous.", variant: "success" });
  }

  if (accounts.isPending) return <ListSkeleton count={1} variant="list" />;

  return (
    <>
      <Text variant="title" accessibilityRole="header">
        Confirme la suppression
      </Text>
      <Text tone="soft">Pour éviter une fausse manip, écris ton pseudo @{expected}.</Text>
      <TextField
        label="Ton pseudo"
        value={typed}
        onChangeText={(t) => {
          setTyped(t);
          if (errors.username) setErrors((e) => ({ ...e, username: undefined }));
        }}
        error={errors.username}
        placeholder={`@${expected}`}
        autoCapitalize="none"
        autoCorrect={false}
        left={<Text tone="soft">@</Text>}
      />
      {needsPassword ? (
        <PasswordField
          label="Mot de passe"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          autoComplete="current-password"
        />
      ) : (
        <Text variant="bodySmall" tone="soft">
          Ton compte se connecte avec Google : si ta dernière connexion date de plus d&apos;un jour, reconnecte-toi d&apos;abord.
        </Text>
      )}
      {errors.form ? (
        <View className="gap-2">
          <Text variant="bodySmall" tone="tomato" accessibilityRole="alert">
            {errors.form}
          </Text>
        </View>
      ) : null}
      <Button
        label="Supprimer définitivement"
        variant="danger"
        icon="trash"
        onPress={() => void submit()}
        loading={loading}
        disabled={!matches}
      />
      <Button label="Garder mon compte" variant="ghost" onPress={goBack} disabled={loading} />
    </>
  );
}
