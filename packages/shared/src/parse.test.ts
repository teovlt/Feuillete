import { describe, expect, it } from "vitest";

import { detectTimer, parseIngredientLine } from "./parse";

describe("parseIngredientLine", () => {
  it.each([
    ["200 g de farine", { quantity: 200, unit: "g", name: "farine", note: null }],
    ["200g farine", { quantity: 200, unit: "g", name: "farine", note: null }],
    ["2 œufs", { quantity: 2, unit: "piece", name: "œufs", note: null }],
    ["1 ½ c. à soupe d'huile d'olive (vierge)", { quantity: 1.5, unit: "tbsp", name: "huile d'olive", note: "vierge" }],
    ["1/2 citron", { quantity: 0.5, unit: "piece", name: "citron", note: null }],
    ["1,5 l de lait", { quantity: 1.5, unit: "l", name: "lait", note: null }],
    ["3 gousses d'ail, écrasées", { quantity: 3, unit: "clove", name: "ail", note: "écrasées" }],
    ["1 pincée de sel", { quantity: 1, unit: "pinch", name: "sel", note: null }],
    ["sel à volonté", { quantity: null, unit: "to_taste", name: "sel", note: null }],
    ["2 cs de sucre", { quantity: 2, unit: "tbsp", name: "sucre", note: null }],
    ["1 c. à café de cumin", { quantity: 1, unit: "tsp", name: "cumin", note: null }],
    ["½ c. à café de levure chimique", { quantity: 0.5, unit: "tsp", name: "levure chimique", note: null }],
    ["2 cuillères à soupe de miel", { quantity: 2, unit: "tbsp", name: "miel", note: null }],
    ["1 càc de cannelle", { quantity: 1, unit: "tsp", name: "cannelle", note: null }],
    ["25 cl de crème liquide", { quantity: 25, unit: "cl", name: "crème liquide", note: null }],
    ["1 kg de pommes de terre", { quantity: 1, unit: "kg", name: "pommes de terre", note: null }],
    ["4 tranches de jambon", { quantity: 4, unit: "slice", name: "jambon", note: null }],
    ["persil", { quantity: null, unit: null, name: "persil", note: null }],
    ["lardons fumés", { quantity: null, unit: null, name: "lardons fumés", note: null }],
  ])("« %s »", (input, expected) => {
    expect(parseIngredientLine(input)).toEqual(expected);
  });

  it("ne prend pas un mot commençant par une lettre d'unité pour une unité", () => {
    expect(parseIngredientLine("ail")).toMatchObject({ unit: null, name: "ail" });
    expect(parseIngredientLine("2 litchis")).toMatchObject({ quantity: 2, unit: "piece", name: "litchis" });
    expect(parseIngredientLine("3 gros oignons")).toMatchObject({ quantity: 3, unit: "piece", name: "gros oignons" });
  });
});

describe("detectTimer", () => {
  it.each([
    ["Enfourner 25 min à 180 °C.", 1500],
    ["Laisser mijoter 1 h 30 à feu doux.", 5400],
    ["Cuire 1h15.", 4500],
    ["Cuire 10 à 15 minutes.", 600],
    ["Laisser reposer 2 heures au frais.", 7200],
    ["Fouetter 30 secondes.", 30],
    ["Préchauffer le four à 200 °C.", null],
    ["Ajouter 2 hachis et 3 sachets.", null],
    ["Cuire 8 min puis laisser reposer 1 h.", 480],
  ])("« %s »", (input, expected) => {
    expect(detectTimer(input)).toBe(expected);
  });
});
