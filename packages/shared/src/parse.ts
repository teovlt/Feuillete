import { type Unit } from "./constants";

export type ParsedIngredientLine = {
  quantity: number | null;
  unit: Unit | null;
  name: string;
  note: string | null;
};

/** Écritures courantes des unités, de la plus longue à la plus courte pour que la première trouvée gagne. */
// \b ne connaît que l'ASCII (« café » finit par un « é ») : on vérifie plutôt qu'aucune lettre ne suit.
const END = String.raw`(?![\p{L}\p{N}])`;
const unit = (source: string): RegExp => new RegExp(`^(?:${source})${END}\\.?`, "iu");

const UNIT_ALIASES: [RegExp, Unit][] = [
  [unit(String.raw`(?:cuill[eè]res?|cuil\.?|c\.?)\s*(?:à|a)\s*(?:caf[eé]|c\.?)`), "tsp"],
  [unit(String.raw`(?:cuill[eè]res?|cuil\.?|c\.?)\s*(?:à|a)\s*(?:soupe|s\.?)`), "tbsp"],
  [unit(String.raw`c\.?\s?(?:à|a)\.?\s?c`), "tsp"],
  [unit(String.raw`c\.?\s?(?:à|a)\.?\s?s`), "tbsp"],
  [unit("càc|cac|cc|tsp"), "tsp"],
  [unit("càs|cas|cs|tbsp"), "tbsp"],
  [unit("kilogrammes?|kilos?|kg"), "kg"],
  [unit("grammes?|gr|g"), "g"],
  [unit("millilitres?|ml"), "ml"],
  [unit("centilitres?|cl"), "cl"],
  [unit("litres?|l"), "l"],
  [unit("pinc[ée]es?"), "pinch"],
  [unit("gousses?"), "clove"],
  [unit("tranches?"), "slice"],
  [unit("bottes?"), "bunch"],
  [unit("sachets?"), "sachet"],
  [unit("pi[eè]ces?"), "piece"],
];

const UNICODE_FRACTIONS: Record<string, number> = { "¼": 0.25, "½": 0.5, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };

/** « 1 1/2 », « 1/2 » d'abord, puis « 1,5 », « 1 ½ », « ½ ». */
const FRACTION = /^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)/;
const QUANTITY = /^(\d+(?:[.,]\d+)?)?\s*([¼½¾⅓⅔])?/;

/**
 * Analyse une ligne d'ingrédient saisie librement (docs/SPEC.md, parcours P4) :
 * « 200 g de farine » → 200 g · farine ; « 2 œufs » → 2 pièces · œufs ; « sel à volonté » → à volonté · sel ;
 * « 1 ½ c. à soupe d'huile d'olive (vierge) » → 1,5 c. à soupe · huile d'olive · vierge.
 */
export function parseIngredientLine(input: string): ParsedIngredientLine {
  let rest = input.trim().replace(/\s+/g, " ");
  let note: string | null = null;

  const paren = /\(([^)]*)\)/.exec(rest);
  if (paren) {
    note = paren[1]!.trim() || null;
    rest = (rest.slice(0, paren.index) + rest.slice(paren.index + paren[0].length)).trim();
  }

  let toTaste = false;
  const tasteMatch = /,?\s*(?:à|a) volont[ée]\s*$|^(?:à|a) volont[ée],?\s*/i.exec(rest);
  if (tasteMatch) {
    toTaste = true;
    rest = (rest.slice(0, tasteMatch.index) + rest.slice(tasteMatch.index + tasteMatch[0].length)).trim();
  }

  let quantity: number | null = null;
  const f = FRACTION.exec(rest);
  const q = f ?? QUANTITY.exec(rest);
  if (q && q[0].trim()) {
    const value = f
      ? Number(f[1] ?? 0) + (Number(f[3]) ? Number(f[2]) / Number(f[3]) : 0)
      : (q[1] ? Number(q[1].replace(",", ".")) : 0) + (q[2] ? UNICODE_FRACTIONS[q[2]]! : 0);
    quantity = Math.round(value * 1000) / 1000 || null;
    rest = rest.slice(q[0].length).trim();
  }

  let unit: Unit | null = null;
  for (const [pattern, u] of UNIT_ALIASES) {
    const m = pattern.exec(rest);
    // Une lettre seule (g, l, c) n'est une unité que si une quantité la précède : « l'ail » n'est pas un litre.
    if (m && (quantity !== null || m[0].length > 2)) {
      unit = u;
      rest = rest.slice(m[0].length).trim();
      break;
    }
  }
  if (unit !== null || quantity !== null) rest = rest.replace(/^(?:de |d['’]|des |du )/i, "").trim();

  if (note === null) {
    const comma = rest.indexOf(",");
    if (comma > 0) {
      note = rest.slice(comma + 1).trim() || null;
      rest = rest.slice(0, comma).trim();
    }
  }

  if (toTaste) return { quantity: null, unit: "to_taste", name: rest, note };
  if (quantity !== null && unit === null) unit = "piece";
  return { quantity, unit, name: rest, note };
}

/**
 * Détecte la première durée d'une étape pour proposer un minuteur : « cuire 10 min » → 600,
 * « 1 h 30 » → 5400, « 10 à 15 minutes » → 600 (la borne basse : on vérifie la cuisson plus tôt plutôt que trop tard).
 */
export function detectTimer(text: string): number | null {
  const t = text.toLowerCase();
  const hours = /(\d+(?:[.,]\d+)?)\s*(?:h|heures?)(?:\s*(\d{1,2})(?!\s*(?:°|degr)))?\b/.exec(t);
  const minutes = /(\d+)(?:\s*(?:à|a|-|ou)\s*\d+)?\s*(?:min(?:utes?)?|mn)\b/.exec(t);
  const seconds = /(\d+)(?:\s*(?:à|a|-|ou)\s*\d+)?\s*(?:s|sec(?:ondes?)?)\b/.exec(t);

  const candidates: { index: number; value: number }[] = [];
  if (hours) {
    const h = Number(hours[1]!.replace(",", "."));
    candidates.push({ index: hours.index, value: Math.round(h * 3600 + (hours[2] ? Number(hours[2]) * 60 : 0)) });
  }
  if (minutes) candidates.push({ index: minutes.index, value: Number(minutes[1]) * 60 });
  if (seconds) candidates.push({ index: seconds.index, value: Number(seconds[1]) });

  const first = candidates.filter((c) => c.value > 0 && c.value <= 86400).sort((a, b) => a.index - b.index)[0];
  return first ? first.value : null;
}
