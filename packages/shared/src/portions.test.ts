import { describe, expect, it } from "vitest";

import { formatQuantity, scaleQuantity } from "./portions";

describe("scaleQuantity", () => {
  it("multiplie les masses en grammes à l'entier", () => {
    expect(scaleQuantity(250, "g", 4, 6)).toBe(375);
    expect(scaleQuantity(100, "g", 3, 2)).toBe(67);
  });

  it("arrondit les cuillères au quart", () => {
    expect(scaleQuantity(1, "tbsp", 4, 6)).toBe(1.5);
    expect(scaleQuantity(1, "tsp", 4, 3)).toBe(0.75);
    expect(scaleQuantity(1, "tsp", 6, 1)).toBe(0.25);
  });

  it("arrondit les pièces à l'entier supérieur", () => {
    expect(scaleQuantity(3, "piece", 4, 6)).toBe(5);
    expect(scaleQuantity(2, "clove", 4, 2)).toBe(1);
    expect(scaleQuantity(4, "piece", 4, 2)).toBe(2);
  });

  it("ne multiplie jamais « à volonté » ni une quantité absente", () => {
    expect(scaleQuantity(null, "to_taste", 4, 8)).toBeNull();
    expect(scaleQuantity(null, "g", 4, 8)).toBeNull();
  });

  it("garde au moins une pincée", () => {
    expect(scaleQuantity(1, "pinch", 4, 1)).toBe(1);
  });

  it("refuse un nombre de portions nul", () => {
    expect(() => scaleQuantity(100, "g", 0, 4)).toThrow(RangeError);
  });
});

describe("formatQuantity", () => {
  it("écrit les fractions courantes", () => {
    expect(formatQuantity(0.25)).toBe("¼");
    expect(formatQuantity(1.5)).toBe("1 ½");
    expect(formatQuantity(3)).toBe("3");
    expect(formatQuantity(2.4)).toBe("2,4");
  });
});
