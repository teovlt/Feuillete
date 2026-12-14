import { DEFAULT_LOCALE, formatNumber, pickLocale, SUPPORTED_LOCALES, t, translate } from "@/lib/i18n";

describe("i18n", () => {
  it("prend la première langue du téléphone que l'app parle, sinon le français", () => {
    expect(pickLocale(["FR"])).toBe("fr");
    expect(pickLocale(["xx", null, "fr"])).toBe("fr");
    expect(pickLocale(["de", "ja"])).toBe(DEFAULT_LOCALE);
    expect(pickLocale([])).toBe(DEFAULT_LOCALE);
  });

  it("le français est la langue de référence", () => {
    expect(SUPPORTED_LOCALES).toContain("fr");
    expect(t("tabs.home")).toBe("Accueil");
  });

  it("remplace les valeurs nommées et laisse les autres en place", () => {
    expect(t("time.hoursAgo", { n: 3 })).toBe("il y a 3 h");
    expect(t("errors.http", {})).toBe("Erreur {status}");
    expect(translate("fr", "errors.http", { status: 503 })).toBe("Erreur 503");
  });

  it("écrit les nombres à la française", () => {
    expect(formatNumber(4.75, { minimumFractionDigits: 1, maximumFractionDigits: 1 })).toBe("4,8");
    expect(formatNumber(1280).replace(/\s/g, " ")).toBe("1 280");
  });
});
