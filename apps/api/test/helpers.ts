import { type RecipeDraftInput } from "@feuillete/shared";

import { buildApp } from "../src/app";
import { loadEnv } from "../src/env";
import { memoryMailer } from "../src/lib/mailer";
import { memoryPusher } from "../src/lib/push";
import { memoryStorage } from "../src/lib/storage";
import { testEnvSource } from "./env";
import { testDb } from "./setup";

export async function makeApp(overrides: Partial<Record<string, string>> = {}) {
  const env = loadEnv({ ...testEnvSource, ...overrides });
  const storage = memoryStorage();
  const mailer = memoryMailer();
  const pusher = memoryPusher();
  const app = await buildApp({ env, db: testDb.db, storage, mailer, pusher });
  await app.ready();
  return Object.assign(app, { storage, mailer, pusher });
}
export type TestApp = Awaited<ReturnType<typeof makeApp>>;

export const newUser = (n: number | string = 1) => ({
  name: `Léa ${n}`,
  email: `lea${n}@example.com`,
  username: `lea${n}`,
  password: "un-long-mot-de-passe",
  acceptTerms: true,
});

let clientCount = 0;
/** Une adresse IP différente par inscription : la limite de 30 essais par minute sur /api/auth vaut par client. */
const nextClientIp = () => `10.0.${Math.floor(++clientCount / 250)}.${clientCount % 250}`;

/** Inscrit un utilisateur et renvoie l'en-tête Cookie de sa session. */
export async function signUp(app: TestApp, body: ReturnType<typeof newUser> = newUser()) {
  const res = await app.inject({ method: "POST", url: "/api/auth/sign-up/email", payload: body, remoteAddress: nextClientIp() });
  if (res.statusCode !== 200) throw new Error(`Inscription refusée (${res.statusCode}) : ${res.body}`);
  const user = res.json<{ user: { id: string } }>().user;
  return { res, cookie: cookieHeader(res.headers["set-cookie"]), id: user.id, username: body.username };
}
export type TestUser = Awaited<ReturnType<typeof signUp>>;

/** En-têtes envoyés par l'app Expo authentifiée (le plugin expo transmet l'origine feuillete://). */
export const fromApp = (cookie: string) => ({ cookie, "expo-origin": "feuillete://" });

export function cookieHeader(setCookie: string | string[] | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return list.map((c) => c.split(";")[0]).join("; ");
}

/** Appel JSON authentifié ; renvoie la réponse avec son corps décodé (typage libre : ce sont des tests). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function call<T = any>(
  app: TestApp,
  who: TestUser | null,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  url: string,
  payload?: unknown,
) {
  const res = await app.inject({
    method,
    url,
    headers: who ? { cookie: who.cookie } : {},
    ...(payload !== undefined && { payload: payload as object }),
  });
  return { status: res.statusCode, body: (res.body ? safeJson(res.body) : null) as T, raw: res };
}

const safeJson = (s: string) => {
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
};

export const recipeInput = (overrides: Partial<RecipeDraftInput> = {}): RecipeDraftInput => ({
  title: "Gratin de poireaux",
  prepMinutes: 20,
  cookMinutes: 35,
  servings: 4,
  difficulty: "easy",
  budget: 1,
  dishType: "main",
  diets: ["vegetarian"],
  visibility: "public",
  tip: null,
  photos: [],
  ingredients: [
    { ingredientId: null, name: "poireaux", quantity: 6, unit: "piece", note: null, group: null, isMain: true },
    { ingredientId: null, name: "beurre", quantity: 40, unit: "g", note: null, group: null, isMain: false },
    { ingredientId: null, name: "sel", quantity: null, unit: "to_taste", note: null, group: null, isMain: false },
  ],
  steps: [{ text: "Cuire les poireaux 10 min.", timerSeconds: 600, photoKey: null }],
  ...overrides,
});

/** Crée et publie une recette ; renvoie son identifiant. */
export async function publishRecipe(app: TestApp, who: TestUser, overrides: Partial<RecipeDraftInput> = {}) {
  const created = await call(app, who, "POST", "/v1/recipes", recipeInput(overrides));
  if (created.status !== 201) throw new Error(`Création refusée (${created.status}) : ${JSON.stringify(created.body)}`);
  const published = await call(app, who, "POST", `/v1/recipes/${created.body.id}/publish`);
  if (published.status !== 200) throw new Error(`Publication refusée (${published.status}) : ${JSON.stringify(published.body)}`);
  return created.body.id as string;
}

/** Corps multipart minimal pour POST /v1/uploads. */
export function multipart(data: Buffer, filename = "photo.jpg", contentType = "image/jpeg", field = "file") {
  const boundary = "----feuillete" + Math.random().toString(16).slice(2);
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return { payload: Buffer.concat([head, data, tail]), headers: { "content-type": `multipart/form-data; boundary=${boundary}` } };
}

export async function upload(app: TestApp, who: TestUser, data: Buffer, filename?: string, contentType?: string) {
  const body = multipart(data, filename, contentType);
  const res = await app.inject({
    method: "POST",
    url: "/v1/uploads",
    headers: { cookie: who.cookie, ...body.headers },
    payload: body.payload,
  });
  return { status: res.statusCode, body: safeJson(res.body) };
}

/** Le seed de référence (ingrédients) : utile aux tests de saison, frigo et courses. */
export { seedIngredients } from "../src/db/seed/content";
