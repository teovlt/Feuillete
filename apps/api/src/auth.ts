import { expo } from "@better-auth/expo";
import { APP_NAME, APP_SLUG, usernameSchema } from "@feuillete/shared";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { admin, username } from "better-auth/plugins";

import { type Db } from "./db/client";
import { account, profile, session, user, verification } from "./db/schema";
import { type Env } from "./env";
import { type Mailer } from "./lib/mailer";
import { type Storage } from "./lib/storage";

/**
 * Authentification (Better Auth) : email + mot de passe, Google si configuré, sessions révocables.
 * L'app Expo stocke le cookie de session dans le trousseau sécurisé (plugin expo).
 */
export function createAuth(db: Db, env: Env, { mailer, storage }: { mailer: Mailer; storage: Storage }) {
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
      // Mot de passe oublié : lien valable 1 h, toutes les sessions sont fermées après le changement.
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await mailer.send({
          to: user.email,
          subject: "Ton nouveau mot de passe Feuilleté",
          text: [
            `Bonjour ${user.name},`,
            "",
            "Tu as demandé à changer ton mot de passe. Ouvre ce lien depuis ton téléphone (valable une heure) :",
            url,
            "",
            "Si ce n'est pas toi, ignore ce message : ton mot de passe reste le même.",
            "",
            "À bientôt dans ton carnet,",
            APP_NAME,
          ].join("\n"),
        });
      },
    },
    socialProviders: google,
    user: {
      // Suppression du compte depuis l'app : obligatoire pour le Play Store.
      // Le mot de passe (ou une connexion de moins d'un jour) est exigé ; les tables liées partent en cascade.
      deleteUser: {
        enabled: true,
        afterDelete: async (deleted) => {
          await storage.deletePrefix(`u/${deleted.id}/`);
        },
      },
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
        // Profil, pseudo et photo se modifient par PATCH /v1/me (validé, photo envoyée par soi uniquement).
        if (ctx.path === "/update-user") {
          throw new APIError("FORBIDDEN", { code: "USE_PROFILE_ENDPOINT", message: "Modifie ton profil depuis l'app." });
        }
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
