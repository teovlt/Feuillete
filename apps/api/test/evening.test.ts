import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { loadEnv } from "../src/env";
import { isEveningWindow, sendEveningSuggestions } from "../src/services/evening";
import { testEnvSource } from "./env";
import { call, makeApp, newUser, publishRecipe, seedIngredients, signUp, type TestApp, type TestUser } from "./helpers";
import { testDb } from "./setup";

/** Suggestion du soir : une par jour au plus, seulement si elle est activée (docs/SPEC.md §8). */
describe("suggestion du soir", () => {
  let app: TestApp;
  let lea: TestUser;
  let malik: TestUser;
  const env = loadEnv(testEnvSource);
  const deps = () => ({ db: testDb.db, pusher: app.pusher, env });

  beforeAll(async () => {
    app = await makeApp();
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    await seedIngredients(testDb.db);
    lea = await signUp(app, newUser("lea"));
    malik = await signUp(app, newUser("malik"));
    app.pusher.sent.length = 0;
  });

  const enable = (who: TestUser) => call(app, who, "PATCH", "/v1/me/preferences", { notificationPrefs: { evening_suggestion: true } });
  const withToken = (who: TestUser) =>
    call(app, who, "POST", "/v1/me/push-tokens", { token: `ExponentPushToken[${who.username}]`, platform: "android" });

  it("n'envoie rien à qui ne l'a pas activée", async () => {
    await publishRecipe(app, lea);
    await withToken(malik);
    expect(await sendEveningSuggestions(deps())).toBe(0);
    expect(app.pusher.sent).toEqual([]);
  });

  it("propose un plat d'une autre personne, ouvre la recette, et une seule fois par jour", async () => {
    const id = await publishRecipe(app, lea, { title: "Soupe de potiron" });
    await publishRecipe(app, malik, { title: "Ma propre recette" });
    await enable(malik);
    await withToken(malik);

    expect(await sendEveningSuggestions(deps())).toBe(1);
    expect(app.pusher.sent).toHaveLength(1);
    expect(app.pusher.sent[0]).toMatchObject({
      to: `ExponentPushToken[${malik.username}]`,
      body: "Une idée pour ce soir : Soupe de potiron",
      data: { type: "evening_suggestion", recipeId: id },
    });
    const list = (await call(app, malik, "GET", "/v1/notifications")).body.items as { type: string; recipe: { id: string } }[];
    expect(list.map((n) => [n.type, n.recipe.id])).toEqual([["evening_suggestion", id]]);

    // Relancé dans le même créneau (redémarrage du serveur) : rien de plus.
    expect(await sendEveningSuggestions(deps())).toBe(0);
    expect(app.pusher.sent).toHaveLength(1);
  });

  it("respecte les régimes et les comptes bloqués", async () => {
    await publishRecipe(app, lea, { title: "Poulet rôti", diets: [] });
    await enable(malik);
    await withToken(malik);
    await call(app, malik, "PATCH", "/v1/me/preferences", { diets: ["vegetarian"] });
    expect(await sendEveningSuggestions(deps())).toBe(0);

    await publishRecipe(app, lea, { title: "Gratin végétarien", diets: ["vegetarian"] });
    await call(app, malik, "POST", `/v1/users/${lea.username}/block`);
    expect(await sendEveningSuggestions(deps())).toBe(0);
  });

  it("le créneau va de 17 h 30 à 20 h, heure de Paris", () => {
    expect(isEveningWindow(new Date("2026-12-14T16:29:00Z"))).toBe(false); // 17 h 29 à Paris (UTC+1)
    expect(isEveningWindow(new Date("2026-12-14T16:30:00Z"))).toBe(true);
    expect(isEveningWindow(new Date("2026-07-14T17:59:00Z"))).toBe(true); // 19 h 59 en été (UTC+2)
    expect(isEveningWindow(new Date("2026-07-14T18:00:00Z"))).toBe(false);
  });
});
