import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Données d'un compte gardées sur le téléphone pour le hors-ligne (mon compte, recettes enregistrées).
 * Une clé par compte ; la déconnexion les efface toutes.
 */
const PREFIXES = { me: "feuillete.me.", savedRecipes: "feuillete.saved-recipes." } as const;

export function localKey(kind: keyof typeof PREFIXES, userId: string): string {
  return `${PREFIXES[kind]}${userId}`.replace(/[^\w.-]/g, "_");
}

/** Efface les copies hors ligne de tous les comptes (à la déconnexion). */
export async function forgetLocalData(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const prefixes = Object.values(PREFIXES);
    await AsyncStorage.multiRemove(keys.filter((k) => prefixes.some((p) => k.startsWith(p))));
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}
