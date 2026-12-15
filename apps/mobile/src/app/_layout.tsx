import "@/theme/global.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { View } from "react-native";

import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Loader } from "@/components/Loader";
import { Screen } from "@/components/Screen";
import { ToastProvider } from "@/components/Toast";
import { useFirstStampPrompt, usePushNotifications } from "@/features/notifications/push";
import { signOut, useSession } from "@/lib/auth-client";
import { isOnboarded, useMe } from "@/lib/me";
import { registerPushToken } from "@/lib/notifications";
import { ThemePreferenceProvider, ThemeProvider, useAppFonts, useTheme } from "@/theme";
import { ApiError } from "@/lib/api";

void SplashScreen.preventAutoHideAsync();

/** Une erreur 4xx (introuvable, interdit…) ne changera pas en réessayant : on ne relance que le réseau et le serveur. */
function shouldRetry(failureCount: number, error: unknown) {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 3;
}

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: shouldRetry } } }));

  return (
    <SafeAreaProvider>
      <ThemePreferenceProvider>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <ToastProvider>
              <ThemedStatusBar />
              <RootNavigator />
            </ToastProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </ThemePreferenceProvider>
    </SafeAreaProvider>
  );
}

/** Barre d'état lisible sur le papier (jour) comme sur le carnet de nuit, même quand le thème est forcé. */
function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === "dark" ? "light" : "dark"} />;
}

/**
 * Aiguillage : sans session → accès (bienvenue, connexion…) ; session sans onboarding → onboarding ;
 * sinon → l'app. L'écran de lancement reste affiché tant que les polices, la session et le compte chargent.
 */
function RootNavigator() {
  // Young Serif, Work Sans et Caveat, chargées avec expo-font avant de masquer l'écran de lancement.
  const fontsLoaded = useAppFonts();
  const { data: session, isPending } = useSession();
  const me = useMe();
  const signedIn = Boolean(session);
  const ready = fontsLoaded && !isPending && (!signedIn || !me.isPending);
  const onboarded = isOnboarded(me.data);
  // Seul le premier chargement retient l'écran de lancement. Ensuite, Better Auth relit la session à chaque retour
  // dans l'app et, tant qu'il n'y en a pas (inscription en cours), repasse isPending à vrai : démonter la pile
  // ramenait alors à l'écran de bienvenue et effaçait le formulaire.
  const [booted, setBooted] = useState(false);
  if (ready && !booted) setBooted(true);

  useEffect(() => {
    if (booted) void SplashScreen.hideAsync();
  }, [booted]);

  // Jeton push renvoyé à chaque ouverture de session (sans effet tant que la permission n'est pas donnée).
  useEffect(() => {
    if (signedIn && onboarded) void registerPushToken();
  }, [signedIn, onboarded]);

  // Notifications (lot 7) : toucher un push ouvre le bon écran ; au premier tampon reçu, sur les onglets,
  // l'écran d'explication propose d'activer les notifications.
  const inApp = booted && signedIn && onboarded && !me.isPending;
  const segments = useSegments();
  usePushNotifications(inApp);
  useFirstStampPrompt(inApp && segments[0] === "(tabs)");

  if (!booted) return null;

  // Juste après l'inscription ou la connexion, le compte se charge : un sablier plutôt qu'une page vide.
  if (signedIn && me.isPending) {
    return (
      <Screen scroll={false}>
        <View className="flex-1 items-center justify-center">
          <Loader size={40} label="Ouverture de ton carnet" />
        </View>
      </Screen>
    );
  }

  if (signedIn && me.isError && !me.data) {
    return (
      <Screen>
        <EmptyState
          kind="offline"
          title="Impossible d'ouvrir ton carnet"
          note="vérifie ta connexion"
          actionLabel="Réessayer"
          onAction={() => void me.refetch()}
        />
        <Button label="Me déconnecter" variant="ghost" onPress={() => void signOut()} />
      </Screen>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* L'app, une fois l'onboarding fini. */}
      <Stack.Protected guard={signedIn && onboarded}>
        <Stack.Screen name="(tabs)" />
        {/* Créer ou modifier une recette (lot 4) : nouvelle recette, ou brouillon / recette par son identifiant. */}
        <Stack.Screen name="recipe-editor/new" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="recipe-editor/[id]" options={{ animation: "slide_from_bottom" }} />
        {/* Dans mon frigo (depuis l'accueil et la recherche). */}
        <Stack.Screen name="fridge" options={{ animation: "slide_from_right" }} />
        {/* Fiche recette, commentaires, mode cuisine et « Je l'ai fait » (lot 3). */}
        <Stack.Screen name="recipe/[id]/index" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="recipe/[id]/comments" options={{ animation: "slide_from_right" }} />
        {/* Mode cuisine : pas de retour par balayage (il se confond avec le changement d'étape), sortie confirmée. */}
        <Stack.Screen name="recipe/[id]/cook" options={{ animation: "fade", gestureEnabled: false }} />
        <Stack.Screen name="recipe/[id]/stamp" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        {/* Profil, carnets et réglages (lot 5). Les adresses ne portent que le @pseudo ou un identifiant. */}
        <Stack.Screen name="user/[username]/index" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="user/[username]/[list]" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="follow-requests" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="notebook/[id]" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="profile/edit" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="settings" />
        {/* Notifications (lot 7), depuis la cloche de l'accueil ou un push regroupé. */}
        <Stack.Screen name="notifications" options={{ animation: "slide_from_right" }} />
      </Stack.Protected>
      {/* Pseudo (après Google), régimes, envies, amis à suivre. */}
      <Stack.Protected guard={signedIn && !onboarded}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      {/* Écran d'explication avant la demande de permission (au premier minuteur ou au premier tampon). */}
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="notifications-permission" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
      </Stack.Protected>
      {/* Bienvenue, inscription, connexion, mot de passe oublié. */}
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* Lien du mail « mot de passe oublié » : s'ouvre avec ou sans session sur le téléphone. */}
      <Stack.Screen name="reset-password" options={{ animation: "slide_from_right" }} />
      {/* Conditions et confidentialité, lisibles avec ou sans compte. */}
      <Stack.Screen name="legal/[doc]" options={{ animation: "slide_from_right" }} />
      {/* Catalogue du design system, réservé au dev (dev/_layout.tsx renvoie à l'accueil en production). */}
      <Stack.Screen name="dev" />
    </Stack>
  );
}
