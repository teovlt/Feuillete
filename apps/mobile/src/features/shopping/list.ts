import { AISLE_LABELS, AISLES, type ShoppingItem, type ShoppingList } from "@feuillete/shared";

import { type AddRecipeInput } from "./api";
import { locale } from "@/lib/i18n";

/**
 * Un changement fait sur le téléphone, appliqué tout de suite à l'écran (optimiste) et envoyé au serveur dans
 * l'ordre, dès qu'il y a du réseau. Tous se rejouent sans dégât (PATCH d'une valeur, POST avec l'identifiant
 * choisi par l'app, DELETE idempotents), sauf `addRecipe` qui n'est envoyé qu'une fois réussi ou abandonné.
 */
export type ShoppingOp =
  | { kind: "check"; id: string; checked: boolean }
  | { kind: "add"; item: ShoppingItem }
  | { kind: "remove"; id: string }
  | { kind: "clear"; scope: "checked" | "all" }
  | { kind: "removeRecipe"; recipeId: string }
  | { kind: "addRecipe"; input: AddRecipeInput };

export const EMPTY_LIST: ShoppingList = { aisles: [], total: 0, checked: 0 };

export const flatItems = (list: ShoppingList): ShoppingItem[] => list.aisles.flatMap((a) => a.items);

/** Range des articles comme le serveur : rayons dans l'ordre fixe du MVP, non cochés d'abord, puis par nom. */
export function toList(items: ShoppingItem[]): ShoppingList {
  const sorted = [...items].sort((a, b) => Number(a.checked) - Number(b.checked) || a.label.localeCompare(b.label, locale));
  return {
    aisles: AISLES.map((aisle) => ({ aisle, label: AISLE_LABELS[aisle], items: sorted.filter((i) => i.aisle === aisle) })).filter(
      (a) => a.items.length,
    ),
    total: items.length,
    checked: items.filter((i) => i.checked).length,
  };
}

/** Ce que l'écran montre en attendant la réponse du serveur. */
export function applyOp(items: ShoppingItem[], op: ShoppingOp): ShoppingItem[] {
  switch (op.kind) {
    case "check":
      return items.map((i) => (i.id === op.id ? { ...i, checked: op.checked } : i));
    case "add":
      return items.some((i) => i.id === op.item.id) ? items : [...items, op.item];
    case "remove":
      return items.filter((i) => i.id !== op.id);
    case "clear":
      return op.scope === "all" ? [] : items.filter((i) => !i.checked);
    case "removeRecipe":
      // Les articles qui ne viennent que de cette recette disparaissent ; la part retirée des articles fusionnés
      // n'est connue que du serveur, qui corrige la quantité à la synchronisation.
      return items.flatMap((i) => {
        if (!i.sources.some((s) => s.recipeId === op.recipeId)) return [i];
        const others = i.sources.filter((s) => s.recipeId !== op.recipeId);
        return others.length ? [{ ...i, sources: others }] : [];
      });
    case "addRecipe":
      // La fusion des quantités se fait côté serveur : rien à montrer avant sa réponse.
      return items;
  }
}

export function applyOps(list: ShoppingList, ops: ShoppingOp[]): ShoppingList {
  return ops.length ? toList(ops.reduce(applyOp, flatItems(list))) : list;
}

/** Remplace (ou ajoute) un article dans la liste connue du serveur. */
export function upsertItem(list: ShoppingList, item: ShoppingItem): ShoppingList {
  const items = flatItems(list);
  return toList(items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item]);
}

export function withoutItem(list: ShoppingList, id: string): ShoppingList {
  return toList(flatItems(list).filter((i) => i.id !== id));
}

export type ListRecipe = { recipeId: string; title: string; itemCount: number };

/** Les recettes d'où viennent les articles (puces « Gratin · Quiche »), dans l'ordre où elles apparaissent. */
export function recipesOf(list: ShoppingList): ListRecipe[] {
  const byId = new Map<string, ListRecipe>();
  for (const item of flatItems(list)) {
    for (const s of item.sources) {
      // Une recette devenue invisible (supprimée, rendue privée) n'a plus de titre : pas de puce.
      if (!s.title) continue;
      const entry = byId.get(s.recipeId) ?? { recipeId: s.recipeId, title: s.title, itemCount: 0 };
      if (!item.sources.slice(0, item.sources.indexOf(s)).some((o) => o.recipeId === s.recipeId)) entry.itemCount += 1;
      byId.set(s.recipeId, entry);
    }
  }
  return [...byId.values()];
}

/** Identifiant UUID v4 choisi par l'app : un article ajouté hors ligne n'est jamais créé deux fois. */
export function newId(): string {
  const bytes = new Uint8Array(16);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
