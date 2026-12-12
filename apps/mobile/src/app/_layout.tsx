import "@/theme/global.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ToastProvider } from "@/components/Toast";
import { useSession } from "@/lib/auth-client";
import { ThemeProvider, useAppFonts } from "@/theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }));
  // Young Serif, Work Sans et Caveat, chargées avec expo-font avant de masquer l'écran de lancement.
  const fontsLoaded = useAppFonts();
  const { data: session, isPending } = useSession();
  const ready = fontsLoaded && !isPending;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <StatusBar style="auto" />
            <Stack screenOptions={{ headerShown: false }}>
              {/* Écrans réservés aux utilisateurs connectés. */}
              <Stack.Protected guard={Boolean(session)}>
                <Stack.Screen name="(tabs)" />
              </Stack.Protected>
              {/* Bienvenue, connexion, inscription. */}
              <Stack.Protected guard={!session}>
                <Stack.Screen name="(auth)" />
              </Stack.Protected>
              {/* Catalogue du design system, réservé au dev (dev/_layout.tsx renvoie à l'accueil en production). */}
              <Stack.Screen name="dev" />
            </Stack>
          </ToastProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
