import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { ingredient, recipe } from "../src/db/schema";
import { computeSeasonMonths, currentMonth } from "../src/services/recipes";
import { call, makeApp, newUser, publishRecipe, recipeInput, seedIngredients, signUp, type TestApp, type TestUser } from "./helpers";
import { testDb } from "./setup";

describe("recettes", () => {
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

  describe("créer, publier, modifier", () => {
    it("enregistre un brouillon incomplet, puis refuse de le publier tant qu'il manque des étapes", async () => {
      const draft = await call(app, lea, "POST", "/v1/recipes", recipeInput({ title: "Idée", ingredients: [], steps: [] }));
      expect(draft.status).toBe(201);
      expect(draft.body).toMatchObject({ status: "draft", title: "Idée", viewer: { isAuthor: true } });

      const publish = await call(app, lea, "POST", `/v1/recipes/${draft.body.id}/publish`);
      expect(publish.status).toBe(400);
      expect(publish.body.error.code).toBe("RECIPE_INCOMPLETE");

      // Un brouillon n'est visible que par son auteur.
      expect((await call(app, malik, "GET", `/v1/recipes/${draft.body.id}`)).status).toBe(404);
    });

    it("rattache les ingrédients au référentiel, calcule allergènes et saison", async () => {
      const id = await publishRecipe(app, lea);
      const { body } = await call(app, lea, "GET", `/v1/recipes/${id}`);
      expect(body.status).toBe("published");
      expect(body.publishedAt).not.toBeNull();
      expect(body.ingredients[0]).toMatchObject({ name: "poireaux", aisle: "produce", isMain: true });
      expect(body.ingredients[0].ingredientId).not.toBeNull();
      expect(body.allergens).toEqual(["milk"]);
      expect(body.seasonMonths).toEqual([1, 2, 3, 4, 9, 10, 11, 12]);
      expect(body.totalMinutes).toBe(55);
      expect(body.shareUrl).toMatch(new RegExp(`/r/${id}$`));
    });

    it("propose à la modération un ingrédient inconnu, rangé en Divers", async () => {
      const id = await publishRecipe(app, lea, {
        ingredients: [{ ingredientId: null, name: "Sumac", quantity: 1, unit: "tsp", note: null, group: null, isMain: false }],
      });
      const { body } = await call(app, lea, "GET", `/v1/recipes/${id}`);
      expect(body.ingredients[0].aisle).toBe("misc");
      const [row] = await testDb.db.select().from(ingredient).where(eq(ingredient.key, "sumac"));
      expect(row).toMatchObject({ status: "pending", createdBy: lea.id });
    });

    it("refuse les champs inconnus (pas d'assignation de masse : auteur, notes…)", async () => {
      const res = await call(app, lea, "POST", "/v1/recipes", { ...recipeInput(), authorId: malik.id, ratingAvg: 5 });
      expect(res.status).toBe(400);
    });

    it("seul l'auteur modifie ou supprime ; une recette publiée reste complète", async () => {
      const id = await publishRecipe(app, lea);
      expect((await call(app, malik, "PUT", `/v1/recipes/${id}`, recipeInput({ title: "Piraté" }))).status).toBe(403);
      expect((await call(app, malik, "DELETE", `/v1/recipes/${id}`)).status).toBe(403);

      const incomplete = await call(app, lea, "PUT", `/v1/recipes/${id}`, recipeInput({ steps: [] }));
      expect(incomplete.status).toBe(400);

      const ok = await call(app, lea, "PUT", `/v1/recipes/${id}`, recipeInput({ title: "Gratin de poireaux de mamie" }));
      expect(ok.status).toBe(200);
      expect(ok.body.title).toBe("Gratin de poireaux de mamie");

      expect((await call(app, lea, "DELETE", `/v1/recipes/${id}`)).status).toBe(200);
      expect(await testDb.db.select().from(recipe).where(eq(recipe.id, id))).toHaveLength(0);
    });
  });

  describe("visibilité (vérifiée côté serveur)", () => {
    it("publique, abonnés, privée", async () => {
      const pub = await publishRecipe(app, lea, { title: "Publique" });
      const fol = await publishRecipe(app, lea, { title: "Abonnés", visibility: "followers" });
      const priv = await publishRecipe(app, lea, { title: "Privée", visibility: "private" });

      expect((await call(app, malik, "GET", `/v1/recipes/${pub}`)).status).toBe(200);
      expect((await call(app, malik, "GET", `/v1/recipes/${fol}`)).status).toBe(404);
      expect((await call(app, malik, "GET", `/v1/recipes/${priv}`)).status).toBe(404);

      await call(app, malik, "POST", `/v1/users/${lea.username}/follow`);
      expect((await call(app, malik, "GET", `/v1/recipes/${fol}`)).status).toBe(200);
      expect((await call(app, malik, "GET", `/v1/recipes/${priv}`)).status).toBe(404);
      expect((await call(app, lea, "GET", `/v1/recipes/${priv}`)).status).toBe(200);
    });

    it("compte privé : ses recettes publiques ne sont visibles que des abonnés acceptés", async () => {
      const pub = await publishRecipe(app, lea);
      await call(app, lea, "PATCH", "/v1/me", { isPrivate: true });
      expect((await call(app, malik, "GET", `/v1/recipes/${pub}`)).status).toBe(404);

      const follow = await call(app, malik, "POST", `/v1/users/${lea.username}/follow`);
      expect(follow.body.status).toBe("pending");
      expect((await call(app, malik, "GET", `/v1/recipes/${pub}`)).status).toBe(404);

      await call(app, lea, "POST", `/v1/me/follow-requests/${malik.id}/accept`);
      expect((await call(app, malik, "GET", `/v1/recipes/${pub}`)).status).toBe(200);
    });

    it("blocage : plus rien n'est visible, dans les deux sens", async () => {
      const leaRecipe = await publishRecipe(app, lea);
      const malikRecipe = await publishRecipe(app, malik, { title: "Tartiflette" });
      await call(app, lea, "POST", `/v1/users/${malik.username}/block`);
      expect((await call(app, malik, "GET", `/v1/recipes/${leaRecipe}`)).status).toBe(404);
      expect((await call(app, lea, "GET", `/v1/recipes/${malikRecipe}`)).status).toBe(404);
      expect((await call(app, malik, "GET", `/v1/users/${lea.username}`)).status).toBe(404);
      const search = await call(app, malik, "GET", "/v1/recipes/search?q=gratin");
      expect(search.body.items).toHaveLength(0);
    });
  });

  describe("découvrir", () => {
    beforeEach(async () => {
      await publishRecipe(app, lea, { title: "Gratin de poireaux", diets: ["vegetarian"] });
      await publishRecipe(app, lea, {
        title: "Tarte aux pommes",
        dishType: "dessert",
        prepMinutes: 20,
        cookMinutes: 40,
        diets: ["vegetarian"],
        ingredients: [
          { ingredientId: null, name: "pommes", quantity: 6, unit: "piece", note: null, group: null, isMain: true },
          { ingredientId: null, name: "farine", quantity: 200, unit: "g", note: null, group: null, isMain: false },
          { ingredientId: null, name: "sucre", quantity: 80, unit: "g", note: null, group: null, isMain: false },
        ],
      });
      await publishRecipe(app, malik, {
        title: "Salade de tomates",
        dishType: "starter",
        prepMinutes: 10,
        cookMinutes: 0,
        diets: ["vegan", "vegetarian"],
        ingredients: [
          { ingredientId: null, name: "tomates", quantity: 4, unit: "piece", note: null, group: null, isMain: true },
          { ingredientId: null, name: "huile d'olive", quantity: 2, unit: "tbsp", note: null, group: null, isMain: false },
        ],
      });
    });

    it("recherche plein texte : titre, ingrédient, auteur, sans accents", async () => {
      const titles = async (q: string) =>
        (await call(app, malik, "GET", `/v1/recipes/search?q=${encodeURIComponent(q)}`)).body.items.map((r: { title: string }) => r.title);
      expect(await titles("gratin")).toEqual(["Gratin de poireaux"]);
      expect(await titles("POIREAU")).toEqual(["Gratin de poireaux"]);
      expect(await titles("farine")).toEqual(["Tarte aux pommes"]);
      expect(await titles("leamalik")).toEqual(["Salade de tomates"]);
      expect((await titles("lealea")).sort()).toEqual(["Gratin de poireaux", "Tarte aux pommes"]);
      // Saisie traitée comme du texte : pas de regex, pas d'injection LIKE.
      expect(await titles("(.*)%_")).toHaveLength(3);
    });

    it("filtres : temps, type de plat, régime, allergènes exclus", async () => {
      const titles = async (qs: string) =>
        (await call(app, malik, "GET", `/v1/recipes/search?${qs}`)).body.items.map((r: { title: string }) => r.title).sort();
      expect(await titles("maxMinutes=30")).toEqual(["Salade de tomates"]);
      expect(await titles("dishType=dessert")).toEqual(["Tarte aux pommes"]);
      expect(await titles("diets=vegan")).toEqual(["Salade de tomates"]);
      expect(await titles("excludeAllergens=gluten,milk")).toEqual(["Salade de tomates"]);
      expect(await titles("sort=quickest&limit=1")).toEqual(["Salade de tomates"]);
    });

    it("pagine avec un curseur", async () => {
      const first = await call(app, malik, "GET", "/v1/recipes/search?limit=2&sort=recent");
      expect(first.body.items).toHaveLength(2);
      const second = await call(app, malik, "GET", `/v1/recipes/search?limit=2&sort=recent&cursor=${first.body.nextCursor}`);
      expect(second.body.items).toHaveLength(1);
      expect(second.body.nextCursor).toBeNull();
      expect((await call(app, malik, "GET", "/v1/recipes/search?cursor=nimportequoi")).status).toBe(400);
    });

    it("dans mon frigo : trie par ingrédients manquants, ignore les ingrédients de base", async () => {
      const res = await call(app, malik, "POST", "/v1/recipes/fridge", { have: ["Poireau", "tomates"] });
      expect(res.status).toBe(200);
      const items = res.body.items.map((i: { recipe: { title: string }; missingCount: number; missing: string[] }) => [
        i.recipe.title,
        i.missingCount,
        i.missing,
      ]);
      // Salade : huile d'olive couverte par l'ingrédient de base « huile ». Gratin : il manque le beurre (le sel est « à volonté »).
      expect(items).toEqual([
        ["Salade de tomates", 0, []],
        ["Gratin de poireaux", 1, ["beurre"]],
      ]);
    });

    it("de saison : ce mois-ci, ou un mois donné", async () => {
      const titles = async (month: number) =>
        (await call(app, malik, "GET", `/v1/recipes/seasonal?month=${month}`)).body.items.map((r: { title: string }) => r.title).sort();
      expect(await titles(7)).toEqual(["Salade de tomates"]);
      expect(await titles(12)).toEqual(["Gratin de poireaux", "Tarte aux pommes"]);
      expect(currentMonth()).toBeGreaterThanOrEqual(1);
    });

    it("enregistrer une recette l'ajoute à mes favoris", async () => {
      const [first] = (await call(app, malik, "GET", "/v1/recipes/search?q=gratin")).body.items;
      expect((await call(app, malik, "PUT", `/v1/recipes/${first.id}/save`)).status).toBe(200);
      const saved = await call(app, malik, "GET", "/v1/me/saved");
      expect(saved.body.items.map((r: { id: string }) => r.id)).toEqual([first.id]);
      expect((await call(app, malik, "GET", `/v1/recipes/${first.id}`)).body.viewer.saved).toBe(true);
    });
  });

  describe("fiche : mon état", () => {
    it("dit si je suis l'auteur (abonnement en attente, accepté, ou ma propre recette)", async () => {
      const id = await publishRecipe(app, lea);
      const followingAuthor = async (who: TestUser) => (await call(app, who, "GET", `/v1/recipes/${id}`)).body.viewer.followingAuthor;

      expect(await followingAuthor(malik)).toBe("none");
      expect(await followingAuthor(lea)).toBe("none");

      await call(app, lea, "PATCH", "/v1/me", { isPrivate: true });
      const camille = await signUp(app, newUser("camille"));
      await call(app, malik, "POST", `/v1/users/${lea.username}/follow`);
      await call(app, camille, "POST", `/v1/users/${lea.username}/follow`);
      await call(app, lea, "POST", `/v1/me/follow-requests/${malik.id}/accept`);
      expect(await followingAuthor(malik)).toBe("accepted");
      // Compte privé, demande en attente : la fiche reste invisible pour Camille (rien ne fuit).
      expect((await call(app, camille, "GET", `/v1/recipes/${id}`)).status).toBe(404);
    });

    it("compte « fait n fois » et la tache de café à partir de 5 tampons", async () => {
      const id = await publishRecipe(app, lea);
      for (let i = 1; i <= 5; i++) {
        const res = await call(app, malik, "POST", `/v1/recipes/${id}/stamps`, { rating: i, notifyAuthor: false });
        expect(res.status).toBe(201);
        expect(res.body.stampCount).toBe(i);
        expect(res.body.coffeeStain).toBe(i >= 5);
      }
      const { viewer } = (await call(app, malik, "GET", `/v1/recipes/${id}`)).body;
      expect(viewer).toMatchObject({ stampCount: 5, lastRating: 5, coffeeStain: true });
    });
  });
});

describe("saison d'une recette", () => {
  const line = (aisle: string, seasonMonths: number[], isMain = true) => ({ isMain, resolved: { aisle, seasonMonths } });
  it("intersecte les saisons des fruits et légumes principaux", () => {
    expect(computeSeasonMonths([line("produce", [6, 7, 8, 9]), line("produce", [5, 6, 7])])).toEqual([6, 7]);
  });
  it("ignore ceux de toute l'année et ceux qui ne sont pas principaux", () => {
    expect(computeSeasonMonths([line("produce", []), line("produce", [1, 2], false), line("dairy", [])])).toEqual([]);
    expect(computeSeasonMonths([line("produce", []), line("produce", [10, 11])])).toEqual([10, 11]);
  });
});
