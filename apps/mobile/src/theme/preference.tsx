import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { Appearance, Platform } from "react-native";

/** Réglage « Carnet de nuit » (docs/SPEC.md, écran 34) : suivre le téléphone, jour ou nuit forcés. */
export type ThemeChoice = "system" | "light" | "dark";
export const THEME_CHOICES: readonly ThemeChoice[] = ["system", "light", "dark"];

const STORAGE_KEY = "feuillete.theme";

/** ready : le réglage gardé sur le téléphone est lu (avant, on suivrait le téléphone et l'écran de chargement clignoterait). */
type Ctx = { choice: ThemeChoice; ready: boolean; setChoice: (choice: ThemeChoice) => void };

const ThemePreferenceContext = createContext<Ctx | null>(null);

const isChoice = (value: unknown): value is ThemeChoice => THEME_CHOICES.includes(value as ThemeChoice);

/**
 * Applique le choix au système (claviers, dialogues natifs, barre d'état) sur téléphone. Sur le web,
 * react-native-web n'a pas d'Appearance.setColorScheme : seul le thème de l'app change.
 */
function applyToSystem(choice: ThemeChoice) {
  if (Platform.OS === "web" || typeof Appearance.setColorScheme !== "function") return;
  Appearance.setColorScheme(choice === "system" ? "unspecified" : choice);
}

/**
 * Garde le réglage du thème sur le téléphone (AsyncStorage, pour l'appareil et non le compte : il vaut aussi
 * sur l'écran de bienvenue). ThemeProvider le lit pour choisir le schéma de toute l'app.
 */
export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>("system");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (alive && isChoice(stored)) {
          setChoiceState(stored);
          applyToSystem(stored);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      choice,
      ready,
      setChoice: (next) => {
        setChoiceState(next);
        applyToSystem(next);
        void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => undefined);
      },
    }),
    [choice, ready],
  );

  return <ThemePreferenceContext.Provider value={value}>{children}</ThemePreferenceContext.Provider>;
}

/** Le réglage courant et son modificateur ; hors fournisseur (tests, catalogue), on suit le téléphone. */
export function useThemePreference(): Ctx {
  return useContext(ThemePreferenceContext) ?? { choice: "system", ready: true, setChoice: () => undefined };
}
