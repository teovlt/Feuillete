import { type Me, meSchema } from "@feuillete/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { api, isOfflineError } from "./api";
import { useSession } from "./auth-client";
import { localKey } from "./local-data";

/** La clé contient l'id du compte : un changement de compte ne montre jamais les données du précédent. */
export const meQueryKey = (userId: string | null) => ["me", userId] as const;

/** Dernière copie de mon compte gardée sur le téléphone, si elle est lisible. */
async function storedMe(userId: string): Promise<Me | null> {
  try {
    const raw = await AsyncStorage.getItem(localKey("me", userId));
    const parsed = meSchema.safeParse(raw ? JSON.parse(raw) : null);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Mon compte (GET /v1/me) : profil, préférences et état de l'onboarding. Désactivé sans session.
 * Gardé sur le téléphone : ouverte sans réseau, l'app retrouve le carnet (et les recettes enregistrées).
 */
export function useMe() {
  const { data: session } = useSession();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: meQueryKey(userId),
    enabled: userId !== null,
    queryFn: async () => {
      try {
        const me = await api.me();
        void AsyncStorage.setItem(localKey("me", userId!), JSON.stringify(me)).catch(() => undefined);
        return me;
      } catch (error) {
        const stored = isOfflineError(error) ? await storedMe(userId!) : null;
        if (stored) return stored;
        throw error;
      }
    },
  });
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
