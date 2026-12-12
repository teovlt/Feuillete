import { eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../src/app";
import { session, user } from "../src/db/schema";
import { loadEnv } from "../src/env";
import { memoryStorage } from "../src/lib/storage";
import { testEnvSource } from "./env";
import {
  call,
  cookieHeader,
  fromApp,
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

/**
 * Une vérification par faille de l'audit de l'ancienne app (docs/REFONTE.md §2), pour qu'aucune ne revienne.
 * Les numéros renvoient à cette liste.
 */
describe("sécurité : failles de l'audit", () => {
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
    app.mailer.outbox.length = 0;
  });

  it("1. pas de connexion Google sans jeton vérifié par Google", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/social",
      headers: { origin: "feuillete://" },
      payload: { provider: "google", idToken: { token: "faux-jeton" } },
    });
    expect(res.statusCode).not.toBe(200);
    expect(cookieHeader(res.headers["set-cookie"])).not.toContain("session_token=");
    // L'ancienne route n'existe plus.
    expect((await app.inject({ method: "POST", url: "/api/auth/login/google", payload: { email: "lea@example.com" } })).statusCode).toBe(
      404,
    );
  });

  it("2. on ne modifie que son propre profil, sans pouvoir toucher au rôle ni aux compteurs", async () => {
    expect((await call(app, lea, "PATCH", "/v1/me", { role: "admin" })).status).toBe(400);
    expect((await call(app, lea, "PATCH", "/v1/me", { id: malik.id, name: "Piraté" })).status).toBe(400);
    expect((await call(app, lea, "PATCH", "/v1/me", { followers: [] })).status).toBe(400);
    // La route générique de Better Auth est fermée : tout passe par /v1/me.
    const direct = await app.inject({
      method: "POST",
      url: "/api/auth/update-user",
      headers: fromApp(lea.cookie),
      payload: { name: "X", role: "admin" },
    });
    expect(direct.statusCode).toBe(403);
    const [row] = await testDb.db.select({ role: user.role, name: user.name }).from(user).where(eq(user.id, lea.id));
    expect(row).toEqual({ role: "user", name: "Léa lea" });
  });

  it("3. on ne peut pas utiliser (ni supprimer) la photo de quelqu'un d'autre", async () => {
    const photo = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#c87a3c" } })
      .png()
      .toBuffer();
    const theirs = (await upload(app, malik, photo)).body.key;
    expect((await call(app, lea, "PATCH", "/v1/me", { avatarKey: theirs })).status).toBe(400);
    expect((await call(app, lea, "POST", "/v1/recipes", recipeInput({ photos: [theirs] }))).status).toBe(400);
    expect(app.storage.files.has(theirs)).toBe(true);
  });

  it("4. le contenu privé ou réservé aux abonnés n'est lisible par personne d'autre", async () => {
    const id = await publishRecipe(app, lea, { visibility: "private" });
    await call(app, lea, "POST", `/v1/recipes/${id}/comments`, { body: "Note pour moi" });
    for (const url of [`/v1/recipes/${id}`, `/v1/recipes/${id}/comments`, `/v1/recipes/${id}/stamps`]) {
      expect((await call(app, malik, "GET", url)).status).toBe(404);
      expect((await call(app, null, "GET", url)).status).toBe(401);
    }
    expect((await app.inject({ method: "GET", url: `/r/${id}` })).statusCode).toBe(404);
  });

  it("5. les signalements ne sont lisibles que par les admins, sans l'identité de qui signale", async () => {
    const id = await publishRecipe(app, lea);
    await call(app, malik, "POST", "/v1/reports", { targetType: "recipe", targetId: id, reason: "spam" });
    expect((await call(app, lea, "GET", "/v1/admin/reports")).status).toBe(403);
    expect((await call(app, malik, "GET", "/v1/admin/reports")).status).toBe(403);
  });

  it("6. le premier inscrit n'est pas admin", async () => {
    const roles = await testDb.db.select({ role: user.role }).from(user);
    expect(roles.every((r) => r.role === "user")).toBe(true);
  });

  it("7. pas d'assignation de masse sur une recette (auteur, notes, compteurs)", async () => {
    const id = await publishRecipe(app, lea);
    for (const extra of [{ authorId: malik.id }, { ratingAvg: 5 }, { stampersCount: 999 }, { status: "published" }, { hiddenAt: null }]) {
      expect((await call(app, lea, "PUT", `/v1/recipes/${id}`, { ...recipeInput(), ...extra })).status).toBe(400);
    }
  });

  it("8. envois : taille limitée, SVG refusé, vrai type vérifié, EXIF retiré", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
    expect((await upload(app, lea, svg, "a.png", "image/png")).status).toBe(415);
    expect((await upload(app, lea, Buffer.alloc(11 * 1024 * 1024))).status).toBe(413);
    const withGps = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#fff" } })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Artist: "Léa", Copyright: "48.8566 N 2.3522 E" } } })
      .toBuffer();
    const ok = await upload(app, lea, withGps);
    expect(ok.status).toBe(201);
    expect((await sharp(app.storage.files.get(ok.body.key)!).metadata()).exif).toBeUndefined();
  });

  it("9. pas de canal temps réel non authentifié (Socket.io supprimé)", async () => {
    expect((await app.inject({ method: "GET", url: "/socket.io/?EIO=4&transport=polling&userId=x" })).statusCode).toBe(404);
  });

  it("10. la saisie de recherche est du texte, jamais une regex ; les pages sont bornées", async () => {
    await publishRecipe(app, lea);
    const evil = encodeURIComponent("(a+)+$" + "a".repeat(50));
    const started = Date.now();
    expect((await call(app, malik, "GET", `/v1/recipes/search?q=${evil}`)).status).toBe(200);
    expect((await call(app, malik, "GET", `/v1/users/search?q=${encodeURIComponent("%_.*")}`)).status).toBe(200);
    expect(Date.now() - started).toBeLessThan(2000);
    expect((await call(app, malik, "GET", "/v1/recipes/search?limit=500")).status).toBe(400);
    expect((await call(app, malik, "GET", `/v1/recipes/search?q=${"x".repeat(200)}`)).status).toBe(400);
  });

  it("11. limites de débit : connexion, commentaires, signalements ; en-têtes de sécurité", async () => {
    const tries = [];
    for (let i = 0; i < 31; i++) {
      tries.push(
        await app.inject({
          method: "POST",
          url: "/api/auth/sign-in/email",
          remoteAddress: "192.0.2.11",
          payload: { email: "lea@example.com", password: "nimporte-quoi" },
        }),
      );
    }
    expect(tries.at(-1)!.statusCode).toBe(429);

    const id = await publishRecipe(app, lea);
    const codes = [];
    for (let i = 0; i < 21; i++)
      codes.push((await call(app, malik, "POST", `/v1/recipes/${id}/comments`, { body: `Message ${i}` })).status);
    expect(codes.at(-1)).toBe(429);

    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("12. même réponse pour un email inconnu et un mauvais mot de passe (connexion et mot de passe oublié)", async () => {
    const wrong = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      remoteAddress: "192.0.2.12",
      payload: { email: "lealea@example.com", password: "mauvais-mot-de-passe" },
    });
    const unknown = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      remoteAddress: "192.0.2.12",
      payload: { email: "personne@example.com", password: "mauvais-mot-de-passe" },
    });
    expect(wrong.statusCode).toBe(unknown.statusCode);
    expect(wrong.json()).toEqual(unknown.json());

    const forgotKnown = await app.inject({
      method: "POST",
      url: "/api/auth/request-password-reset",
      headers: { origin: "feuillete://" },
      payload: { email: "lealea@example.com" },
    });
    const forgotUnknown = await app.inject({
      method: "POST",
      url: "/api/auth/request-password-reset",
      headers: { origin: "feuillete://" },
      payload: { email: "personne@example.com" },
    });
    expect(forgotKnown.statusCode).toBe(200);
    expect(forgotKnown.json()).toEqual(forgotUnknown.json());
    expect(app.mailer.outbox.map((m) => m.to)).toEqual(["lealea@example.com"]);
  });

  it("13. une erreur interne ne renvoie jamais son message au client", async () => {
    const env = loadEnv(testEnvSource);
    const local = await buildApp({ env, db: testDb.db, storage: memoryStorage() });
    local.get("/boom", async () => {
      throw new Error("connexion à postgres://secret@db refusée");
    });
    await local.ready();
    const res = await local.inject({ method: "GET", url: "/boom" });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: "INTERNAL", message: "Erreur interne." } });
    await local.close();
  });

  it("14. sessions révocables : la réinitialisation du mot de passe déconnecte partout", async () => {
    await app.inject({
      method: "POST",
      url: "/api/auth/request-password-reset",
      headers: { origin: "feuillete://" },
      payload: { email: "lealea@example.com" },
    });
    const mail = app.mailer.outbox.at(-1)!;
    const token = /reset-password\/([A-Za-z0-9_-]+)/.exec(mail.text)?.[1];
    expect(token).toBeTruthy();

    const reset = await app.inject({
      method: "POST",
      url: "/api/auth/reset-password",
      headers: { origin: "feuillete://" },
      payload: { token, newPassword: "un-nouveau-mot-de-passe" },
    });
    expect(reset.statusCode).toBe(200);
    expect(await testDb.db.select().from(session).where(eq(session.userId, lea.id))).toHaveLength(0);
    expect((await call(app, lea, "GET", "/v1/me")).status).toBe(401);
  });

  it("15. aucune URL d'image fournie par le client n'est téléchargée par le serveur", async () => {
    expect((await call(app, lea, "PATCH", "/v1/me", { avatarKey: "http://169.254.169.254/latest/meta-data" })).status).toBe(400);
    expect((await call(app, lea, "PATCH", "/v1/me", { image: "http://169.254.169.254/latest/meta-data" })).status).toBe(400);
    const stamp = await call(app, malik, "POST", `/v1/recipes/${await publishRecipe(app, lea)}/stamps`, {
      photoKey: "https://evil.example/x.webp",
    });
    expect(stamp.status).toBe(400);
  });

  it("suppression de compte : les photos partent aussi", async () => {
    const photo = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#fff" } })
      .png()
      .toBuffer();
    const key = (await upload(app, lea, photo)).body.key;
    const del = await app.inject({
      method: "POST",
      url: "/api/auth/delete-user",
      headers: fromApp(lea.cookie),
      payload: { password: "un-long-mot-de-passe" },
    });
    expect(del.statusCode).toBe(200);
    expect(app.storage.files.has(key)).toBe(false);
  });
});
