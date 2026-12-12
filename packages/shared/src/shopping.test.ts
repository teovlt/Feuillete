import { describe, expect, it } from "vitest";

import { formatAmount, formatShoppingList, mergeAmounts, readableAmount } from "./shopping";

describe("mergeAmounts", () => {
  it("additionne la même unité", () => {
    expect(mergeAmounts({ quantity: 3, unit: "piece" }, { quantity: 3, unit: "piece" })).toEqual({ quantity: 6, unit: "piece" });
  });

  it("convertit les masses et les volumes", () => {
    expect(mergeAmounts({ quantity: 800, unit: "g" }, { quantity: 0.5, unit: "kg" })).toEqual({ quantity: 1.3, unit: "kg" });
    expect(mergeAmounts({ quantity: 20, unit: "cl" }, { quantity: 50, unit: "ml" })).toEqual({ quantity: 25, unit: "cl" });
    expect(mergeAmounts({ quantity: 75, unit: "cl" }, { quantity: 0.5, unit: "l" })).toEqual({ quantity: 1.25, unit: "l" });
  });

  it("garde deux lignes si les unités ne sont pas compatibles", () => {
    expect(mergeAmounts({ quantity: 3, unit: "clove" }, { quantity: 1, unit: "piece" })).toBeNull();
    expect(mergeAmounts({ quantity: 200, unit: "g" }, { quantity: 2, unit: "tbsp" })).toBeNull();
    expect(mergeAmounts({ quantity: 200, unit: "g" }, { quantity: null, unit: null })).toBeNull();
  });

  it("fusionne les « à volonté »", () => {
    expect(mergeAmounts({ quantity: null, unit: "to_taste" }, { quantity: null, unit: "to_taste" })).toEqual({
      quantity: null,
      unit: "to_taste",
    });
  });
});

describe("readableAmount", () => {
  it("choisit l'unité lisible", () => {
    expect(readableAmount(1500, "g")).toEqual({ quantity: 1.5, unit: "kg" });
    expect(readableAmount(0.2, "l")).toEqual({ quantity: 20, unit: "cl" });
    expect(readableAmount(15, "ml")).toEqual({ quantity: 15, unit: "ml" });
  });
});

describe("formatShoppingList", () => {
  it("regroupe par rayon dans l'ordre fixe et omet les articles cochés", () => {
    const text = formatShoppingList([
      { label: "Beurre", quantity: 250, unit: "g", aisle: "dairy", checked: false },
      { label: "Poireaux", quantity: 6, unit: "piece", aisle: "produce", checked: false },
      { label: "Ail", quantity: 3, unit: "clove", aisle: "produce", checked: false },
      { label: "Lait", quantity: 1, unit: "l", aisle: "dairy", checked: true },
      { label: "Sel", quantity: null, unit: "to_taste", aisle: "savory_grocery", checked: false },
    ]);
    expect(text).toBe(
      "Liste de courses\n\nFruits & légumes\n- Ail : 3 gousses\n- Poireaux : 6\n\nCrèmerie\n- Beurre : 250 g\n\nÉpicerie salée\n- Sel : à volonté",
    );
  });

  it("formate les quantités à la française", () => {
    expect(formatAmount({ quantity: 1.5, unit: "tbsp" })).toBe("1 ½ c. à soupe");
    expect(formatAmount({ quantity: 1, unit: "pinch" })).toBe("1 pincée");
  });
});
