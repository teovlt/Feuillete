import { redirectSystemPath, sharePathToRoute } from "@/app/+native-intent";

describe("liens entrants", () => {
  it("les liens web de partage ouvrent la fiche ou le profil", () => {
    expect(sharePathToRoute("https://feuillete.teovillet.fr/r/abc-123")).toBe("/recipe/abc-123");
    expect(sharePathToRoute("https://feuillete.teovillet.fr/u/lea.cuisine")).toBe("/user/lea.cuisine");
    expect(sharePathToRoute("/r/abc-123")).toBe("/recipe/abc-123");
  });

  it("les liens du schéma de l'app aussi", () => {
    expect(sharePathToRoute("feuillete://r/abc-123")).toBe("/recipe/abc-123");
    expect(sharePathToRoute("feuillete://u/lea.cuisine")).toBe("/user/lea.cuisine");
  });

  it("le reste passe tel quel", () => {
    for (const path of ["feuillete://recipe/abc", "/recipe/abc", "/", "https://feuillete.teovillet.fr/compte/supprimer", "/r/a/b", "/r/"]) {
      expect(redirectSystemPath({ path, initial: true })).toBe(path);
    }
  });
});
