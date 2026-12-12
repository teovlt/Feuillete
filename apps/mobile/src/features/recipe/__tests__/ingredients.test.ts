import { groupIngredients, ingredientsForStep, parseServings, scaleIngredients } from "@/features/recipe/ingredients";
import { formatSeason } from "@/lib/format";
import { recipeDetail } from "@/test/recipe";

const { ingredients, steps } = recipeDetail();

describe("portions", () => {
  it("recalcule les quantités avec les règles partagées (pièces à l'entier supérieur, « à volonté » jamais multiplié)", () => {
    const forTwo = scaleIngredients(ingredients, 4, 2);
    expect(forTwo.map((i) => [i.name, i.quantity])).toEqual([
      ["poireaux", 2],
      ["beurre", 15],
      ["crème fraîche", 10],
      ["sel", null],
      ["gruyère râpé", 40],
    ]);
    expect(scaleIngredients(ingredients, 4, 6)[0]?.quantity).toBe(5);
    expect(scaleIngredients(ingredients, 4, 4)).toBe(ingredients);
  });

  it("lit les portions d'une adresse, sinon celles de la recette", () => {
    expect(parseServings("2", 4)).toBe(2);
    expect(parseServings(["6"], 4)).toBe(6);
    expect(parseServings("0", 4)).toBe(4);
    expect(parseServings("abc", 4)).toBe(4);
    expect(parseServings("999", 4)).toBe(4);
    expect(parseServings(undefined, 4)).toBe(4);
  });
});

describe("groupes d'ingrédients", () => {
  it("met les lignes sans groupe d'abord, puis chaque groupe dans l'ordre de la recette", () => {
    const groups = groupIngredients(ingredients);
    expect(groups.map((g) => [g.label, g.items.length])).toEqual([
      [null, 4],
      ["Pour le dessus", 1],
    ]);
  });
});

describe("ingrédients d'une étape", () => {
  const names = (i: number) => ingredientsForStep(steps[i]!, ingredients).map((x) => x.name);

  it("retrouve ceux que le texte cite, sans accents ni pluriel, par leur mot principal", () => {
    expect(names(0)).toEqual(["poireaux", "beurre", "sel"]);
    expect(names(1)).toEqual(["crème fraîche"]);
    expect(names(2)).toEqual(["gruyère râpé"]);
  });

  it("ne confond pas un mot qui en contient un autre", () => {
    const text = { text: "Ajoute le selleri et les poireaux émincés." };
    expect(ingredientsForStep(text, ingredients).map((x) => x.name)).toEqual(["poireaux"]);
  });
});

describe("saison", () => {
  it("écrit les mois en plages, à cheval sur l'année", () => {
    expect(formatSeason([10, 11, 12, 1, 2, 3])).toBe("oct. à mars");
    expect(formatSeason([6, 7, 9])).toBe("juin à juil., sept.");
    expect(formatSeason([5])).toBe("mai");
    expect(formatSeason([])).toBeNull();
    expect(formatSeason([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBeNull();
  });
});
