import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type App } from "../src/app";
import { account, profile, user } from "../src/db/schema";
import { cookieHeader, fromApp, makeApp, newUser, signUp } from "./helpers";
import { testDb } from "./setup";

describe("authentification", () => {
  let app: App;
  beforeAll(async () => {
    app = await makeApp();
  });
  afterAll(() => app.close());

  it("inscrit par email, ouvre une session et crée le profil", async () => {
    const { res, cookie } = await signUp(app);
    expect(res.json().user).toMatchObject({ email: "lea1@example.com", username: "lea1" });
    expect(cookie).toContain("better-auth.session_token=");

    const me = await app.inject({ method: "GET", url: "/v1/me", headers: { cookie } });
    expect(me.statusCode).toBe(200);
    expect(me.json()).toMatchObject({
      email: "lea1@example.com",
      username: "lea1",
      role: "user",
      profile: { isPrivate: false, onboarded: false },
    });

    const [row] = await testDb.db.select().from(profile);
    expect(row?.termsAcceptedAt).toBeInstanceOf(Date);
  });

  it("ne stocke jamais le mot de passe en clair", async () => {
    await signUp(app);
    const [acc] = await testDb.db.select().from(account);
    expect(acc?.password).toBeTruthy();
    expect(acc?.password).not.toContain("un-long-mot-de-passe");
  });

  it("refuse l'inscription sans acceptation des CGU", async () => {
    const res = await app.inject({ method: "POST", url: "/api/auth/sign-up/email", payload: { ...newUser(), acceptTerms: false } });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ code: "TERMS_NOT_ACCEPTED" });
    expect(await testDb.db.select().from(user)).toHaveLength(0);
  });

  it("refuse un mot de passe trop court et un pseudo invalide", async () => {
    const short = await app.inject({ method: "POST", url: "/api/auth/sign-up/email", payload: { ...newUser(), password: "court" } });
    expect(short.statusCode).toBe(400);
    const badName = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      payload: { ...newUser(2), username: "pas valide!" },
    });
    expect(badName.statusCode).toBe(400);
  });

  it("refuse un pseudo déjà pris", async () => {
    await signUp(app, newUser(1));
    const res = await app.inject({ method: "POST", url: "/api/auth/sign-up/email", payload: { ...newUser(2), username: "lea1" } });
    expect(res.statusCode).toBe(400);
  });

  it("se connecte, puis la déconnexion révoque la session", async () => {
    await signUp(app);
    const signIn = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      payload: { email: "lea1@example.com", password: "un-long-mot-de-passe" },
    });
    expect(signIn.statusCode).toBe(200);
    const cookie = cookieHeader(signIn.headers["set-cookie"]);

    const out = await app.inject({ method: "POST", url: "/api/auth/sign-out", headers: fromApp(cookie) });
    expect(out.statusCode).toBe(200);
    const me = await app.inject({ method: "GET", url: "/v1/me", headers: { cookie } });
    expect(me.statusCode).toBe(401);
  });

  it("refuse un mauvais mot de passe sans dire si le compte existe", async () => {
    await signUp(app);
    const wrong = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      payload: { email: "lea1@example.com", password: "mauvais-mot-de-passe" },
    });
    const unknown = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      payload: { email: "inconnu@example.com", password: "mauvais-mot-de-passe" },
    });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json().message).toBe(unknown.json().message);
  });

  it("GET /v1/me exige une session", async () => {
    const res = await app.inject({ method: "GET", url: "/v1/me" });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: { code: "UNAUTHORIZED", message: "Connecte-toi pour continuer." } });
  });

  it("accepte l'origine de l'app (feuillete://) et bloque une requête authentifiée venue d'ailleurs (CSRF)", async () => {
    const { cookie } = await signUp(app);
    const payload = { email: "lea1@example.com", password: "un-long-mot-de-passe" };
    const appSignIn = await app.inject({ method: "POST", url: "/api/auth/sign-in/email", headers: { origin: "feuillete://" }, payload });
    expect(appSignIn.statusCode).toBe(200);

    // Avec le cookie de session, une origine inconnue ne peut rien faire au nom de l'utilisateur.
    const fromEvil = await app.inject({ method: "POST", url: "/api/auth/sign-out", headers: { origin: "https://evil.example", cookie } });
    expect(fromEvil.statusCode).toBe(403);
    const me = await app.inject({ method: "GET", url: "/v1/me", headers: { cookie } });
    expect(me.statusCode).toBe(200);
  });

  it("supprime le compte et toutes ses données (Play Store)", async () => {
    const { cookie } = await signUp(app);
    const del = await app.inject({
      method: "POST",
      url: "/api/auth/delete-user",
      headers: fromApp(cookie),
      payload: { password: "un-long-mot-de-passe" },
    });
    expect(del.statusCode).toBe(200);
    expect(await testDb.db.select().from(user).where(eq(user.email, "lea1@example.com"))).toHaveLength(0);
    expect(await testDb.db.select().from(profile)).toHaveLength(0);
  });
});
