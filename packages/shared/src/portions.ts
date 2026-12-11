import { UNIT_FAMILY, type Unit } from "./constants";

/**
 * Recalcule une quantité pour un nouveau nombre de portions (docs/SPEC.md §8, « Portions ») :
 * - cuillères : arrondi au quart ;
 * - pièces, gousses, tranches… : arrondi à l'entier supérieur ;
 * - pincées : arrondi à l'entier, au moins 1 ;
 * - « à volonté » et quantités absentes : jamais multipliées ;
 * - masses et volumes : précision adaptée à l'unité.
 */
export function scaleQuantity(quantity: number | null, unit: Unit | null, fromServings: number, toServings: number): number | null {
  if (quantity === null || unit === "to_taste") return quantity;
  if (!(fromServings > 0) || !(toServings > 0)) throw new RangeError("Le nombre de portions doit être positif.");
  const raw = (quantity * toServings) / fromServings;
  if (unit === null) return roundTo(raw, 0.25);

  switch (UNIT_FAMILY[unit]) {
    case "spoon":
      return Math.max(0.25, roundTo(raw, 0.25));
    case "count":
      return Math.ceil(raw - 1e-9);
    case "pinch":
      return Math.max(1, Math.round(raw));
    case "mass":
    case "volume":
      return unit === "g" || unit === "ml" ? Math.max(1, Math.round(raw)) : roundTo(raw, 0.05);
    default:
      return raw;
  }
}

function roundTo(value: number, step: number): number {
  return Math.round(Math.round(value / step) * step * 100) / 100;
}

/** Affiche une quantité à la française : 0,25 → « ¼ », 1,5 → « 1 ½ », 2,4 → « 2,4 ». */
export function formatQuantity(value: number): string {
  const whole = Math.floor(value);
  const fraction = Math.round((value - whole) * 100) / 100;
  const glyph: Record<number, string> = { 0.25: "¼", 0.5: "½", 0.75: "¾" };
  if (fraction === 0) return String(whole);
  const g = glyph[fraction];
  if (g) return whole === 0 ? g : `${whole} ${g}`;
  return String(value).replace(".", ",");
}
