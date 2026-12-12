import { Caveat_600SemiBold } from "@expo-google-fonts/caveat";
import { WorkSans_400Regular, WorkSans_500Medium, WorkSans_600SemiBold } from "@expo-google-fonts/work-sans";
import { YoungSerif_400Regular } from "@expo-google-fonts/young-serif";
import { useFonts } from "expo-font";

import { fonts } from "./tokens";

/** Les trois polices de la DA (licence OFL), enregistrées sous les noms des jetons (font-display, font-body…). */
export const fontAssets = {
  [fonts.display]: YoungSerif_400Regular,
  [fonts.body]: WorkSans_400Regular,
  [fonts.bodyMedium]: WorkSans_500Medium,
  [fonts.bodySemibold]: WorkSans_600SemiBold,
  [fonts.note]: Caveat_600SemiBold,
};

/** Charge les polices avec expo-font ; renvoie vrai quand elles sont prêtes (ou en échec, pour ne pas bloquer l'app). */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts(fontAssets);
  return loaded || error != null;
}
