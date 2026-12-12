import { type Me } from "@feuillete/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./api";
import { useSession } from "./auth-client";

/** La clé contient l'id du compte : un changement de compte ne montre jamais les données du précédent. */
export const meQueryKey = (userId: string | null) => ["me", userId] as const;

/** Mon compte (GET /v1/me) : profil, préférences et état de l'onboarding. Désactivé sans session. */
export function useMe() {
  const { data: session } = useSession();
  const userId = session?.user.id ?? null;
  return useQuery({ queryKey: meQueryKey(userId), queryFn: api.me, enabled: userId !== null });
}

/** Remplace le cache de « moi » par la réponse d'une écriture (onboarding, profil). */
export function useSetMe() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  return (me: Me) => queryClient.setQueryData(meQueryKey(session?.user.id ?? null), me);
}

/** Le compte est prêt pour l'app : onboarding fini et @pseudo choisi (absent après une inscription Google). */
export function isOnboarded(me: Me | undefined): boolean {
  return Boolean(me?.profile.onboarded && me.username);
}
