import "@/theme/global.css";

import { Caveat_600SemiBold } from "@expo-google-fonts/caveat";
import { WorkSans_400Regular, WorkSans_500Medium, WorkSans_600SemiBold } from "@expo-google-fonts/work-sans";
import { YoungSerif_400Regular } from "@expo-google-fonts/young-serif";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import tokens from "../../../../docs/design/tokens.json";
import { useSession } from "@/lib/auth-client";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }));
  const [fontsLoaded] = useFonts({
    [tokens.font.family.display]: YoungSerif_400Regular,
    [tokens.font.family.body]: WorkSans_400Regular,
    [tokens.font.family.bodyMedium]: WorkSans_500Medium,
    [tokens.font.family.bodySemibold]: WorkSans_600SemiBold,
    [tokens.font.family.note]: Caveat_600SemiBold,
  });
  const { data: session, isPending } = useSession();
  const ready = fontsLoaded && !isPending;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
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
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
