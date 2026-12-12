import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

import { type RecipeForm } from "./form";

/**
 * Brouillons gardés sur le téléphone (docs/SPEC.md §10 : les brouillons sont stockés localement et synchronisés
 * au retour du réseau). Un fichier JSON par compte dans le dossier Documents de l'app (expo-file-system), qui
 * survit à la fermeture de l'app ; sur la version web de dev, localStorage. Deux comptes sur le même téléphone
 * ne voient pas les brouillons de l'autre. SecureStore n'est pas utilisé : un brouillon peut dépasser sa taille limite.
 */

export type StoredDraft = {
  version: 1;
  form: RecipeForm;
  /** Dernier enregistrement sur le téléphone (ms). */
  savedAt: number;
  /** Corps envoyé au serveur lors de la dernière synchronisation réussie (JSON), null si jamais synchronisé. */
  syncedPayload: string | null;
};

type DraftMap = Record<string, StoredDraft>;

const fileName = (userId: string) => `feuillete-drafts-${userId}.json`.replace(/[^\w.-]/g, "_");

async function readRaw(userId: string): Promise<string | null> {
  if (Platform.OS === "web") return globalThis.localStorage?.getItem(fileName(userId)) ?? null;
  const file = new File(Paths.document, fileName(userId));
  return file.exists ? file.text() : null;
}

async function writeRaw(userId: string, json: string): Promise<void> {
  if (Platform.OS === "web") {
    globalThis.localStorage?.setItem(fileName(userId), json);
    return;
  }
  const file = new File(Paths.document, fileName(userId));
  if (!file.exists) file.create();
  await file.write(json);
}

function parse(raw: string | null): DraftMap {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return {};
    const out: DraftMap = {};
    for (const [id, d] of Object.entries(value as Record<string, Partial<StoredDraft>>)) {
      if (d?.version === 1 && d.form && typeof d.form.id === "string") out[id] = d as StoredDraft;
    }
    return out;
  } catch {
    return {};
  }
}

// Les écritures d'un compte passent l'une après l'autre (lecture, modification, écriture) : pas d'écrasement.
const queues = new Map<string, Promise<unknown>>();
function queued<T>(userId: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(userId) ?? Promise.resolve()).then(task, task);
  queues.set(
    userId,
    run.catch(() => undefined),
  );
  return run;
}

async function update(userId: string, change: (map: DraftMap) => DraftMap): Promise<void> {
  await queued(userId, async () => writeRaw(userId, JSON.stringify(change(parse(await readRaw(userId))))));
}

export async function listDrafts(userId: string): Promise<StoredDraft[]> {
  const map = await queued(userId, async () => parse(await readRaw(userId)));
  return Object.values(map).sort((a, b) => b.savedAt - a.savedAt);
}

export async function loadDraft(userId: string, id: string): Promise<StoredDraft | null> {
  const map = await queued(userId, async () => parse(await readRaw(userId)));
  return map[id] ?? null;
}

export async function saveDraft(userId: string, draft: Omit<StoredDraft, "version" | "savedAt"> & { savedAt?: number }): Promise<void> {
  await update(userId, (map) => ({ ...map, [draft.form.id]: { version: 1, savedAt: Date.now(), ...draft } }));
}

export async function deleteDraft(userId: string, id: string): Promise<void> {
  await update(userId, (map) => {
    const next = { ...map };
    delete next[id];
    return next;
  });
}
