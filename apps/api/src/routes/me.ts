import { meSchema } from "@feuillete/shared";
import { eq } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { type Db } from "../db/client";
import { profile } from "../db/schema";

export const meRoutes: FastifyPluginAsyncZod<{ db: Db }> = async (app, { db }) => {
  app.get("/v1/me", { preHandler: app.requireSession, schema: { response: { 200: meSchema } } }, async (request) => {
    const { user } = request.session!;
    let row = await db.query.profile.findFirst({ where: eq(profile.userId, user.id) });
    if (!row) {
      // Filet de sécurité : le profil est normalement créé à l'inscription.
      [row] = await db.insert(profile).values({ userId: user.id }).onConflictDoNothing().returning();
      row ??= await db.query.profile.findFirst({ where: eq(profile.userId, user.id) });
    }
    const u = user as typeof user & { username?: string | null; role?: string | null };
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      username: u.username ?? null,
      image: u.image ?? null,
      role: u.role ?? null,
      profile: {
        bio: row?.bio ?? null,
        city: row?.city ?? null,
        isPrivate: row?.isPrivate ?? false,
        onboarded: Boolean(row?.onboardedAt),
      },
    };
  });
};
