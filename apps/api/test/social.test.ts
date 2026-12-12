import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { testDb } from "./setup";
import { call, makeApp, newUser, publishRecipe, recipeInput, seedIngredients, signUp, type TestApp, type TestUser } from "./helpers";

describe("social", () => {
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
    app.mailer.outbox.length = 0;
  });

  describe("profils et abonnements", () => {
    it("profil public : compteurs, relation, recettes", async () => {
      await publishRecipe(app, lea);
      await call(app, malik, "POST", `/v1/users/${lea.username}/follow`);
      const { status, body } = await call(app, malik, "GET", `/v1/users/${lea.username}`);
      expect(status).toBe(200);
      expect(body).toMatchObject({
        username: lea.username,
        canSeeContent: true,
        counts: { recipes: 1, followers: 1, following: 0 },
        relationship: { following: "accepted", followsMe: false, blocked: false, isMe: false },
        shareUrl: `http://localhost:4000/u/${lea.username}`,
      });
      expect((await call(app, malik, "GET", `/v1/users/${lea.username}/recipes`)).body.items).toHaveLength(1);
      expect(
        (await call(app, lea, "GET", `/v1/users/${lea.username}/followers`)).body.items.map((p: { username: string }) => p.username),
      ).toEqual([malik.username]);
    });

    it("compte privé : demande, acceptation, retrait d'un abonné", async () => {
      await call(app, lea, "PATCH", "/v1/me", { isPrivate: true });
      expect((await call(app, malik, "POST", `/v1/users/${lea.username}/follow`)).body.status).toBe("pending");

      const header = await call(app, malik, "GET", `/v1/users/${lea.username}`);
      expect(header.body).toMatchObject({ canSeeContent: false, relationship: { following: "pending" } });
      expect((await call(app, malik, "GET", `/v1/users/${lea.username}/recipes`)).status).toBe(403);

      const requests = await call(app, lea, "GET", "/v1/me/follow-requests");
      expect(requests.body.items.map((p: { id: string }) => p.id)).toEqual([malik.id]);
      await call(app, lea, "POST", `/v1/me/follow-requests/${malik.id}/accept`);
      expect((await call(app, malik, "GET", `/v1/users/${lea.username}/recipes`)).status).toBe(200);

      await call(app, lea, "DELETE", `/v1/me/followers/${malik.id}`);
      expect((await call(app, malik, "GET", `/v1/users/${lea.username}/recipes`)).status).toBe(403);
    });

    it("repasser en public accepte les demandes en attente", async () => {
      await call(app, lea, "PATCH", "/v1/me", { isPrivate: true });
      await call(app, malik, "POST", `/v1/users/${lea.username}/follow`);
      await call(app, lea, "PATCH", "/v1/me", { isPrivate: false });
      expect((await call(app, malik, "GET", `/v1/users/${lea.username}`)).body.relationship.following).toBe("accepted");
    });

    it("on ne s'abonne pas à soi-même ; se désabonner est idempotent", async () => {
      expect((await call(app, lea, "POST", `/v1/users/${lea.username}/follow`)).status).toBe(400);
      expect((await call(app, lea, "DELETE", `/v1/users/${malik.username}/follow`)).status).toBe(200);
    });

    it("bloquer supprime les abonnements dans les deux sens et masque la personne", async () => {
      await call(app, malik, "POST", `/v1/users/${lea.username}/follow`);
      await call(app, lea, "POST", `/v1/users/${malik.username}/follow`);
      await call(app, lea, "POST", `/v1/users/${malik.username}/block`);
      expect((await call(app, lea, "GET", "/v1/me")).body.counts).toMatchObject({ followers: 0, following: 0 });
      expect((await call(app, malik, "POST", `/v1/users/${lea.username}/follow`)).status).toBe(404);
      expect((await call(app, malik, "GET", "/v1/users/search?q=lea")).body.items.map((p: { id: string }) => p.id)).not.toContain(lea.id);
      expect((await call(app, lea, "GET", "/v1/me/blocks")).body.items.map((p: { id: string }) => p.id)).toEqual([malik.id]);
      await call(app, lea, "DELETE", `/v1/users/${malik.username}/block`);
      expect((await call(app, malik, "GET", `/v1/users/${lea.username}`)).status).toBe(200);
    });

    it("recherche de personnes : par pseudo ou par nom, sans accents", async () => {
      await call(app, jo, "PATCH", "/v1/me", { name: "Jérôme Dupré" });
      const find = async (q: string) =>
        (await call(app, lea, "GET", `/v1/users/search?q=${encodeURIComponent(q)}`)).body.items.map(
          (p: { username: string }) => p.username,
        );
      expect(await find("leajo")).toEqual([jo.username]);
      expect(await find("jerome")).toEqual([jo.username]);
      expect(await find("Dupré")).toEqual([jo.username]);
    });

    it("réglages : ingrédients de base dédoublonnés en minuscules, listes trop longues refusées", async () => {
      const set = await call(app, lea, "PATCH", "/v1/me/preferences", {
        pantryStaples: ["Sel", "sel", "Huile d'olive"],
        diets: ["vegetarian"],
      });
      expect(set.status).toBe(200);
      expect(set.body.preferences).toMatchObject({ pantryStaples: ["sel", "huile d'olive"], diets: ["vegetarian"] });
      const tooMany = Array.from({ length: 31 }, (_, i) => `ingrédient ${i}`);
      expect((await call(app, lea, "PATCH", "/v1/me/preferences", { pantryStaples: tooMany })).status).toBe(400);
      expect((await call(app, lea, "PATCH", "/v1/me/preferences", { pantryStaples: [] })).body.preferences.pantryStaples).toEqual([]);
    });

    it("le pseudo est unique", async () => {
      const res = await call(app, lea, "PATCH", "/v1/me", { username: malik.username });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("USERNAME_TAKEN");
    });
  });

  describe("tampons « Je l'ai fait »", () => {
    it("tamponner : compteur, note moyenne, notification et push à l'auteur", async () => {
      const id = await publishRecipe(app, lea);
      await call(app, lea, "POST", "/v1/me/push-tokens", { token: "ExponentPushToken[lea-test-1]", platform: "android" });

      const first = await call(app, malik, "POST", `/v1/recipes/${id}/stamps`, { rating: 4, comment: "Super bon" });
      expect(first.status).toBe(201);
      expect(first.body).toMatchObject({ stampCount: 1, coffeeStain: false, stamp: { rating: 4, comment: "Super bon" } });
      await call(app, jo, "POST", `/v1/recipes/${id}/stamps`, { rating: 5 });

      const detail = await call(app, lea, "GET", `/v1/recipes/${id}`);
      expect(detail.body).toMatchObject({ stampersCount: 2, ratingCount: 2, ratingAvg: 4.5 });

      const notifs = await call(app, lea, "GET", "/v1/notifications");
      expect(notifs.body.items.map((n: { type: string; text: string }) => n.type)).toEqual(["stamp", "stamp"]);
      expect(notifs.body.items[1].text).toContain("a tamponné ta recette");
      expect((await call(app, lea, "GET", "/v1/notifications/unread-count")).body.count).toBe(2);
      expect(app.pusher.sent.map((m) => m.to)).toEqual(["ExponentPushToken[lea-test-1]", "ExponentPushToken[lea-test-1]"]);

      await call(app, lea, "POST", "/v1/notifications/read", {});
      expect((await call(app, lea, "GET", "/v1/notifications/unread-count")).body.count).toBe(0);
    });

    it("refait plusieurs fois : la tache de café à 5, la note retenue est la dernière", async () => {
      const id = await publishRecipe(app, lea);
      for (const rating of [2, 3, 3, 4]) await call(app, malik, "POST", `/v1/recipes/${id}/stamps`, { rating, notifyAuthor: false });
      const fifth = await call(app, malik, "POST", `/v1/recipes/${id}/stamps`, { rating: 5, notifyAuthor: false });
      expect(fifth.body).toMatchObject({ stampCount: 5, coffeeStain: true });
      const detail = await call(app, malik, "GET", `/v1/recipes/${id}`);
      expect(detail.body).toMatchObject({ stampersCount: 1, ratingAvg: 5, viewer: { stampCount: 5, lastRating: 5, coffeeStain: true } });
      // « Prévenir l'auteur » décoché : pas de notification.
      expect((await call(app, lea, "GET", "/v1/notifications")).body.items).toHaveLength(0);
      expect((await call(app, malik, "GET", "/v1/me/stamps")).body.items[0]).toMatchObject({ stampCount: 5, lastRating: 5 });
    });

    it("mon profil compte les recettes différentes que j'ai tamponnées, comme mon profil public", async () => {
      const gratin = await publishRecipe(app, lea);
      const quiche = await publishRecipe(app, lea, { title: "Quiche" });
      for (const id of [gratin, gratin, quiche]) await call(app, malik, "POST", `/v1/recipes/${id}/stamps`, { notifyAuthor: false });
      expect((await call(app, malik, "GET", "/v1/me")).body.counts).toMatchObject({ stamps: 2, recipes: 0 });
      expect((await call(app, lea, "GET", `/v1/users/${malik.username}`)).body.counts.stamps).toBe(2);
      expect((await call(app, lea, "GET", "/v1/me")).body.counts).toMatchObject({ stamps: 0, recipes: 2 });
    });

    it("on ne tamponne pas sa propre recette, ni un brouillon ; seul l'auteur du tampon le supprime", async () => {
      const id = await publishRecipe(app, lea);
      expect((await call(app, lea, "POST", `/v1/recipes/${id}/stamps`, {})).status).toBe(403);
      const draft = await call(app, lea, "POST", "/v1/recipes", recipeInput({ title: "Brouillon", ingredients: [], steps: [] }));
      expect((await call(app, malik, "POST", `/v1/recipes/${draft.body.id}/stamps`, {})).status).toBe(404);

      const stamp = await call(app, malik, "POST", `/v1/recipes/${id}/stamps`, { rating: 3 });
      expect((await call(app, jo, "DELETE", `/v1/stamps/${stamp.body.stamp.id}`)).status).toBe(403);
      expect((await call(app, malik, "DELETE", `/v1/stamps/${stamp.body.stamp.id}`)).status).toBe(200);
      expect((await call(app, lea, "GET", `/v1/recipes/${id}`)).body).toMatchObject({ stampersCount: 0, ratingAvg: null });
    });

    it("tampons : 3 pushs par heure, puis un seul push qui les regroupe (les notifications restent dans la liste)", async () => {
      const id = await publishRecipe(app, lea);
      await call(app, lea, "POST", "/v1/me/push-tokens", { token: "ExponentPushToken[lea-test-1]", platform: "android" });
      const others = [malik, jo, await signUp(app, newUser("a")), await signUp(app, newUser("b")), await signUp(app, newUser("c"))];
      for (const who of others) await call(app, who, "POST", `/v1/recipes/${id}/stamps`, {});
      expect((await call(app, lea, "GET", "/v1/notifications")).body.items).toHaveLength(5);
      expect(app.pusher.sent).toHaveLength(4);
      expect(app.pusher.sent.slice(0, 3).every((m) => m.data?.grouped === false)).toBe(true);
      expect(app.pusher.sent[3]).toMatchObject({
        body: "4 tampons sur tes recettes en une heure !",
        data: { grouped: true, type: "stamp", notificationId: null },
      });
    });

    it("les réglages de notifications coupent le push", async () => {
      const id = await publishRecipe(app, lea);
      await call(app, lea, "POST", "/v1/me/push-tokens", { token: "ExponentPushToken[lea-test-1]", platform: "android" });
      await call(app, lea, "PATCH", "/v1/me/preferences", { notificationPrefs: { stamp: false } });
      await call(app, malik, "POST", `/v1/recipes/${id}/stamps`, {});
      expect(app.pusher.sent).toHaveLength(0);
      expect((await call(app, lea, "GET", "/v1/me")).body.preferences.notificationPrefs).toMatchObject({ stamp: false, comment: true });
    });
  });

  describe("commentaires", () => {
    it("fil de commentaires à un niveau, réponses rattachées à la racine", async () => {
      const id = await publishRecipe(app, lea);
      const root = await call(app, malik, "POST", `/v1/recipes/${id}/comments`, { body: "Muscade dans la sauce ?" });
      expect(root.status).toBe(201);
      const reply = await call(app, lea, "POST", `/v1/recipes/${id}/comments`, { body: "Oui, à la fin.", parentId: root.body.id });
      const replyToReply = await call(app, malik, "POST", `/v1/recipes/${id}/comments`, { body: "Merci !", parentId: reply.body.id });
      expect(replyToReply.body.parentId).toBe(root.body.id);

      const thread = await call(app, jo, "GET", `/v1/recipes/${id}/comments`);
      expect(thread.body.items).toHaveLength(1);
      expect(thread.body.items[0].replies.map((r: { body: string }) => r.body)).toEqual(["Oui, à la fin.", "Merci !"]);
      expect((await call(app, jo, "GET", `/v1/recipes/${id}`)).body.commentCount).toBe(3);

      const types = (await call(app, malik, "GET", "/v1/notifications")).body.items.map((n: { type: string }) => n.type);
      expect(types).toEqual(["reply"]);
      // Léa : le commentaire sur sa recette, puis la réponse de Malik à sa propre réponse.
      expect((await call(app, lea, "GET", "/v1/notifications")).body.items.map((n: { type: string }) => n.type)).toEqual([
        "reply",
        "comment",
      ]);
    });

    it("modifier : l'auteur seulement ; supprimer : l'auteur ou l'auteur de la recette", async () => {
      const id = await publishRecipe(app, lea);
      const c = await call(app, malik, "POST", `/v1/recipes/${id}/comments`, { body: "Premier" });
      expect((await call(app, lea, "PATCH", `/v1/comments/${c.body.id}`, { body: "Modifié" })).status).toBe(403);
      expect((await call(app, malik, "PATCH", `/v1/comments/${c.body.id}`, { body: "Modifié" })).status).toBe(200);
      const [edited] = (await call(app, jo, "GET", `/v1/recipes/${id}/comments`)).body.items;
      expect(edited.body).toBe("Modifié");
      expect(edited.editedAt).not.toBeNull();
      expect((await call(app, jo, "DELETE", `/v1/comments/${c.body.id}`)).status).toBe(403);
      expect((await call(app, lea, "DELETE", `/v1/comments/${c.body.id}`)).status).toBe(200);
    });

    it("pas de commentaires sur une recette qu'on ne peut pas voir", async () => {
      const id = await publishRecipe(app, lea, { visibility: "followers" });
      expect((await call(app, malik, "GET", `/v1/recipes/${id}/comments`)).status).toBe(404);
      expect((await call(app, malik, "POST", `/v1/recipes/${id}/comments`, { body: "Coucou" })).status).toBe(404);
    });
  });

  describe("accueil", () => {
    it("fil des amis : leurs recettes et leurs tampons, du plus récent au plus ancien", async () => {
      const id = await publishRecipe(app, lea);
      await call(app, malik, "POST", `/v1/users/${lea.username}/follow`);
      await call(app, malik, "POST", `/v1/users/${jo.username}/follow`);
      await call(app, jo, "POST", `/v1/recipes/${id}/stamps`, { rating: 5, comment: "Validé" });
      await publishRecipe(app, malik, { title: "Ma propre recette" });

      const feed = await call(app, malik, "GET", "/v1/feed/friends");
      expect(feed.status).toBe(200);
      expect(feed.body.items.map((i: { type: string; user: { username: string } }) => [i.type, i.user.username])).toEqual([
        ["stamp", jo.username],
        ["recipe", lea.username],
      ]);
      expect(feed.body.items[0].stamp).toMatchObject({ rating: 5, comment: "Validé" });

      const page = await call(app, malik, "GET", "/v1/feed/friends?limit=1");
      expect(page.body.items).toHaveLength(1);
      const next = await call(app, malik, "GET", `/v1/feed/friends?limit=1&cursor=${page.body.nextCursor}`);
      expect(next.body.items[0].type).toBe("recipe");
    });

    it("pour toi : suggestions filtrées par régime et allergies, tendances, amis", async () => {
      await publishRecipe(app, lea, { title: "Gratin de poireaux" });
      await publishRecipe(app, lea, {
        title: "Salade de tomates",
        dishType: "main",
        diets: ["vegan", "vegetarian"],
        ingredients: [{ ingredientId: null, name: "tomates", quantity: 4, unit: "piece", note: null, group: null, isMain: true }],
      });
      await call(app, malik, "PATCH", "/v1/me/preferences", { allergies: ["milk"] });
      const { status, body } = await call(app, malik, "GET", "/v1/feed/for-you");
      expect(status).toBe(200);
      expect(["morning", "noon", "afternoon", "evening"]).toContain(body.moment);
      const all = [...body.tonight, ...body.seasonal, ...body.trending].map((r: { title: string }) => r.title);
      expect(all).not.toContain("Gratin de poireaux");
    });
  });
});
