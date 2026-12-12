import { describe, expect, it } from "vitest";

import { ingredientKey, normalizeText, searchTerms } from "./text";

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
