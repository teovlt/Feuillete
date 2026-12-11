import { expoClient } from "@better-auth/expo/client";
import { APP_SLUG } from "@feuillete/shared";
import { adminClient, usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";

import { API_URL } from "./config";

/** Client Better Auth : sur téléphone, la session est gardée dans le trousseau sécurisé (expo-secure-store). */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [expoClient({ scheme: APP_SLUG, storagePrefix: APP_SLUG, storage: SecureStore }), usernameClient(), adminClient()],
});

export const { useSession, signOut } = authClient;

/** Messages d'erreur d'authentification en français (codes Better Auth). */
const AUTH_ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Email ou mot de passe incorrect.",
  USER_ALREADY_EXISTS: "Un compte existe déjà avec cet email.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Un compte existe déjà avec cet email.",
  USERNAME_IS_ALREADY_TAKEN: "Ce pseudo est déjà pris.",
  USERNAME_IS_ALREADY_TAKEN_PLEASE_TRY_ANOTHER: "Ce pseudo est déjà pris.",
  PASSWORD_TOO_SHORT: "Mot de passe trop court (10 caractères minimum).",
  TERMS_NOT_ACCEPTED: "Il faut accepter les conditions pour créer un compte.",
};

export function authErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined): string {
  if (!error) return "Une erreur est survenue.";
  if (error.code && AUTH_ERRORS[error.code]) return AUTH_ERRORS[error.code]!;
  if (error.status === 429) return "Trop d'essais, réessaie dans une minute.";
  if (error.status === 0 || error.message?.includes("Network")) return "Impossible de joindre le serveur.";
  return error.message ?? "Une erreur est survenue.";
}
