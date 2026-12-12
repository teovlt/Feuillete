/**
 * Email saisi sur la connexion, repris par « Mot de passe oublié ». Gardé en mémoire plutôt que passé en paramètre
 * de route : sur le web, un paramètre finirait dans l'adresse (historique, partage d'écran, journaux).
 */
let pending = "";

export function handOffEmail(email: string) {
  pending = email.trim();
}

/** Lit l'email transmis une seule fois. */
export function takeHandedOffEmail(): string {
  const email = pending;
  pending = "";
  return email;
}
