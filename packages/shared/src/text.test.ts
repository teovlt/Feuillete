import { describe, expect, it } from "vitest";

import { ingredientKey, isPantryStaple, normalizeText, searchTerms } from "./text";

describe("normalizeText", () => {
  it("retire accents, ligatures et ponctuation", () => {
    expect(normalizeText("  Crème Fraîche ! ")).toBe("creme fraiche");
    expect(normalizeText("Bœuf bourguignon")).toBe("boeuf bourguignon");
  });
});

describe("ingredientKey", () => {
  it("rapproche singulier et pluriel", () => {
    expect(ingredientKey("Œufs")).toBe(ingredientKey("oeuf"));
    expect(ingredientKey("Pommes de terre")).toBe(ingredientKey("pomme de terre"));
    expect(ingredientKey("poireaux")).toBe(ingredientKey("poireau"));
  });
});

describe("searchTerms", () => {
  it("garde les mots utiles, sans doublon ni caractère spécial", () => {
    expect(searchTerms("Gratin (.*) de poireaux gratin")).toEqual(["gratin", "poireaux"]);
    expect(searchTerms("pâte d'amande")).toEqual(["pate", "amande"]);
  });
});

describe("isPantryStaple", () => {
  const staples = ["sel", "poivre", "huile"];
  it("reconnaît l'ingrédient de base et ses variantes", () => {
    expect(isPantryStaple("sel", staples)).toBe(true);
    expect(isPantryStaple("Sel fin", staples)).toBe(true);
    expect(isPantryStaple("huile d'olive", staples)).toBe(true);
    expect(isPantryStaple("Poivres", staples)).toBe(true);
  });
  it("ne prend pas un ingrédient qui commence seulement pareil", () => {
    expect(isPantryStaple("selle d'agneau", staples)).toBe(false);
    expect(isPantryStaple("poireaux", staples)).toBe(false);
    expect(isPantryStaple("sel", [])).toBe(false);
    expect(isPantryStaple("sel", [" "])).toBe(false);
  });
});
