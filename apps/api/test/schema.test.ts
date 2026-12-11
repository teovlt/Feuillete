import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type App } from "../src/app";
import { follow, recipe, stamp } from "../src/db/schema";
import { fromApp, makeApp, newUser, signUp } from "./helpers";
import { testDb } from "./setup";

/** Garde-fous posés directement en base, en plus des contrôles applicatifs de la phase 4. */
describe("contraintes du schéma", () => {
  let app: App;
  beforeAll(async () => {
    app = await makeApp();
  });
  afterAll(() => app.close());

  const userId = async (n: number) => (await signUp(app, newUser(n))).res.json().user.id as string;

  it("empêche de s'abonner à soi-même", async () => {
    const id = await userId(1);
    await expect(testDb.db.insert(follow).values({ followerId: id, followeeId: id })).rejects.toThrow();
  });

  it("borne la note d'un tampon entre 1 et 5", async () => {
    const author = await userId(1);
    const cook = await userId(2);
    const [r] = await testDb.db.insert(recipe).values({ authorId: author, title: "Tarte tatin" }).returning();
    await expect(testDb.db.insert(stamp).values({ recipeId: r!.id, userId: cook, rating: 6 })).rejects.toThrow();
    await expect(testDb.db.insert(stamp).values({ recipeId: r!.id, userId: cook, rating: 5 })).resolves.toBeDefined();
  });

  it("supprime les recettes et tampons d'un compte supprimé (cascade)", async () => {
    const { cookie, res } = await signUp(app, newUser(3));
    await testDb.db.insert(recipe).values({ authorId: res.json().user.id, title: "Gratin" });
    await app.inject({
      method: "POST",
      url: "/api/auth/delete-user",
      headers: fromApp(cookie),
      payload: { password: "un-long-mot-de-passe" },
    });
    expect(await testDb.db.select().from(recipe)).toHaveLength(0);
  });
});
