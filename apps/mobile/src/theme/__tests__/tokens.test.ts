import { contrastRatio, cssVariables, palettes, touchTarget } from "..";

// Paires texte / fond réellement utilisées par les composants : elles doivent passer le niveau AA (4,5).
const TEXT_PAIRS = [
  ["ink", "paper"],
  ["ink", "card"],
  ["inkSoft", "paper"],
  ["inkSoft", "card"],
  ["tomato", "paper"],
  ["tomato", "card"],
  ["onTomato", "tomato"],
  ["onBasil", "basil"],
  ["basil", "card"],
  ["paper", "ink"],
] as const;

describe("jetons", () => {
  it.each(["light", "dark"] as const)("les contrastes du texte passent le niveau AA (%s)", (scheme) => {
    const c = palettes[scheme];
    for (const [fg, bg] of TEXT_PAIRS) {
      expect({ pair: `${fg} sur ${bg}`, ratio: contrastRatio(c[fg], c[bg]) >= 4.5 }).toEqual({ pair: `${fg} sur ${bg}`, ratio: true });
    }
  });

  it("calcule le contraste comme le WCAG", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
    expect(contrastRatio("#C23A22", "#F3EEE4")).toBeCloseTo(4.9, 0);
  });

  it("produit les variables NativeWind jour et nuit", () => {
    expect(cssVariables("light")["--color-ink"]).toBe("30 42 71");
    expect(cssVariables("dark")["--color-ink"]).toBe("243 238 228");
    // Les couleurs rgba (marge, voile) restent hors des classes : elles passent par useTheme().
    expect(cssVariables("light")["--color-margin"]).toBeUndefined();
  });

  it("impose des cibles tactiles de 48 dp", () => {
    expect(touchTarget).toBeGreaterThanOrEqual(48);
  });
});
