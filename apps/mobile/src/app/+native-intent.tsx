/**
 * Liens entrants : les adresses web de partage ouvrent le bon écran de l'app.
 * `https://feuillete.teovillet.fr/r/<id>` (lien vérifié Android) et `feuillete://r/<id>` → fiche recette ;
 * `/u/<pseudo>` → profil. Le reste passe tel quel. `path` peut être une adresse complète ou un simple chemin.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return sharePathToRoute(path) ?? path;
  } catch {
    return path;
  }
}

/** Route de l'app pour un lien de partage, ou null si ce n'en est pas un. */
export function sharePathToRoute(path: string): string | null {
  const url = new URL(path, "feuillete://app");
  // Avec le schéma de l'app, le premier segment arrive comme « hôte » (feuillete://r/123 → hôte r).
  const web = url.protocol === "https:" || url.protocol === "http:";
  const full = web || url.host === "app" ? url.pathname : `/${url.host}${url.pathname}`;
  const [, kind, value, extra] = full.split("/");
  if (!value || extra) return null;
  if (kind === "r") return `/recipe/${encodeURIComponent(decodeURIComponent(value))}`;
  if (kind === "u") return `/user/${encodeURIComponent(decodeURIComponent(value))}`;
  return null;
}
