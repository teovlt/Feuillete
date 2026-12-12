import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { call, makeApp, newUser, publishRecipe, seedIngredients, signUp, type TestApp, type TestUser } from "./helpers";
import { testDb } from "./setup";

type ListBody = {
  aisles: {
    aisle: string;
    items: { label: string; quantity: number | null; unit: string | null; checked: boolean; sources: { recipeId: string }[] }[];
  }[];
  total: number;
};
const rows = (body: ListBody) => body.aisles.flatMap((a) => a.items.map((i) => [i.label, i.quantity, i.unit, i.sources.length]));

/** Retirer les articles d'une recette (phase 6, lot 6). Le reste de la liste est couvert par kitchen.test.ts. */
describe("liste de courses : retirer une recette", () => {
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

  it("supprime les articles qui ne viennent que d'elle et ôte sa part des articles fusionnés", async () => {
    const gratin = await publishRecipe(app, malik); // 4 portions : 6 poireaux, 40 g de beurre, sel
    const tarte = await publishRecipe(app, malik, {
      title: "Tarte",
      servings: 6,
      ingredients: [
        { ingredientId: null, name: "beurre", quantity: 120, unit: "g", note: null, group: null, isMain: false },
        { ingredientId: null, name: "farine", quantity: 0.25, unit: "kg", note: null, group: null, isMain: false },
      ],
    });
    await call(app, lea, "POST", "/v1/shopping/recipes", { recipeId: gratin, servings: 2 });
    await call(app, lea, "POST", "/v1/shopping/recipes", { recipeId: tarte, servings: 6 });
    await call(app, lea, "POST", "/v1/shopping/items", { label: "Pain" });

    const res = await call(app, lea, "DELETE", `/v1/shopping/recipes/${gratin}`);
    expect(res.status).toBe(200);
    // Poireaux (gratin seul) part ; le beurre perd les 20 g du gratin ; la farine et le pain restent.
    expect(rows(res.body)).toEqual([
      ["Beurre", 120, "g", 1],
      ["Farine", 250, "g", 1],
      ["Pain", null, null, 0],
    ]);

    // Rejouée après une coupure : rien de plus n'est retiré.
    const again = await call(app, lea, "DELETE", `/v1/shopping/recipes/${gratin}`);
    expect(again.status).toBe(200);
    expect(again.body.total).toBe(3);
  });

  it("une recette ajoutée deux fois perd ses deux parts ; les articles cochés partent aussi", async () => {
    const gratin = await publishRecipe(app, malik);
    const quiche = await publishRecipe(app, malik, {
      title: "Quiche",
      ingredients: [{ ingredientId: null, name: "poireaux", quantity: 2, unit: "piece", note: null, group: null, isMain: true }],
    });
    await call(app, lea, "POST", "/v1/shopping/recipes", { recipeId: gratin, servings: 4 });
    await call(app, lea, "POST", "/v1/shopping/recipes", { recipeId: gratin, servings: 2 });
    const added = await call(app, lea, "POST", "/v1/shopping/recipes", { recipeId: quiche, servings: 4 });
    expect(rows(added.body)).toEqual([
      ["Poireaux", 11, "piece", 3],
      ["Beurre", 60, "g", 2],
    ]);
    const beurre = added.body.aisles.find((a: { aisle: string }) => a.aisle === "dairy").items[0];
    await call(app, lea, "PATCH", `/v1/shopping/items/${beurre.id}`, { checked: true });

    const res = await call(app, lea, "DELETE", `/v1/shopping/recipes/${gratin}`);
    expect(rows(res.body)).toEqual([["Poireaux", 2, "piece", 1]]);
  });

  it("ne touche qu'à ma liste, et l'identifiant doit être valide", async () => {
    const gratin = await publishRecipe(app, malik);
    await call(app, lea, "POST", "/v1/shopping/recipes", { recipeId: gratin, servings: 4 });
    await call(app, malik, "POST", "/v1/shopping/recipes", { recipeId: gratin, servings: 4 });

    await call(app, malik, "DELETE", `/v1/shopping/recipes/${gratin}`);
    expect((await call(app, lea, "GET", "/v1/shopping")).body.total).toBe(2);
    expect((await call(app, lea, "DELETE", "/v1/shopping/recipes/pas-un-uuid")).status).toBe(400);
  });

  it("recette supprimée entre-temps : ses articles partent quand même", async () => {
    const gratin = await publishRecipe(app, malik);
    await call(app, lea, "POST", "/v1/shopping/recipes", { recipeId: gratin, servings: 4 });
    expect((await call(app, malik, "DELETE", `/v1/recipes/${gratin}`)).status).toBe(200);

    const res = await call(app, lea, "DELETE", `/v1/shopping/recipes/${gratin}`);
    expect(res.body.total).toBe(0);
  });
});
