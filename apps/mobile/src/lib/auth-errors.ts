/** Messages d'erreur d'authentification en français (codes Better Auth). */
const AUTH_ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Email ou mot de passe incorrect.",
  USER_ALREADY_EXISTS: "Un compte existe déjà avec cet email.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Un compte existe déjà avec cet email.",
  USERNAME_IS_ALREADY_TAKEN: "Ce pseudo est déjà pris.",
  USERNAME_IS_ALREADY_TAKEN_PLEASE_TRY_ANOTHER: "Ce pseudo est déjà pris.",
  PASSWORD_TOO_SHORT: "Mot de passe trop court (10 caractères minimum).",
  TERMS_NOT_ACCEPTED: "Il faut accepter les conditions pour créer un compte.",
  INVALID_TOKEN: "Ce lien n'est plus valable. Demande un nouveau lien.",
  PROVIDER_NOT_FOUND: "La connexion avec Google n'est pas disponible pour le moment.",
  // Réglages du compte (lot 5) : changer le mot de passe, supprimer le compte.
  INVALID_PASSWORD: "Mot de passe incorrect.",
  PASSWORD_TOO_LONG: "Mot de passe trop long (128 caractères maximum).",
  SESSION_EXPIRED: "Pour ta sécurité, reconnecte-toi puis réessaie.",
  CREDENTIAL_ACCOUNT_NOT_FOUND: "Ton compte n'a pas de mot de passe : il se connecte avec Google.",
};

export function authErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined): string {
  if (!error) return "Une erreur est survenue.";
  if (error.code && AUTH_ERRORS[error.code]) return AUTH_ERRORS[error.code]!;
  if (error.status === 429) return "Trop d'essais, réessaie dans une minute.";
  if (error.status === 0 || error.message?.includes("Network")) return "Impossible de joindre le serveur.";
  return error.message ?? "Une erreur est survenue.";
}

/** Champ du formulaire concerné par une erreur d'authentification, pour l'afficher sous ce champ plutôt qu'en bas. */
export function authErrorField(error: { code?: string } | null | undefined): "username" | "email" | "password" | null {
  switch (error?.code) {
    case "USERNAME_IS_ALREADY_TAKEN":
    case "USERNAME_IS_ALREADY_TAKEN_PLEASE_TRY_ANOTHER":
      return "username";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "email";
    case "PASSWORD_TOO_SHORT":
    case "PASSWORD_TOO_LONG":
    case "INVALID_PASSWORD":
      return "password";
    default:
      return null;
  }
}
