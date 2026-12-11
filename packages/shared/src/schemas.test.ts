import { describe, expect, it } from "vitest";

import { ingredientLineSchema, signUpSchema, usernameSchema } from "./schemas";

describe("usernameSchema", () => {
  it("normalise en minuscules", () => {
    expect(usernameSchema.parse("Lea.Martin")).toBe("lea.martin");
  });

  it("refuse les caractères spéciaux et les bords en point", () => {
    expect(usernameSchema.safeParse("léa").success).toBe(false);
    expect(usernameSchema.safeParse(".lea").success).toBe(false);
    expect(usernameSchema.safeParse("le").success).toBe(false);
  });
});

describe("signUpSchema", () => {
  const valid = { name: "Léa", email: "Lea@Example.com ", username: "lea", password: "un-long-mot-de-passe", acceptTerms: true };

  it("accepte une inscription complète", () => {
    expect(signUpSchema.parse(valid).email).toBe("lea@example.com");
  });

  it("exige l'acceptation des conditions", () => {
    expect(signUpSchema.safeParse({ ...valid, acceptTerms: false }).success).toBe(false);
  });
});

describe("ingredientLineSchema", () => {
  it("refuse une quantité avec « à volonté »", () => {
    const line = { ingredientId: null, name: "sel", quantity: 2, unit: "to_taste", note: null, group: null };
    expect(ingredientLineSchema.safeParse(line).success).toBe(false);
    expect(ingredientLineSchema.safeParse({ ...line, quantity: null }).success).toBe(true);
  });
});
