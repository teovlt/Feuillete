import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  call,
  makeApp,
  newUser,
  publishRecipe,
  recipeInput,
  seedIngredients,
  signUp,
  upload,
  type TestApp,
  type TestUser,
} from "./helpers";
import { testDb } from "./setup";

const jpeg = (width = 2400, height = 1600) =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 60 } } })
    .jpeg()
    .withMetadata({ exif: { IFD0: { Copyright: "Léa", Artist: "Léa" } } })
    .toBuffer();

describe("cuisine", () => {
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

  describe("ingrédients", () => {
    it("autocomplétion : préfixe d'abord, accents et pluriels tolérés", async () => {
      const names = async (q: string) =>
        (await call(app, lea, "GET", `/v1/ingredients?q=${encodeURIComponent(q)}`)).body.items.map((i: { name: string }) => i.name);
      expect((await names("poir")).slice(0, 3)).toEqual(expect.arrayContaining(["poire", "poireau"]));
      expect(await names("crème fraiche")).toContain("crème fraîche");
      expect(await names("tomates")).toContain("tomate");
      expect(await names("%")).toEqual([]);
    });

    it("analyse une liste collée", async () => {
      const res = await call(app, lea, "POST", "/v1/ingredients/parse", { lines: ["200 g de farine", "2 œufs", "sel"] });
      expect(res.status).toBe(200);
      expect(
        res.body.items.map((l: { quantity: number | null; unit: string | null; name: string; aisle: string }) => [
          l.quantity,
          l.unit,
          l.name,
          l.aisle,
        ]),
      ).toEqual([
        [200, "g", "farine", "sweet_grocery"],
        [2, "piece", "œufs", "dairy"],
        [null, null, "sel", "savory_grocery"],
      ]);
      expect(res.body.items.every((l: { ingredientId: string | null }) => l.ingredientId)).toBe(true);
    });
  });

  describe("photos", () => {
    it("réencode en WebP, réduit à 1600 px et retire les métadonnées EXIF", async () => {
      const res = await upload(app, lea, await jpeg());
      expect(res.status).toBe(201);
      expect(res.body.key).toMatch(new RegExp(`^u/${lea.id}/[a-f0-9-]{36}\\.webp$`));
      expect(res.body).toMatchObject({ width: 1600, height: 1067 });
      const stored = app.storage.files.get(res.body.key)!;
      const meta = await sharp(stored).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.exif).toBeUndefined();
    });

    it("refuse ce qui n'est pas une image (SVG, texte) et les fichiers trop lourds", async () => {
      const before = app.storage.files.size;
      const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
      expect((await upload(app, lea, svg, "x.svg", "image/svg+xml")).status).toBe(415);
      // Le type annoncé ne suffit pas : c'est le contenu qui est vérifié.
      expect((await upload(app, lea, svg, "x.jpg", "image/jpeg")).status).toBe(415);
      expect((await upload(app, lea, Buffer.from("bonjour"), "x.jpg", "image/jpeg")).status).toBe(415);
      expect((await upload(app, lea, Buffer.alloc(11 * 1024 * 1024, 1))).status).toBe(413);
      expect(app.storage.files.size).toBe(before);
    });

    it("une recette n'utilise que mes propres photos, et les fichiers partent avec elle", async () => {
      const mine = (await upload(app, lea, await jpeg(800, 600))).body.key;
      const theirs = (await upload(app, malik, await jpeg(800, 600))).body.key;
      expect((await call(app, lea, "POST", "/v1/recipes", recipeInput({ photos: [theirs] }))).status).toBe(400);

      const id = await publishRecipe(app, lea, { photos: [mine] });
      const detail = await call(app, malik, "GET", `/v1/recipes/${id}`);
      expect(detail.body.photos[0].url).toBe(`http://localhost:4000/media/${mine}`);
      expect(detail.body.cover).toBe(`http://localhost:4000/media/${mine}`);

      await call(app, lea, "DELETE", `/v1/recipes/${id}`);
      expect(app.storage.files.has(mine)).toBe(false);
      expect(app.storage.files.has(theirs)).toBe(true);
    });

    it("photo de profil : uniquement une de mes photos, jamais une URL", async () => {
      const mine = (await upload(app, lea, await jpeg(400, 400))).body.key;
      expect((await call(app, lea, "PATCH", "/v1/me", { avatarKey: "https://evil.example/x.png" })).status).toBe(400);
      const theirs = (await upload(app, malik, await jpeg(400, 400))).body.key;
      expect((await call(app, lea, "PATCH", "/v1/me", { avatarKey: theirs })).status).toBe(400);
      const ok = await call(app, lea, "PATCH", "/v1/me", { avatarKey: mine });
      expect(ok.status).toBe(200);
      expect(ok.body.image).toBe(`http://localhost:4000/media/${mine}`);
    });
  });

  describe("carnets", () => {
    it("créer, ranger une recette (qui devient enregistrée), renommer, supprimer", async () => {
      const id = await publishRecipe(app, malik);
      const nb = await call(app, lea, "POST", "/v1/me/notebooks", { name: "Soirs de semaine" });
      expect(nb.status).toBe(201);
      expect((await call(app, lea, "PUT", `/v1/notebooks/${nb.body.id}/recipes/${id}`)).status).toBe(200);

      const list = await call(app, lea, "GET", "/v1/me/notebooks");
      expect(list.body.items).toEqual([expect.objectContaining({ name: "Soirs de semaine", recipeCount: 1 })]);
      expect((await call(app, lea, "GET", `/v1/notebooks/${nb.body.id}/recipes`)).body.items.map((r: { id: string }) => r.id)).toEqual([
        id,
      ]);
      expect((await call(app, lea, "GET", `/v1/recipes/${id}`)).body.viewer).toMatchObject({ saved: true, notebookIds: [nb.body.id] });

      expect((await call(app, lea, "PATCH", `/v1/notebooks/${nb.body.id}`, { name: "Semaine" })).body.name).toBe("Semaine");
      await call(app, lea, "DELETE", `/v1/notebooks/${nb.body.id}/recipes/${id}`);
      expect((await call(app, lea, "GET", "/v1/me/notebooks")).body.items[0].recipeCount).toBe(0);
      expect((await call(app, lea, "DELETE", `/v1/notebooks/${nb.body.id}`)).status).toBe(200);
    });

    it("les carnets des autres sont inaccessibles", async () => {
      const nb = await call(app, lea, "POST", "/v1/me/notebooks", { name: "Secret" });
      expect((await call(app, malik, "GET", `/v1/notebooks/${nb.body.id}/recipes`)).status).toBe(404);
      expect((await call(app, malik, "PATCH", `/v1/notebooks/${nb.body.id}`, { name: "Piraté" })).status).toBe(404);
      expect((await call(app, malik, "DELETE", `/v1/notebooks/${nb.body.id}`)).status).toBe(404);
    });
  });

  describe("liste de courses", () => {
    it("ajoute une recette à l'échelle des portions, fusionne les doublons, range par rayon", async () => {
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
      const res = await call(app, lea, "POST", "/v1/shopping/recipes", { recipeId: tarte, servings: 6 });
      expect(res.status).toBe(200);

      const items = res.body.aisles.flatMap(
        (a: { aisle: string; items: { label: string; quantity: number | null; unit: string | null }[] }) =>
          a.items.map((i) => [a.aisle, i.label, i.quantity, i.unit]),
      );
      expect(items).toEqual([
        ["produce", "Poireaux", 3, "piece"],
        ["dairy", "Beurre", 140, "g"],
        ["sweet_grocery", "Farine", 250, "g"],
      ]);
      // Le sel est un ingrédient de base : il n'encombre pas la liste.
      expect(res.body.total).toBe(3);
      const beurre = res.body.aisles[1].items[0];
      expect(beurre.sources.map((s: { title: string }) => s.title)).toEqual(["Gratin de poireaux", "Tarte"]);
    });

    it("articles libres : cocher, modifier, vider ; un identifiant client n'est jamais créé deux fois", async () => {
      const id = "8a6e0804-2bd0-4b6a-b3a1-7a5f9bd6e6f1";
      const add = await call(app, lea, "POST", "/v1/shopping/items", { id, label: "Liquide vaisselle" });
      expect(add.status).toBe(201);
      // Renvoi après une coupure réseau : même article, pas de doublon.
      const again = await call(app, lea, "POST", "/v1/shopping/items", { id, label: "Liquide vaisselle" });
      expect(again.body.id).toBe(id);
      expect((await call(app, malik, "POST", "/v1/shopping/items", { id, label: "Autre" })).status).toBe(409);

      await call(app, lea, "POST", "/v1/shopping/items", { label: "Pain", quantity: 1, unit: "piece" });
      expect((await call(app, lea, "PATCH", `/v1/shopping/items/${id}`, { checked: true })).body.checked).toBe(true);
      expect((await call(app, malik, "PATCH", `/v1/shopping/items/${id}`, { checked: false })).status).toBe(404);

      const list = await call(app, lea, "GET", "/v1/shopping");
      expect(list.body).toMatchObject({ total: 2, checked: 1 });
      await call(app, lea, "DELETE", "/v1/shopping/items?scope=checked");
      expect((await call(app, lea, "GET", "/v1/shopping")).body).toMatchObject({ total: 1, checked: 0 });
      await call(app, lea, "DELETE", "/v1/shopping/items?scope=all");
      expect((await call(app, lea, "GET", "/v1/shopping")).body.total).toBe(0);
    });
  });
});
