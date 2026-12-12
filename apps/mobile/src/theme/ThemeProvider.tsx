import { vars } from "nativewind";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, useColorScheme, View } from "react-native";

import { useThemePreference } from "./preference";
import { type ColorScheme, cssVariables, type Palette, palettes } from "./tokens";

type Theme = { scheme: ColorScheme; colors: Palette };

const ThemeContext = createContext<Theme | null>(null);

// Variables NativeWind précalculées : elles pilotent les classes de couleur (bg-paper, text-ink…) du sous-arbre.
const schemeVars = { light: vars(cssVariables("light")), dark: vars(cssVariables("dark")) };

/**
 * Fixe le schéma jour / « Carnet de nuit » d'un sous-arbre : les classes NativeWind (par variables CSS) et
 * les couleurs brutes de useTheme() (SVG, animations) suivent le même schéma. Sans `scheme`, on suit le
 * réglage « Carnet de nuit » (ThemePreferenceProvider), et par défaut le téléphone. Le catalogue de dev s'en
 * sert pour afficher un composant en jour et en nuit.
 */
export function ThemeProvider({ scheme, children }: { scheme?: ColorScheme; children: ReactNode }) {
  const system = useColorScheme() === "dark" ? "dark" : "light";
  const { choice } = useThemePreference();
  const active = scheme ?? (choice === "system" ? system : choice);
  const theme = useMemo(() => ({ scheme: active, colors: palettes[active] }), [active]);
  return (
    <ThemeContext.Provider value={theme}>
      <View style={[{ flex: 1 }, schemeVars[active]]}>{children}</View>
    </ThemeContext.Provider>
  );
}

/** Schéma et couleurs courants. Hors ThemeProvider (tests), on suit le téléphone. */
export function useTheme(): Theme {
  const fromContext = useContext(ThemeContext);
  const system = useColorScheme() === "dark" ? "dark" : "light";
  const { choice } = useThemePreference();
  const active = choice === "system" ? system : choice;
  return fromContext ?? { scheme: active, colors: palettes[active] };
}

/** Vrai si le téléphone demande de réduire les animations : on remplace alors les mouvements par un fondu. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled?.().then((value) => {
      if (alive) setReduced(value);
    });
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", setReduced);
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);
  return reduced;
}
