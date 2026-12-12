import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useState } from "react";

import { useSession } from "./auth-client";

/** Clé de stockage propre au compte : deux comptes sur le même téléphone ne voient pas les listes de l'autre. */
function storageKey(name: string, userId: string): string {
  return `feuillete.${name}.${userId}`.replace(/[^\w.-]/g, "_");
}

async function read(key: string): Promise<string[]> {
  try {
    const raw = await SecureStore.getItemAsync(key);
    const value: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Petite liste de textes gardée sur le téléphone, par compte (recherches récentes, contenu du frigo).
 * Les plus récents d'abord, sans doublon (casse ignorée), `max` éléments au plus.
 */
export function useStoredList(name: string, max: number) {
  const { data: session } = useSession();
  const key = session ? storageKey(name, session.user.id) : null;
  const [items, setItems] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    if (!key) return;
    void read(key).then((stored) => {
      if (alive) setItems(stored.slice(0, max));
    });
    return () => {
      alive = false;
    };
  }, [key, max]);

  const save = useCallback(
    (update: (current: string[]) => string[]) => {
      setItems((current) => {
        const next = update(current).slice(0, max);
        if (key) void SecureStore.setItemAsync(key, JSON.stringify(next)).catch(() => undefined);
        return next;
      });
    },
    [key, max],
  );

  const add = useCallback(
    (...values: string[]) =>
      save((current) => {
        const fresh = values.map((v) => v.trim()).filter(Boolean);
        const lower = new Set(fresh.map((v) => v.toLowerCase()));
        return [...fresh, ...current.filter((v) => !lower.has(v.toLowerCase()))];
      }),
    [save],
  );
  const remove = useCallback((value: string) => save((current) => current.filter((v) => v !== value)), [save]);
  const clear = useCallback(() => save(() => []), [save]);

  return { items, add, remove, clear };
}
