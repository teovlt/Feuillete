import { type UserSummary } from "@feuillete/shared";
import { eq, sql } from "drizzle-orm";
import { type FastifyRequest } from "fastify";

import { type Db } from "../db/client";
import { user } from "../db/schema";
import { type Deps, mediaUrl } from "../deps";
import { type Env } from "../env";
import { notFound } from "../services/access";

/** Identifiant de l'utilisateur connecté (les routes /v1 passent toutes par requireSession). */
export const viewerId = (request: FastifyRequest) => request.session!.user.id;
export const isAdmin = (request: FastifyRequest) => (request.session!.user as { role?: string | null }).role === "admin";

export type RouteOptions = Deps;

export const summaryFields = { id: user.id, name: user.name, username: user.username, image: user.image };

export function toSummary(row: { id: string; name: string; username: string | null; image: string | null }, env: Env): UserSummary {
  return { id: row.id, name: row.name, username: row.username, image: mediaUrl(env, row.image) };
}

/** Trouve un compte actif par pseudo (insensible à la casse), sinon 404. */
export async function findUserByUsername(db: Db, username: string) {
  const [row] = await db
    .select({ ...summaryFields, banned: user.banned })
    .from(user)
    .where(eq(user.username, username.trim().toLowerCase()))
    .limit(1);
  if (!row || row.banned) throw notFound("Ce carnet est introuvable.");
  return row;
}

/** Statut de mon abonnement à `other` : none, pending ou accepted. */
export const followingStatus = (viewer: string, other: unknown) =>
  sql<
    "none" | "pending" | "accepted"
  >`coalesce((select f.status::text from follow f where f.follower_id = ${viewer} and f.followee_id = ${other}), 'none')`;

/** Rate limit plus strict pour les écritures sociales (commentaires, signalements, abonnements). */
export const writeLimit = (max: number) => ({ rateLimit: { max, timeWindow: "1 minute" } });
