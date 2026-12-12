import { Stack } from "expo-router";

/** Réglages (docs/SPEC.md, écrans 34 à 36) : la page principale et ses sous-pages, qui glissent depuis la droite. */
export default function SettingsLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: "slide_from_right" }} />;
}
