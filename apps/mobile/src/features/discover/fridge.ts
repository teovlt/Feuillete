import { type FridgeResult } from "@feuillete/shared";

type Match = FridgeResult["items"][number];

/**
 * Étiquette d'un résultat du frigo (docs/SPEC.md §8) : « Tu as tout », « Il manque : X », « Il manque n
 * ingrédients » (3 au plus). Le lecteur d'écran entend aussi le nom des ingrédients manquants.
 */
export function missingLabel(m: Pick<Match, "missingCount" | "missing">): { text: string; spoken: string } {
  if (m.missingCount === 0) return { text: "Tu as tout", spoken: "tu as tout" };
  if (m.missingCount === 1) {
    const what = m.missing[0] ?? "1 ingrédient";
    return { text: `Il manque : ${what}`, spoken: `il manque : ${what}` };
  }
  const list = m.missing.length ? ` : ${m.missing.join(", ")}` : "";
  return { text: `Il manque ${m.missingCount} ingrédients`, spoken: `il manque ${m.missingCount} ingrédients${list}` };
}
