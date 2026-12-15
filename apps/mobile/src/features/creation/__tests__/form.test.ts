import { parseIngredientLine, type RecipeDetail } from "@feuillete/shared";

import {
  analyseLine,
  applySuggestion,
  emptyLine,
  emptyStep,
  firstErrorStep,
  formFromDetail,
  isBlank,
  lineText,
  move,
  newId,
  newRecipeForm,
  restoreForm,
  serverErrors,
  splitPastedLines,
  stepTimer,
  toPayload,
  validateForPublish,
} from "@/features/creation/form";
import { ApiError } from "@/lib/api";
import { completeForm, FLOUR_ID } from "@/test/creation";

jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }), authClient: {} }));

describe("ingrédients saisis librement", () => {
  it("analyse la ligne en quantité, unité, ingrédient et précision", () => {
    expect(analyseLine("200 g de farine")).toEqual({ parsed: { quantity: 200, unit: "g", name: "farine", note: null }, problem: null });
    expect(analyseLine("sel à volonté").parsed).toEqual({ quantity: null, unit: "to_taste", name: "sel", note: null });
  });

  it("signale une ligne sans ingrédient ou trop grande", () => {
    expect(analyseLine("200 g").problem).toBe("Il manque l'ingrédient : « 200 g de farine ».");
    expect(analyseLine("200000 g de farine").problem).toBe("Quantité trop grande.");
    expect(analyseLine("   ").problem).toBeNull();
  });

  it("remet une ligne en texte que l'analyse relit à l'identique", () => {
    const lines = [
      "200 g de farine",
      "2 œufs",
      "1 ½ c. à soupe d'huile d'olive (vierge)",
      "sel à volonté",
      "1 pincée de sel",
      "3 gousses d'ail, hachées",
      "1 kg de pommes",
    ];
    for (const input of lines) {
      const parsed = parseIngredientLine(input);
      expect(parseIngredientLine(lineText(parsed))).toEqual(parsed);
    }
    expect(lineText({ quantity: null, unit: "pinch", name: "sel", note: null })).toBe("pincée sel");
  });

  it("une suggestion choisie remplace le nom et reste liée tant que le nom ne change pas", () => {
    const line = applySuggestion(emptyLine("200 g de farin"), { id: FLOUR_ID, name: "Farine" });
    expect(line.text).toBe("200 g farine");
    expect(toPayload(completeForm({ ingredients: [line] })).body.ingredients[0]).toMatchObject({
      ingredientId: FLOUR_ID,
      name: "farine",
      quantity: 200,
      unit: "g",
    });
    const edited = { ...line, text: "200 g de sucre" };
    expect(toPayload(completeForm({ ingredients: [edited] })).body.ingredients[0]!.ingredientId).toBeNull();
  });

  it("la saisie rapide découpe les lignes collées et reconnaît les groupes", () => {
    const entries = splitPastedLines("Pour la pâte :\n- 250 g de farine\n\n• 125 g de beurre\nGarniture:\n4 pommes");
    expect(entries.map((e) => (e.kind === "group" ? `#${e.label}` : e.text))).toEqual([
      "#Pour la pâte",
      "250 g de farine",
      "125 g de beurre",
      "#Garniture",
      "4 pommes",
    ]);
  });
});

describe("étapes", () => {
  it("détecte le minuteur dans le texte, sauf s'il est ajusté ou retiré", () => {
    expect(stepTimer({ text: "Cuire 10 min", timer: "auto", timerSeconds: null })).toBe(600);
    expect(stepTimer({ text: "Cuire 10 min", timer: "manual", timerSeconds: 900 })).toBe(900);
    expect(stepTimer({ text: "Cuire 10 min", timer: "off", timerSeconds: null })).toBeNull();
  });

  it("réordonne une liste sans sortir des bornes", () => {
    expect(move(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(move(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  });
});

describe("envoi au serveur", () => {
  it("rattache les groupes aux lignes, ignore les lignes vides ou incomplètes et les photos en cours d'envoi", () => {
    const form = completeForm({
      ingredients: [
        { kind: "group", id: newId(), label: "pour la pâte" },
        emptyLine("250 g de farine"),
        emptyLine(""),
        emptyLine("200 g"),
        { kind: "group", id: newId(), label: "" },
        { ...emptyLine("4 pommes"), isMain: true },
      ],
      steps: [emptyStep("Cuire 10 min"), emptyStep("  ")],
      photos: [
        {
          id: "p1",
          uri: "file:///a.jpg",
          key: "u/me/00000000-0000-4000-8000-000000000001.webp",
          url: "x",
          status: "done",
          progress: 1,
          error: null,
        },
        { id: "p2", uri: "file:///b.jpg", key: null, url: null, status: "uploading", progress: 0.4, error: null },
      ],
    });
    const { body, lineIds, stepIds } = toPayload(form);
    expect(body.ingredients.map((l) => [l.name, l.group, l.isMain])).toEqual([
      ["farine", "pour la pâte", false],
      ["pommes", null, true],
    ]);
    expect(lineIds).toHaveLength(2);
    expect(body.steps).toEqual([{ text: "Cuire 10 min", timerSeconds: 600, photoKey: null }]);
    expect(stepIds).toEqual([form.steps[0]!.id]);
    expect(body.photos).toEqual(["u/me/00000000-0000-4000-8000-000000000001.webp"]);
    expect(body).toMatchObject({ prepMinutes: 20, cookMinutes: 35, tip: null });
  });

  it("un formulaire vide ne mérite pas de brouillon", () => {
    expect(isBlank(newRecipeForm())).toBe(true);
    expect(isBlank({ ...newRecipeForm(), title: "T" })).toBe(false);
  });
});

describe("validation avant publication", () => {
  it("une recette complète passe", () => {
    expect(validateForPublish(completeForm())).toEqual({});
  });

  it("rattache chaque erreur à son champ ou à sa ligne", () => {
    const bad = emptyLine("200 g");
    const form = completeForm({ title: "Ta", prepMinutes: "", cookMinutes: "", ingredients: [bad], steps: [emptyStep("")] });
    const errors = validateForPublish(form);
    expect(errors).toEqual({
      title: "3 caractères minimum.",
      prepMinutes: "Indique le temps de préparation ou de cuisson.",
      [`ingredients.${bad.id}`]: "Il manque l'ingrédient : « 200 g de farine ».",
      ingredients: "Au moins un ingrédient.",
      steps: "Au moins une étape.",
    });
    expect(firstErrorStep(errors)).toBe(0);
    expect(firstErrorStep({ steps: "x" })).toBe(2);
  });

  it("exige une photo du plat", () => {
    expect(validateForPublish(completeForm({ photos: [] })).photos).toBe("Ajoute au moins une photo du plat.");
  });

  it("attend la fin de l'envoi des photos", () => {
    const uploading = { id: "p", uri: "f", key: null, url: null, status: "uploading" as const, progress: 0.3, error: null };
    expect(validateForPublish(completeForm({ photos: [uploading] })).photos).toBe("Attends la fin de l'envoi des photos.");
    expect(validateForPublish(completeForm({ photos: [{ ...uploading, status: "error", error: "x" }] })).photos).toMatch(
      /réessaie ou retire-la/,
    );
  });
});

describe("erreurs du serveur", () => {
  const form = completeForm();
  const payload = toPayload(form);

  it("RECIPE_INCOMPLETE : sous le champ indiqué par le chemin", () => {
    const error = new ApiError(400, "RECIPE_INCOMPLETE", "Au moins une étape.", [
      { path: ["steps"], message: "Au moins une étape." },
      { path: ["ingredients", 1, "name"], message: "Nom manquant." },
    ]);
    expect(serverErrors(error, payload)).toEqual({
      fields: { steps: "Au moins une étape.", [`ingredients.${form.ingredients[1]!.id}`]: "Nom manquant." },
      general: null,
    });
  });

  it("VALIDATION_ERROR : le chemin vient de instancePath", () => {
    const error = new ApiError(400, "VALIDATION_ERROR", "Requête invalide.", [
      { instancePath: "/title", message: "Un titre, même provisoire." },
    ]);
    expect(serverErrors(error, payload).fields).toEqual({ title: "Un titre, même provisoire." });
  });

  it("photo refusée sous les photos, le reste en message général", () => {
    expect(serverErrors(new ApiError(400, "INVALID_PHOTO", "Une des photos est introuvable."), payload).fields).toEqual({
      photos: "Une des photos est introuvable.",
    });
    expect(serverErrors(new ApiError(403, "FORBIDDEN", "Seul l'auteur peut modifier cette recette."), payload)).toEqual({
      fields: {},
      general: "Seul l'auteur peut modifier cette recette.",
    });
  });
});

describe("reprise", () => {
  it("relit une fiche du serveur en formulaire (groupes, minuteurs ajustés, photos)", () => {
    const detail = {
      id: "00000000-0000-4000-8000-000000000009",
      status: "published",
      title: "Quiche",
      prepMinutes: 15,
      cookMinutes: 40,
      servings: 6,
      difficulty: "medium",
      budget: 2,
      dishType: "main",
      diets: [],
      visibility: "followers",
      tip: "Avec une salade.",
      photos: [{ key: "u/a/00000000-0000-4000-8000-000000000002.webp", url: "http://x/p.webp", width: 10, height: 10 }],
      ingredients: [
        {
          id: newId(),
          ingredientId: FLOUR_ID,
          name: "farine",
          quantity: 250,
          unit: "g",
          note: null,
          group: "pour la pâte",
          isMain: false,
          aisle: "sweet_grocery",
        },
        {
          id: newId(),
          ingredientId: null,
          name: "lardons",
          quantity: 200,
          unit: "g",
          note: null,
          group: null,
          isMain: true,
          aisle: "misc",
        },
      ],
      steps: [
        { id: newId(), text: "Cuire 40 min", timerSeconds: 2400, photoKey: null, photo: null },
        { id: newId(), text: "Laisser reposer 10 min", timerSeconds: null, photoKey: null, photo: null },
        { id: newId(), text: "Servir", timerSeconds: 120, photoKey: null, photo: null },
      ],
    } as unknown as RecipeDetail;
    const form = formFromDetail(detail);
    expect(form.ingredients.map((e) => (e.kind === "group" ? `#${e.label}` : e.text))).toEqual([
      "#pour la pâte",
      "250 g farine",
      "#",
      "200 g lardons",
    ]);
    expect(form.steps.map((s) => s.timer)).toEqual(["auto", "off", "manual"]);
    expect(form.photos[0]).toMatchObject({ status: "done", key: detail.photos[0]!.key });
    // Renvoyé tel quel, il redonne la même recette.
    expect(toPayload(form).body.ingredients).toEqual([
      { ingredientId: FLOUR_ID, name: "farine", quantity: 250, unit: "g", note: null, group: "pour la pâte", isMain: false },
      { ingredientId: null, name: "lardons", quantity: 200, unit: "g", note: null, group: null, isMain: true },
    ]);
    expect(toPayload(form).body.steps.map((s) => s.timerSeconds)).toEqual([2400, null, 120]);
  });

  it("un envoi de photo interrompu par la fermeture de l'app passe en erreur à relancer", () => {
    const form = restoreForm(
      completeForm({ photos: [{ id: "p", uri: "f", key: null, url: null, status: "uploading", progress: 0.5, error: null }] }),
    );
    expect(form.photos[0]).toMatchObject({ status: "error", error: "Envoi interrompu : réessaie." });
  });
});
