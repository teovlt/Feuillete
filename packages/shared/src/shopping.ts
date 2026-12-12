import { AISLE_LABELS, AISLES, type Aisle, UNIT_FAMILY, UNIT_LABELS, UNIT_TO_BASE, type Unit } from "./constants";
import { formatQuantity } from "./portions";

export type Amount = { quantity: number | null; unit: Unit | null };

/**
 * Additionne deux quantités d'un même ingrédient (docs/SPEC.md §8, « Courses ») :
 * - même unité : on additionne ;
 * - masses (g, kg) ou volumes (ml, cl, l) : conversion puis unité lisible (1 200 g → 1,2 kg) ;
 * - « à volonté » avec « à volonté » : une seule ligne ;
 * - sinon (3 gousses + 1 pièce, 200 g + 2 c. à soupe) : incompatible, renvoie null et deux lignes restent.
 */
export function mergeAmounts(a: Amount, b: Amount): Amount | null {
  if (a.unit === "to_taste" && b.unit === "to_taste") return { quantity: null, unit: "to_taste" };
  if (a.quantity === null && b.quantity === null && a.unit === b.unit) return { quantity: null, unit: a.unit };
  if (a.quantity === null || b.quantity === null || a.unit === null || b.unit === null) return null;
  if (a.unit === b.unit) return readableAmount(a.quantity + b.quantity, a.unit);

  const family = UNIT_FAMILY[a.unit];
  if (family !== UNIT_FAMILY[b.unit] || (family !== "mass" && family !== "volume")) return null;
  const base = a.quantity * UNIT_TO_BASE[a.unit]! + b.quantity * UNIT_TO_BASE[b.unit]!;
  return readableAmount(base, family === "mass" ? "g" : "ml");
}

/** Choisit l'unité la plus lisible pour une masse ou un volume : 1 500 g → 1,5 kg, 250 cl → 2,5 l, 0,2 l → 20 cl. */
export function readableAmount(quantity: number, unit: Unit): Amount {
  const family = UNIT_FAMILY[unit];
  if (family !== "mass" && family !== "volume") return { quantity: round(quantity), unit };
  const base = quantity * UNIT_TO_BASE[unit]!;
  if (family === "mass") return base >= 1000 ? { quantity: round(base / 1000), unit: "kg" } : { quantity: round(base), unit: "g" };
  if (base >= 1000) return { quantity: round(base / 1000), unit: "l" };
  if (base >= 100 && base % 10 === 0) return { quantity: round(base / 10), unit: "cl" };
  return { quantity: round(base), unit: "ml" };
}

const round = (v: number) => Math.round(v * 100) / 100;

/** « 200 g », « 3 gousses », « à volonté », « 2 » (pièces) ou « » si rien n'est précisé. */
export function formatAmount({ quantity, unit }: Amount): string {
  if (unit === "to_taste") return UNIT_LABELS.to_taste.one;
  if (quantity === null) return "";
  const q = formatQuantity(quantity);
  if (unit === null) return q;
  const label = quantity > 1 ? UNIT_LABELS[unit].many : UNIT_LABELS[unit].one;
  return label ? `${q} ${label}` : q;
}

export type ShoppingLine = Amount & { label: string; aisle: Aisle; checked: boolean };

/** Liste de courses en texte, par rayon, pour la partager par SMS ou messagerie (les articles cochés sont omis). */
export function formatShoppingList(items: ShoppingLine[], title = "Liste de courses"): string {
  const sections = AISLES.map((aisle) => {
    const lines = items
      .filter((i) => i.aisle === aisle && !i.checked)
      .sort((a, b) => a.label.localeCompare(b.label, "fr"))
      .map((i) => {
        const amount = formatAmount(i);
        return `- ${amount ? `${i.label} : ${amount}` : i.label}`;
      });
    return lines.length ? `${AISLE_LABELS[aisle]}\n${lines.join("\n")}` : null;
  }).filter(Boolean);
  return [title, ...sections].join("\n\n");
}
