import { DEFAULT_NOTIFICATION_PREFS, type Me, type NotificationType } from "@feuillete/shared";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { ListRow } from "@/components/Rows";
import { Screen } from "@/components/Screen";
import { Radio, Switch } from "@/components/Selection";
import { Dialog } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { ListSkeleton } from "@/features/discover/parts";
import { PhonePermissionRow } from "@/features/notifications/parts";
import { plural } from "@/features/profile/parts";
import { useUpdatePreferences, useUpdateProfile } from "@/features/profile/queries";
import { goBack } from "@/features/recipe/parts";
import { NOTIFICATION_SETTINGS, SettingsSection, THEME_LABELS } from "@/features/settings/parts";
import { errorMessage } from "@/lib/api";
import { signOut } from "@/lib/auth-client";
import { useMe } from "@/lib/me";
import { THEME_CHOICES, useThemePreference } from "@/theme";

/**
 * Réglages (docs/SPEC.md, écran 34) : compte, confidentialité (compte privé, demandes, utilisateurs bloqués),
 * mes goûts (régimes, allergies, envies, ingrédients de base), notifications par type, carnet de nuit,
 * langue, pages légales et suppression du compte.
 */
export default function Settings() {
  const me = useMe();
  return (
    <Screen section="carnet" header={<TopBar title="Réglages" onLeft={goBack} />}>
      {me.data ? <SettingsContent me={me.data} /> : <ListSkeleton count={3} variant="list" />}
    </Screen>
  );
}

function SettingsContent({ me }: { me: Me }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const profile = useUpdateProfile();
  const preferences = useUpdatePreferences();
  const { choice, setChoice } = useThemePreference();
  const [confirmPublic, setConfirmPublic] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Interrupteurs optimistes : la valeur demandée s'affiche pendant l'envoi, et revient si le serveur refuse.
  const isPrivate = profile.isPending && profile.variables.isPrivate !== undefined ? profile.variables.isPrivate : me.profile.isPrivate;
  const prefs = {
    ...DEFAULT_NOTIFICATION_PREFS,
    ...me.preferences.notificationPrefs,
    ...(preferences.isPending ? preferences.variables.notificationPrefs : undefined),
  };

  function setPrivate(value: boolean, confirmed = false) {
    // Repasser en public accepte toutes les demandes en attente (règle de l'API) : on prévient d'abord.
    if (!value && me.counts.pendingRequests > 0 && !confirmed) {
      setConfirmPublic(true);
      return;
    }
    setConfirmPublic(false);
    profile.mutate(
      { isPrivate: value },
      {
        onSuccess: () =>
          toast.show({
            message: value ? "Ton compte est privé" : "Ton compte est public",
            detail: value ? "Les nouveaux abonnements devront être acceptés." : undefined,
            variant: "success",
          }),
        onError: (e) => toast.show({ message: errorMessage(e), variant: "error" }),
      },
    );
  }

  function setNotification(types: NotificationType[], value: boolean) {
    preferences.mutate(
      { notificationPrefs: Object.fromEntries(types.map((t) => [t, value])) },
      { onError: (e) => toast.show({ message: errorMessage(e), variant: "error" }) },
    );
  }

  async function onSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      queryClient.clear();
      setSigningOut(false);
    }
  }

  const tastes = me.preferences.diets.length + me.preferences.allergies.length + me.preferences.cravings.length;

  return (
    <>
      <SettingsSection title="Mon compte">
        <ListRow icon="mail" label="Email" value={me.email} />
        <ListRow icon="eye" label="Changer de mot de passe" onPress={() => router.push("/settings/password")} />
        <ListRow icon="back" label={signingOut ? "Déconnexion…" : "Me déconnecter"} onPress={() => void onSignOut()} last />
      </SettingsSection>

      <SettingsSection
        title="Confidentialité"
        footnote="Compte privé : les abonnements doivent être acceptés, et seuls tes abonnés voient tes recettes et tes tampons."
      >
        <ListRow
          icon="lock"
          label="Compte privé"
          right={<Switch label="Compte privé" value={isPrivate} onValueChange={(v) => setPrivate(v)} disabled={profile.isPending} />}
        />
        {isPrivate || me.counts.pendingRequests > 0 ? (
          <ListRow
            icon="users"
            label="Demandes d'abonnement"
            value={me.counts.pendingRequests ? String(me.counts.pendingRequests) : undefined}
            onPress={() => router.push("/follow-requests")}
          />
        ) : null}
        <ListRow icon="close" label="Utilisateurs bloqués" onPress={() => router.push("/settings/blocked")} last />
      </SettingsSection>

      <SettingsSection title="Mes goûts">
        <ListRow
          icon="leaf"
          label="Régimes, allergies et envies"
          value={tastes ? plural(tastes, "choix", "choix") : "Aucun"}
          onPress={() => router.push("/settings/tastes")}
        />
        <ListRow
          icon="basket"
          label="Ingrédients de base"
          value={String(me.preferences.pantryStaples.length)}
          onPress={() => router.push("/settings/pantry")}
          last
        />
      </SettingsSection>

      <SettingsSection title="Notifications" footnote="Les notifications sont sobres : tu choisis ce qui mérite de te déranger.">
        <PhonePermissionRow />
        {NOTIFICATION_SETTINGS.map((n, i) => {
          const value = n.types.every((t) => prefs[t]);
          return (
            <View
              key={n.label}
              className={`min-h-12 flex-row items-center gap-3 py-2 ${i < NOTIFICATION_SETTINGS.length - 1 ? "border-b-[1.5px] border-dashed border-grid" : ""}`}
            >
              <View className="flex-1">
                <Text>{n.label}</Text>
                {n.hint ? (
                  <Text variant="caption" tone="soft">
                    {n.hint}
                  </Text>
                ) : null}
              </View>
              <Switch label={n.label} value={value} onValueChange={(v) => setNotification(n.types, v)} />
            </View>
          );
        })}
      </SettingsSection>

      <SettingsSection title="Carnet de nuit">
        <View accessibilityRole="radiogroup" accessibilityLabel="Thème">
          {THEME_CHOICES.map((c) => (
            <Radio key={c} label={THEME_LABELS[c]} selected={choice === c} onSelect={() => setChoice(c)} />
          ))}
        </View>
      </SettingsSection>

      <SettingsSection title="Langue" footnote="D'autres langues arriveront plus tard.">
        <ListRow icon="chat" label="Langue de l'app" value="Français" last />
      </SettingsSection>

      <SettingsSection title="À propos">
        <ListRow
          icon="flag"
          label="Conditions d'utilisation"
          onPress={() => router.push({ pathname: "/legal/[doc]", params: { doc: "conditions" } })}
        />
        <ListRow
          icon="eyeoff"
          label="Confidentialité"
          onPress={() => router.push({ pathname: "/legal/[doc]", params: { doc: "confidentialite" } })}
          last
        />
      </SettingsSection>

      <SettingsSection title="Zone sensible">
        <ListRow icon="trash" label="Supprimer mon compte" danger last onPress={() => router.push("/settings/delete-account")} />
      </SettingsSection>

      <Dialog
        visible={confirmPublic}
        title="Repasser en compte public ?"
        message={`${plural(me.counts.pendingRequests, "demande en attente sera acceptée", "demandes en attente seront acceptées")}, et tes recettes publiques seront visibles par tous.`}
        confirmLabel="Passer en public"
        onConfirm={() => setPrivate(false, true)}
        onCancel={() => setConfirmPublic(false)}
      />
    </>
  );
}
