import { and, eq, sql } from "drizzle-orm";

import { createAuth } from "../auth";
import { loadEnv } from "../env";
import { logMailer } from "../lib/mailer";
import { localStorage } from "../lib/storage";
import { refreshRecipeStats } from "../services/recipes";
import { createDb } from "./client";
import { comment, follow, notification, profile, recipe, stamp, user } from "./schema";
import { OFFICIAL_ACCOUNT, seedIngredients, seedOfficialRecipes } from "./seed/content";

/**
 * Comptes de démonstration pour le développement : abonnements, tampons, commentaires, un compte privé.
 * Refuse de tourner en production. Mot de passe commun : DEMO_PASSWORD (par défaut « feuillete-demo »).
 */
const env = loadEnv();
if (env.NODE_ENV === "production") throw new Error("Les comptes de démonstration ne vont jamais en production.");

const PASSWORD = process.env.DEMO_PASSWORD ?? "feuillete-demo";
const PEOPLE = [
  {
    name: "Léa Martin",
    username: "lea.cuisine",
    bio: "Cuisine de tous les jours, en 30 minutes chrono.",
    city: "Nantes",
    isPrivate: false,
  },
  { name: "Malik Benali", username: "malik.mijote", bio: "Plats qui mijotent et grandes tablées.", city: "Lyon", isPrivate: false },
  { name: "Camille Roux", username: "camille.patisse", bio: "Le sucre, c'est la vie.", city: "Lille", isPrivate: true },
  { name: "Jo Lambert", username: "jo.vege", bio: "Végé et curieux.", city: "Bordeaux", isPrivate: false, diets: ["vegetarian" as const] },
];

const { db, client } = createDb(env.DATABASE_URL, { max: 2 });
try {
  await seedIngredients(db);
  await seedOfficialRecipes(db, { storage: localStorage(env.UPLOAD_DIR) });
  const auth = createAuth(db, env, { mailer: logMailer(console), storage: localStorage(env.UPLOAD_DIR) });

  const ids: Record<string, string> = {};
  for (const p of PEOPLE) {
    const email = `${p.username.replace(".", "-")}@demo.feuillete.app`;
    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
    if (existing) {
      ids[p.username] = existing.id;
      continue;
    }
    const res = await auth.api.signUpEmail({
      body: { name: p.name, email, password: PASSWORD, username: p.username, acceptTerms: true } as never,
    });
    ids[p.username] = res.user.id;
    await db
      .update(profile)
      .set({ bio: p.bio, city: p.city, isPrivate: p.isPrivate, onboardedAt: new Date() })
      .where(eq(profile.userId, res.user.id));
  }

  const [lea, malik, camille, jo] = PEOPLE.map((p) => ids[p.username]!);
  const follows: [string, string, "accepted" | "pending"][] = [
    [lea!, malik!, "accepted"],
    [malik!, lea!, "accepted"],
    [jo!, lea!, "accepted"],
    [lea!, jo!, "accepted"],
    [lea!, camille!, "accepted"],
    [jo!, camille!, "pending"],
    ...[lea!, malik!, camille!, jo!].map((id) => [id, OFFICIAL_ACCOUNT.id, "accepted"] as [string, string, "accepted"]),
  ];
  for (const [follower, followee, status] of follows)
    await db.insert(follow).values({ followerId: follower, followeeId: followee, status }).onConflictDoNothing();
  // Les notifications de ces abonnements (sans push), pour que l'écran Notifications ne soit pas vide en démo.
  if (!(await db.select({ n: sql<number>`count(*)::int` }).from(notification))[0]?.n) {
    const demo = new Set([lea, malik, camille, jo]);
    await db.insert(notification).values(
      follows
        .filter(([, followee]) => demo.has(followee))
        .map(([follower, followee, status], i) => ({
          userId: followee,
          actorId: follower,
          type: status === "pending" ? ("follow_request" as const) : ("follow" as const),
          createdAt: new Date(Date.now() - (i + 1) * 5 * 3_600_000),
        })),
    );
  }

  const byTitle = async (title: string) =>
    (
      await db
        .select({ id: recipe.id })
        .from(recipe)
        .where(and(eq(recipe.authorId, OFFICIAL_ACCOUNT.id), eq(recipe.title, title)))
    )[0]!.id;
  const stamps: [string, string, number | null, string | null][] = [
    [malik!, "Bœuf bourguignon", 5, "Fait pour 10 dimanche dernier, rien n'est resté."],
    [lea!, "Gratin de poireaux au comté", 5, "Les enfants en ont repris deux fois."],
    [lea!, "Gratin de poireaux au comté", 4, null],
    [jo!, "Dahl de lentilles corail", 5, "Avec un peu de lait de coco en plus, parfait."],
    [jo!, "Curry de pois chiches et patate douce", 4, null],
    [camille!, "Tarte Tatin", 5, "Le caramel au beurre salé change tout."],
    [lea!, "Velouté de potimarron au lait de coco", 4, null],
    [malik!, "Tartiflette", 5, null],
    [jo!, "Velouté de potimarron au lait de coco", 5, "Avec des graines de courge grillées dessus."],
  ];
  if (!(await db.select({ n: sql<number>`count(*)::int` }).from(stamp))[0]?.n) {
    for (const [who, title, rating, text] of stamps) {
      const id = await byTitle(title);
      await db.insert(stamp).values({ recipeId: id, userId: who, rating, comment: text });
      await refreshRecipeStats(db, id);
    }
    const gratin = await byTitle("Gratin de poireaux au comté");
    await db.insert(comment).values([
      { recipeId: gratin, authorId: malik!, body: "Tu mets la muscade dans la sauce ou à la fin ?" },
      { recipeId: await byTitle("Mousse au chocolat"), authorId: camille!, body: "Une pincée de fleur de sel sur le dessus, essayez !" },
    ]);
    await refreshRecipeStats(db, gratin);
  }
  console.warn(
    `Comptes de démo prêts (mot de passe : ${process.env.DEMO_PASSWORD ? "DEMO_PASSWORD" : "feuillete-demo"}) : ${PEOPLE.map((p) => "@" + p.username).join(", ")}.`,
  );
} finally {
  await client.end({ timeout: 5 });
}
