import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { recipe } from "../src/db/schema";
import { call, makeApp, newUser, recipeInput, seedIngredients, signUp, type TestApp, type TestUser } from "./helpers";
import { testDb } from "./setup";

/** Écran Créer (phase 6, lot 4) : brouillon synchronisé depuis l'app, erreurs rattachées aux champs. */
describe("création depuis l'app", () => {
  let app: TestApp;
  let lea: TestUser;
  let malik: TestUser;
  beforeAll(async () => {
    app = await makeApp();
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    await seedIngredients(testDb.db);
    lea = await signUp(app, newUser("lea"));
    malik = await signUp(app, newUser("malik"));
  });

  const rows = (id: string) => testDb.db.select({ id: recipe.id }).from(recipe).where(eq(recipe.id, id));

  describe("identifiant choisi par l'app", () => {
    it("crée le brouillon avec cet identifiant, et un renvoi ne crée pas de doublon", async () => {
      const id = randomUUID();
      const first = await call(app, lea, "POST", "/v1/recipes", { ...recipeInput({ title: "Idée" }), id });
      expect(first.status).toBe(201);
      expect(first.body).toMatchObject({ id, status: "draft", title: "Idée" });

      // Réponse perdue (réseau coupé) : l'app renvoie la même création.
      const replay = await call(app, lea, "POST", "/v1/recipes", { ...recipeInput({ title: "Idée" }), id });
      expect(replay.status).toBe(200);
      expect(replay.body).toMatchObject({ id, title: "Idée" });
      expect(await rows(id)).toHaveLength(1);
    });

    it("deux envois simultanés du même brouillon ne créent qu'une recette", async () => {
      const id = randomUUID();
      const results = await Promise.all([
        call(app, lea, "POST", "/v1/recipes", { ...recipeInput(), id }),
        call(app, lea, "POST", "/v1/recipes", { ...recipeInput(), id }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 201]);
      expect(await rows(id)).toHaveLength(1);
    });

    it("refuse un identifiant déjà pris par quelqu'un d'autre, sans rien révéler de sa recette", async () => {
      const id = randomUUID();
      expect((await call(app, lea, "POST", "/v1/recipes", { ...recipeInput({ title: "Secret" }), id })).status).toBe(201);
      const res = await call(app, malik, "POST", "/v1/recipes", { ...recipeInput({ title: "Piraté" }), id });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("RECIPE_ID_TAKEN");
      expect(JSON.stringify(res.body)).not.toContain("Secret");
      const [row] = await testDb.db.select({ title: recipe.title, authorId: recipe.authorId }).from(recipe).where(eq(recipe.id, id));
      expect(row).toEqual({ title: "Secret", authorId: lea.id });
    });

    it("sans identifiant, chaque création reste une nouvelle recette", async () => {
      const a = await call(app, lea, "POST", "/v1/recipes", recipeInput());
      const b = await call(app, lea, "POST", "/v1/recipes", recipeInput());
      expect(a.status).toBe(201);
      expect(b.status).toBe(201);
      expect(a.body.id).not.toBe(b.body.id);
    });

    it("refuse un identifiant qui n'est pas un UUID", async () => {
      const res = await call(app, lea, "POST", "/v1/recipes", { ...recipeInput(), id: "../../etc" });
      expect(res.status).toBe(400);
    });
  });

  describe("erreurs rattachées aux champs", () => {
    it("publier un brouillon incomplet renvoie le chemin de chaque manque", async () => {
      const draft = await call(app, lea, "POST", "/v1/recipes", recipeInput({ title: "Idée", ingredients: [], steps: [] }));
      const res = await call(app, lea, "POST", `/v1/recipes/${draft.body.id}/publish`);
      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({ code: "RECIPE_INCOMPLETE", message: "Au moins un ingrédient." });
      expect(res.body.error.details).toEqual([
        { path: ["ingredients"], message: "Au moins un ingrédient." },
        { path: ["steps"], message: "Au moins une étape." },
      ]);
    });

    it("modifier une recette publiée en la rendant incomplète indique le champ", async () => {
      const created = await call(app, lea, "POST", "/v1/recipes", recipeInput());
      await call(app, lea, "POST", `/v1/recipes/${created.body.id}/publish`);
      const res = await call(app, lea, "PUT", `/v1/recipes/${created.body.id}`, recipeInput({ steps: [] }));
      expect(res.status).toBe(400);
      expect(res.body.error.details).toEqual([{ path: ["steps"], message: "Au moins une étape." }]);
    });

    it("un brouillon invalide renvoie les détails de validation avec le chemin du champ", async () => {
      const res = await call(app, lea, "POST", "/v1/recipes", recipeInput({ title: " " }));
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ instancePath: "/title", message: "Un titre, même provisoire." })]),
      );
    });
  });
});
