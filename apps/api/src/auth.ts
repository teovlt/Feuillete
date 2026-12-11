import { expo } from "@better-auth/expo";
import { APP_NAME, APP_SLUG, usernameSchema } from "@feuillete/shared";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { admin, username } from "better-auth/plugins";

import { type Db } from "./db/client";
import { account, profile, session, user, verification } from "./db/schema";
import { type Env } from "./env";

/**
 * Authentification (Better Auth) : email + mot de passe, Google si configuré, sessions révocables.
 * L'app Expo stocke le cookie de session dans le trousseau sécurisé (plugin expo).
 */
export function createAuth(db: Db, env: Env) {
  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
      : {};

  return betterAuth({
    appName: APP_NAME,
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "pg", schema: { user, session, account, verification } }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    socialProviders: google,
    user: {
      // Suppression du compte depuis l'app : obligatoire pour le Play Store.
      deleteUser: { enabled: true },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 60, // 60 jours
      updateAge: 60 * 60 * 24, // prolongée au plus une fois par jour
    },
    trustedOrigins: [
      `${APP_SLUG}://`,
      ...env.CORS_ORIGINS,
      ...(env.NODE_ENV === "production" ? [] : ["exp://", "exp://**", "exp://192.168.*.*:*/**"]),
    ],
    advanced: {
      // Better Auth coupe la vérification d'origine (CSRF) quand NODE_ENV=test : on la force partout
      // pour que les tests vérifient le vrai comportement de production.
      disableOriginCheck: false,
    },
    rateLimit: {
      enabled: env.NODE_ENV === "production",
      window: 60,
      max: 100,
    },
    plugins: [
      expo(),
      username({
        minUsernameLength: 3,
        maxUsernameLength: 24,
        usernameValidator: (value) => usernameSchema.safeParse(value).success,
      }),
      admin(),
    ],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // Les CGU doivent être acceptées pour créer un compte (docs/SPEC.md §4).
        if (ctx.path === "/sign-up/email" && (ctx.body as { acceptTerms?: unknown } | undefined)?.acceptTerms !== true) {
          throw new APIError("BAD_REQUEST", {
            code: "TERMS_NOT_ACCEPTED",
            message: "Il faut accepter les conditions pour créer un compte.",
          });
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          after: async (created) => {
            await db.insert(profile).values({ userId: created.id, termsAcceptedAt: new Date() }).onConflictDoNothing();
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
