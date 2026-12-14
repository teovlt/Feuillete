import { expoClient } from "@better-auth/expo/client";
import { APP_SLUG } from "@feuillete/shared";
import { adminClient, usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";

import { API_URL } from "./config";
import { forgetLocalData } from "./local-data";

/** Client Better Auth : sur téléphone, la session est gardée dans le trousseau sécurisé (expo-secure-store). */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [expoClient({ scheme: APP_SLUG, storagePrefix: APP_SLUG, storage: SecureStore }), usernameClient(), adminClient()],
});

export const { useSession } = authClient;

/** Déconnexion : les copies hors ligne (compte, recettes enregistrées) quittent aussi le téléphone. */
export async function signOut(): Promise<void> {
  await forgetLocalData();
  await authClient.signOut();
}

export { authErrorField, authErrorMessage } from "./auth-errors";

/** Connexion ou inscription avec Google (navigateur sécurisé, puis retour dans l'app par le lien feuillete://). */
export async function signInWithGoogle() {
  return authClient.signIn.social({ provider: "google", callbackURL: "/" });
}
