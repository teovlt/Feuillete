import { type Auth } from "./auth";
import { type Db } from "./db/client";
import { type Env } from "./env";
import { type Mailer } from "./lib/mailer";
import { type Pusher } from "./lib/push";
import { type Storage } from "./lib/storage";

/** Ce dont les routes ont besoin, injecté par buildApp (remplaçable dans les tests). */
export type Deps = { db: Db; env: Env; auth: Auth; storage: Storage; mailer: Mailer; pusher: Pusher };

/** URL publique d'une photo : clé d'envoi → /media/…, URL complète (photo Google) laissée telle quelle. */
export function mediaUrl(env: Env, key: string | null | undefined): string | null {
  if (!key) return null;
  if (/^https:\/\//.test(key)) return key;
  return `${env.BETTER_AUTH_URL.replace(/\/$/, "")}/media/${key}`;
}

export const shareBase = (env: Env) => (env.SHARE_BASE_URL ?? env.BETTER_AUTH_URL).replace(/\/$/, "");
