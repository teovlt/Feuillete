import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Text } from "@/components/Text";
import { authErrorMessage, signInWithGoogle } from "@/lib/auth-client";
import { useTheme } from "@/theme";

/** Logo « G » de Google, dans ses couleurs (exigé par les règles de marque de Google pour ce bouton). */
function GoogleLogo() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <Path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <Path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <Path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </Svg>
  );
}

type GoogleButtonProps = {
  /** Appelé avant d'ouvrir Google ; renvoyer false bloque (CGU non cochées à l'inscription). */
  beforeStart?: () => boolean;
  onError: (message: string) => void;
};

/**
 * « Continuer avec Google » : ouvre la page Google dans un navigateur sécurisé, puis revient dans l'app.
 * Un nouveau compte Google n'a pas encore de @pseudo : l'onboarding le demande en premier.
 */
export function GoogleButton({ beforeStart, onError }: GoogleButtonProps) {
  const [loading, setLoading] = useState(false);
  async function start() {
    if (beforeStart && !beforeStart()) return;
    setLoading(true);
    try {
      const result = await signInWithGoogle();
      if (result?.error) onError(authErrorMessage(result.error));
    } catch {
      onError("La connexion avec Google n'a pas abouti. Réessaie.");
    } finally {
      setLoading(false);
    }
  }
  return <Button label="Continuer avec Google" variant="secondary" leading={<GoogleLogo />} loading={loading} onPress={start} />;
}

/** Séparateur « ou » entre Google et le formulaire email. */
export function OrDivider({ label = "ou avec ton email" }: { label?: string }) {
  return (
    <View className="flex-row items-center gap-3" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View className="h-[1.5px] flex-1 bg-ink/20" />
      <Text variant="bodySmall" tone="soft">
        {label}
      </Text>
      <View className="h-[1.5px] flex-1 bg-ink/20" />
    </View>
  );
}

/** Lien en ligne dans un texte (souligné, tomate, cible tactile élargie). */
export function InlineLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Text
      accessibilityRole="link"
      onPress={onPress}
      suppressHighlighting
      className="font-semibold text-tomato underline"
      variant="bodySmall"
    >
      {label}
    </Text>
  );
}

/** « {prefix} les conditions d'utilisation et la politique de confidentialité. », avec les deux liens. */
export function LegalSentence({ prefix }: { prefix: string }) {
  return (
    <Text variant="bodySmall" tone="soft">
      {prefix} les <InlineLink label="conditions d'utilisation" onPress={() => router.push("/legal/conditions")} /> et la{" "}
      <InlineLink label="politique de confidentialité" onPress={() => router.push("/legal/confidentialite")} />.
    </Text>
  );
}

/** Message d'erreur général d'un formulaire, annoncé tout de suite au lecteur d'écran. */
export function FormError({ message }: { message: string | null }) {
  const { colors } = useTheme();
  if (!message) return null;
  return (
    <View
      accessibilityLiveRegion="assertive"
      accessibilityRole="alert"
      className="flex-row items-start gap-2 rounded-control border-[1.5px] border-tomato bg-card px-3 py-2.5"
    >
      <Icon name="alert" size={18} color={colors.tomato} />
      <Text variant="bodySmall" tone="tomato" className="flex-1 font-semibold">
        {message}
      </Text>
    </View>
  );
}
