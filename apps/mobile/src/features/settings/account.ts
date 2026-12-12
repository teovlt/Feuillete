import { authClient } from "@/lib/auth-client";

/** Erreur d'authentification telle que la renvoie le client Better Auth. */
export type AuthFailure = { code?: string; message?: string; status?: number };

type Result = { error: AuthFailure | null };

function failure(error: unknown): AuthFailure {
  return { status: 0, message: error instanceof Error ? error.message : "Network error" };
}

/**
 * Le compte a-t-il un mot de passe (inscription par email) ? Un compte Google n'en a pas : la suppression se
 * confirme alors par une connexion récente, que Better Auth vérifie.
 */
export async function hasPassword(): Promise<boolean> {
  const { data } = await authClient.listAccounts();
  return (data ?? []).some((a) => a.providerId === "credential");
}

/** Changer de mot de passe (le mot de passe actuel est exigé) ; les autres appareils sont déconnectés. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<Result> {
  try {
    const { error } = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
    return { error: error ?? null };
  } catch (e) {
    return { error: failure(e) };
  }
}

/**
 * Supprimer le compte (Play Store) : Better Auth exige le mot de passe, ou une connexion de moins d'un jour.
 * L'API efface ensuite les photos et toutes les données liées (cascade).
 */
export async function deleteAccount(password?: string): Promise<Result> {
  try {
    const { error } = await authClient.deleteUser(password ? { password } : {});
    return { error: error ?? null };
  } catch (e) {
    return { error: failure(e) };
  }
}
