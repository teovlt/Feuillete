import { buildApp, type App } from "../src/app";
import { loadEnv } from "../src/env";
import { testDb } from "./setup";
import { testEnvSource } from "./env";

export async function makeApp(overrides: Partial<Record<keyof typeof testEnvSource, string>> = {}): Promise<App> {
  const env = loadEnv({ ...testEnvSource, ...overrides });
  const app = await buildApp({ env, db: testDb.db });
  await app.ready();
  return app;
}

export const newUser = (n = 1) => ({
  name: `Léa ${n}`,
  email: `lea${n}@example.com`,
  username: `lea${n}`,
  password: "un-long-mot-de-passe",
  acceptTerms: true,
});

/** Inscrit un utilisateur et renvoie l'en-tête Cookie de sa session. */
export async function signUp(app: App, body: ReturnType<typeof newUser> = newUser()) {
  const res = await app.inject({ method: "POST", url: "/api/auth/sign-up/email", payload: body });
  if (res.statusCode !== 200) throw new Error(`Inscription refusée (${res.statusCode}) : ${res.body}`);
  return { res, cookie: cookieHeader(res.headers["set-cookie"]) };
}

/** En-têtes envoyés par l'app Expo authentifiée (le plugin expo transmet l'origine feuillete://). */
export const fromApp = (cookie: string) => ({ cookie, "expo-origin": "feuillete://" });

export function cookieHeader(setCookie: string | string[] | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return list.map((c) => c.split(";")[0]).join("; ");
}
