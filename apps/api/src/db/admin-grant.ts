import { eq } from "drizzle-orm";

import { createDb } from "./client";
import { user } from "./schema";

/**
 * Donne (ou retire avec --revoke) le rôle admin à un compte. Seule façon de créer un modérateur :
 * aucun compte ne devient admin tout seul, pas même le premier inscrit (faille 6 de l'audit).
 *   pnpm --filter @feuillete/api admin:grant prenom@exemple.fr
 */
const [email, flag] = process.argv.slice(2);
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL manquant.");
if (!email) throw new Error("Usage : admin:grant <email> [--revoke]");

const { db, client } = createDb(url, { max: 1 });
try {
  const role = flag === "--revoke" ? "user" : "admin";
  const updated = await db.update(user).set({ role }).where(eq(user.email, email.trim().toLowerCase())).returning({ id: user.id });
  if (!updated.length) throw new Error(`Aucun compte avec l'email ${email}.`);
  console.warn(`${email} a maintenant le rôle « ${role} ».`);
} finally {
  await client.end({ timeout: 5 });
}
