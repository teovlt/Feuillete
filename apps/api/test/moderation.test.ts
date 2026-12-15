import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { user } from "../src/db/schema";
import { call, makeApp, newUser, publishRecipe, seedIngredients, signUp, type TestApp, type TestUser } from "./helpers";
import { testDb } from "./setup";

describe("signalements et modération", () => {
  let app: TestApp;
  let lea: TestUser;
  let malik: TestUser;
  let admin: TestUser;
  beforeAll(async () => {
    app = await makeApp();
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    await seedIngredients(testDb.db);
    lea = await signUp(app, newUser("lea"));
    malik = await signUp(app, newUser("malik"));
    admin = await signUp(app, newUser("admin"));
    await testDb.db.update(user).set({ role: "admin" }).where(eq(user.id, admin.id));
  });

  const report = (who: TestUser, targetType: string, targetId: string, reason = "spam") =>
    call(app, who, "POST", "/v1/reports", { targetType, targetId, reason, details: "Pub déguisée" });

  it("signaler répond toujours pareil, sans rien révéler", async () => {
    const id = await publishRecipe(app, lea);
    expect((await report(malik, "recipe", id)).status).toBe(202);
    expect((await report(malik, "recipe", id)).status).toBe(202); // doublon : ignoré
    expect((await report(lea, "recipe", id)).status).toBe(400); // son propre contenu
    expect((await report(malik, "recipe", "00000000-0000-4000-8000-000000000000")).status).toBe(404);
  });

  it("la file de modération est réservée aux admins et ne montre jamais qui a signalé", async () => {
    const id = await publishRecipe(app, lea);
    await report(malik, "recipe", id, "offensive");
    expect((await call(app, malik, "GET", "/v1/admin/reports")).status).toBe(403);

    const queue = await call(app, admin, "GET", "/v1/admin/reports");
    expect(queue.status).toBe(200);
    expect(queue.body.items).toEqual([
      expect.objectContaining({ targetType: "recipe", targetId: id, reportCount: 1, reasons: ["offensive"], hidden: false }),
    ]);
    expect(JSON.stringify(queue.body)).not.toContain(malik.id);
    expect(JSON.stringify(queue.body)).not.toContain(malik.username);
  });

  it("masquée automatiquement au 3e signalement, puis rétablie ou retirée par un admin", async () => {
    const id = await publishRecipe(app, lea);
    const reporters = [malik, await signUp(app, newUser("a")), await signUp(app, newUser("b"))];
    for (const who of reporters.slice(0, 2)) await report(who, "recipe", id);
    expect((await call(app, admin, "GET", `/v1/recipes/${id}`)).status).toBe(200);
    expect((await call(app, malik, "GET", `/v1/recipes/${id}`)).status).toBe(200);

    await report(reporters[2]!, "recipe", id);
    expect((await call(app, malik, "GET", `/v1/recipes/${id}`)).status).toBe(404);
    // L'autrice voit toujours sa recette (et peut la corriger).
    expect((await call(app, lea, "GET", `/v1/recipes/${id}`)).status).toBe(200);

    // Rétablir rend la recette visible mais laisse le dossier ouvert ; classer sans suite le ferme.
    await call(app, admin, "POST", `/v1/admin/reports/recipe/${id}/decision`, { action: "restore" });
    expect((await call(app, malik, "GET", `/v1/recipes/${id}`)).status).toBe(200);
    expect((await call(app, admin, "GET", "/v1/admin/reports")).body.items).toHaveLength(1);
    await call(app, admin, "POST", `/v1/admin/reports/recipe/${id}/decision`, { action: "dismiss" });
    expect((await call(app, admin, "GET", "/v1/admin/reports")).body.items).toHaveLength(0);

    await report(await signUp(app, newUser("c")), "recipe", id);
    await call(app, admin, "POST", `/v1/admin/reports/recipe/${id}/decision`, { action: "hide" });
    expect((await call(app, malik, "GET", `/v1/recipes/${id}`)).status).toBe(404);
    expect((await call(app, admin, "GET", "/v1/admin/reports?status=resolved")).body.items[0]).toMatchObject({ hidden: true });
  });

  it("commentaire masqué : disparaît du fil", async () => {
    const id = await publishRecipe(app, lea);
    const c = await call(app, malik, "POST", `/v1/recipes/${id}/comments`, { body: "Achetez mes casseroles" });
    await report(lea, "comment", c.body.id);
    await call(app, admin, "POST", `/v1/admin/reports/comment/${c.body.id}/decision`, { action: "hide" });
    expect((await call(app, lea, "GET", `/v1/recipes/${id}/comments`)).body.items).toHaveLength(0);
  });

  it("ingrédients proposés : l'admin les valide, les renomme et les range", async () => {
    await publishRecipe(app, lea, {
      ingredients: [{ ingredientId: null, name: "Sumac", quantity: 1, unit: "tsp", note: null, group: null, isMain: false }],
    });
    expect((await call(app, lea, "GET", "/v1/admin/ingredients")).status).toBe(403);
    const pending = await call(app, admin, "GET", "/v1/admin/ingredients");
    expect(pending.body.items).toEqual([expect.objectContaining({ name: "sumac", status: "pending", usageCount: 1 })]);

    const [sumac] = pending.body.items;
    const ok = await call(app, admin, "PATCH", `/v1/admin/ingredients/${sumac.id}`, {
      name: "sumac",
      aisle: "savory_grocery",
      status: "approved",
    });
    expect(ok.body).toMatchObject({ name: "sumac", aisle: "savory_grocery", status: "approved" });
    expect((await call(app, lea, "GET", "/v1/ingredients?q=suma")).body.items.map((i: { name: string }) => i.name)).toContain("sumac");

    const [beurre] = (await call(app, admin, "GET", "/v1/admin/ingredients?status=approved")).body.items.filter(
      (i: { name: string }) => i.name === "beurre",
    );
    expect((await call(app, admin, "PATCH", `/v1/admin/ingredients/${beurre.id}`, { name: "Sumac" })).status).toBe(409);
  });
});

describe("pages de partage", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await makeApp({
      ANDROID_CERT_FINGERPRINTS: "AA:BB:CC",
      LEGAL_PUBLISHER: "Camille Exemple",
      CONTACT_EMAIL: "contact@exemple.fr",
      LEGAL_HOST: "Hébergeur Exemple, Paris",
    });
  });
  afterAll(() => app.close());
  beforeEach(() => seedIngredients(testDb.db));

  it("recette publique : page avec aperçu (Open Graph) et lien vers l'app", async () => {
    const lea = await signUp(app, newUser("lea"));
    const id = await publishRecipe(app, lea, { title: "Gratin <script>alert(1)</script>" });
    const res = await app.inject({ method: "GET", url: `/r/${id}` });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/html");
    expect(res.body).toContain('property="og:title"');
    expect(res.body).toContain(`feuillete://recipe/${id}`);
    expect(res.body).not.toContain("<script>alert(1)</script>");
    expect(res.body).toContain("&lt;script&gt;");
  });

  it("recette réservée aux abonnés ou compte privé : rien n'est exposé", async () => {
    const lea = await signUp(app, newUser("lea"));
    const fol = await publishRecipe(app, lea, { title: "Secret de famille", visibility: "followers" });
    const res = await app.inject({ method: "GET", url: `/r/${fol}` });
    expect(res.statusCode).toBe(404);
    expect(res.body).not.toContain("Secret de famille");

    const pub = await publishRecipe(app, lea, { title: "Publique" });
    await call(app, lea, "PATCH", "/v1/me", { isPrivate: true });
    expect((await app.inject({ method: "GET", url: `/r/${pub}` })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/u/${lea.username}` })).statusCode).toBe(404);
  });

  it("page d'accueil publique : nom de l'app, objectif et liens légaux, sans connexion", async () => {
    const page = await app.inject({ method: "GET", url: "/" });
    expect(page.statusCode).toBe(200);
    expect(page.headers["content-type"]).toContain("text/html");
    expect(page.body).toContain("<h1>Feuilleté</h1>");
    expect(page.body).toContain("garder tes recettes");
    expect(page.body).toContain('href="/confidentialite"');
    expect(page.body).toContain('href="/conditions"');
  });

  it("page de suppression de compte et liens d'app Android", async () => {
    const page = await app.inject({ method: "GET", url: "/compte/supprimer" });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain("Supprimer");
    const links = await app.inject({ method: "GET", url: "/.well-known/assetlinks.json" });
    expect(links.json()[0].target).toMatchObject({ package_name: "com.feuillete.myapp", sha256_cert_fingerprints: ["AA:BB:CC"] });
  });

  it("confidentialité et conditions : pages publiques avec l'éditeur, le contact et l'hébergeur", async () => {
    for (const url of ["/confidentialite", "/conditions"]) {
      const page = await app.inject({ method: "GET", url });
      expect(page.statusCode).toBe(200);
      expect(page.headers["content-type"]).toContain("text/html");
      expect(page.body).toContain("Camille Exemple");
      expect(page.body).toContain("contact@exemple.fr");
      expect(page.body).not.toContain("[à compléter]");
    }
    expect((await app.inject({ method: "GET", url: "/confidentialite" })).body).toContain("Hébergeur Exemple, Paris");
    expect((await app.inject({ method: "GET", url: "/compte/supprimer" })).body).toContain("mailto:contact@exemple.fr");
  });

  it("textes légaux pour l'app : publics, même contenu, document inconnu refusé", async () => {
    const res = await app.inject({ method: "GET", url: "/v1/legal/conditions" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ doc: "conditions", title: "Conditions d'utilisation" });
    expect(JSON.stringify(res.json())).toContain("contact@exemple.fr");
    expect((await app.inject({ method: "GET", url: "/v1/legal/autre" })).statusCode).toBe(400);
  });

  it("photos : servies en cache long, clés invalides refusées", async () => {
    app.storage.files.set("u/abc/00000000-0000-4000-8000-000000000000.webp", Buffer.from("webp"));
    const ok = await app.inject({ method: "GET", url: "/media/u/abc/00000000-0000-4000-8000-000000000000.webp" });
    expect(ok.statusCode).toBe(200);
    expect(ok.headers["cache-control"]).toContain("immutable");
    expect((await app.inject({ method: "GET", url: "/media/../../etc/passwd" })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/media/u/abc/%2e%2e%2fsecret.webp" })).statusCode).toBe(404);
  });
});
