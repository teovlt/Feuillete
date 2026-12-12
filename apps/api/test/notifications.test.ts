import { pushDataSchema } from "@feuillete/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { testDb } from "./setup";
import { call, makeApp, newUser, publishRecipe, seedIngredients, signUp, type TestApp, type TestUser } from "./helpers";

/** Notifications : liste, lecture, données des pushs (lot 7 de la phase 6). Les tampons sont limités par minute : fichier à part. */
describe("notifications", () => {
  let app: TestApp;
  let lea: TestUser;
  let malik: TestUser;
  let jo: TestUser;
  beforeAll(async () => {
    app = await makeApp();
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    await seedIngredients(testDb.db);
    lea = await signUp(app, newUser("lea"));
    malik = await signUp(app, newUser("malik"));
    jo = await signUp(app, newUser("jo"));
    app.pusher.sent.length = 0;
  });

  it("le push porte de quoi ouvrir le bon écran : notification, recette, commentaire, @pseudo de l'auteur", async () => {
    const id = await publishRecipe(app, lea);
    await call(app, lea, "POST", "/v1/me/push-tokens", { token: "ExponentPushToken[lea-test-1]", platform: "android" });
    await call(app, malik, "POST", `/v1/recipes/${id}/stamps`, {});
    const comment = await call(app, malik, "POST", `/v1/recipes/${id}/comments`, { body: "Muscade ?" });
    await call(app, jo, "POST", `/v1/users/${lea.username}/follow`);
    const notifs = (await call(app, lea, "GET", "/v1/notifications")).body.items as { id: string; type: string }[];
    const idOf = (type: string) => notifs.find((n) => n.type === type)?.id;
    expect(app.pusher.sent.map((m) => m.data)).toEqual([
      {
        notificationId: idOf("stamp"),
        type: "stamp",
        recipeId: id,
        commentId: null,
        actorUsername: malik.username,
        grouped: false,
      },
      {
        notificationId: idOf("comment"),
        type: "comment",
        recipeId: id,
        commentId: comment.body.id,
        actorUsername: malik.username,
        grouped: false,
      },
      { notificationId: idOf("follow"), type: "follow", recipeId: null, commentId: null, actorUsername: jo.username, grouped: false },
    ]);
    // Les données respectent le schéma partagé que l'app lit au toucher de la notification.
    for (const m of app.pusher.sent) expect(pushDataSchema.safeParse(m.data).success).toBe(true);
  });

  it("marquer comme lues : une seule, puis toutes", async () => {
    const id = await publishRecipe(app, lea);
    await call(app, malik, "POST", `/v1/recipes/${id}/stamps`, {});
    await call(app, jo, "POST", `/v1/recipes/${id}/stamps`, {});
    const [first, second] = (await call(app, lea, "GET", "/v1/notifications")).body.items as { id: string }[];
    expect((await call(app, lea, "POST", "/v1/notifications/read", { ids: [first!.id] })).status).toBe(200);
    // Les ids d'un autre compte sont ignorés.
    await call(app, malik, "POST", "/v1/notifications/read", { ids: [second!.id] });
    const after = (await call(app, lea, "GET", "/v1/notifications")).body.items as { id: string; read: boolean }[];
    expect(after.map((n) => n.read)).toEqual([true, false]);
    expect((await call(app, lea, "GET", "/v1/notifications/unread-count")).body.count).toBe(1);
    await call(app, lea, "POST", "/v1/notifications/read", {});
    expect((await call(app, lea, "GET", "/v1/notifications/unread-count")).body.count).toBe(0);
  });

  it("liste : auteur de l'action, recette, texte prêt à afficher, du plus récent au plus ancien, par pages", async () => {
    const id = await publishRecipe(app, lea);
    await call(app, malik, "POST", `/v1/recipes/${id}/stamps`, {});
    await call(app, jo, "POST", `/v1/users/${lea.username}/follow`);
    const first = await call(app, lea, "GET", "/v1/notifications?limit=1");
    expect(first.body.items).toHaveLength(1);
    expect(first.body.items[0]).toMatchObject({ type: "follow", actor: { username: jo.username }, recipe: null, read: false });
    expect(first.body.nextCursor).toEqual(expect.any(String));
    const second = await call(app, lea, "GET", `/v1/notifications?limit=1&cursor=${encodeURIComponent(first.body.nextCursor)}`);
    expect(second.body.items[0]).toMatchObject({ type: "stamp", actor: { username: malik.username }, recipe: { id } });
    expect(second.body.items[0].text).toMatch(/a tamponné ta recette/);
  });

  it("une personne bloquée disparaît de mes notifications", async () => {
    await call(app, jo, "POST", `/v1/users/${lea.username}/follow`);
    expect((await call(app, lea, "GET", "/v1/notifications")).body.items).toHaveLength(1);
    await call(app, lea, "POST", `/v1/users/${jo.username}/block`);
    expect((await call(app, lea, "GET", "/v1/notifications")).body.items).toHaveLength(0);
  });
});
