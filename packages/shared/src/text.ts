/**
 * Normalisation de texte pour la recherche et le rapprochement d'ingrédients :
 * minuscules, sans accents ni ligatures, espaces réduits. « Crème Fraîche » → « creme fraiche ».
 */
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[’']/g, "'")
    .replace(/[^\p{L}\p{N}' ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Clé de rapprochement d'un ingrédient : texte normalisé et chaque mot mis au singulier de façon naïve
 * (« Œufs » et « oeuf » → « oeuf », « pommes de terre » → « pomme de terre »). Appliquée des deux côtés,
 * elle n'a pas besoin d'être grammaticalement juste, seulement stable.
 */
export function ingredientKey(value: string): string {
  return normalizeText(value)
    .split(" ")
    .map((word) => (word.length > 3 && /[sx]$/.test(word) ? word.slice(0, -1) : word))
    .join(" ");
}

/**
 * L'ingrédient fait partie de ce que la personne a toujours chez elle (sel, huile…) : laissé de côté des courses.
 * « huile d'olive » est couverte par « huile », « sel fin » par « sel ».
 */
export function isPantryStaple(name: string, staples: readonly string[]): boolean {
  const key = ingredientKey(name);
  return staples.some((staple) => {
    const s = ingredientKey(staple);
    return s.length > 0 && (key === s || key.startsWith(`${s} `));
  });
}

const STOP_WORDS = new Set([
  "de",
  "du",
  "des",
  "la",
  "le",
  "les",
  "au",
  "aux",
  "et",
  "en",
  "un",
  "une",
  "d",
  "l",
  "a",
  "avec",
  "sans",
  "pour",
]);

/** Découpe une saisie de recherche en mots normalisés utiles (2 lettres minimum, sans mots vides, 8 mots maximum). */
export function searchTerms(query: string): string[] {
  return [...new Set(normalizeText(query).replace(/'/g, " ").split(" "))].filter((w) => w.length >= 2 && !STOP_WORDS.has(w)).slice(0, 8);
}
