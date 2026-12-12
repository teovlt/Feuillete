import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

/** Stockage des photos. Le pilote local suffit au développement et à un premier serveur ; un stockage objet le remplacera. */
export interface Storage {
  put(key: string, data: Buffer): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
  /** Supprime tous les fichiers d'un utilisateur (suppression de compte). */
  deletePrefix(prefix: string): Promise<void>;
}

const SAFE_KEY = /^[A-Za-z0-9/_.-]+$/;

export function localStorage(root: string): Storage {
  const base = resolve(root);
  const pathOf = (key: string) => {
    const path = resolve(base, key);
    // Jamais en dehors du dossier : refuse « .. », chemins absolus et caractères inattendus.
    if (!SAFE_KEY.test(key) || key.includes("..") || !path.startsWith(base + sep)) throw new Error(`Clé de stockage invalide : ${key}`);
    return path;
  };
  return {
    async put(key, data) {
      const path = pathOf(key);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, data);
    },
    async get(key) {
      try {
        return await readFile(pathOf(key));
      } catch {
        return null;
      }
    },
    async delete(key) {
      await rm(pathOf(key), { force: true });
    },
    async deletePrefix(prefix) {
      const path = pathOf(prefix.replace(/\/$/, ""));
      if ((await stat(path).catch(() => null))?.isDirectory()) await rm(path, { recursive: true, force: true });
    },
  };
}

/** Stockage en mémoire pour les tests. */
export function memoryStorage(): Storage & { files: Map<string, Buffer> } {
  const files = new Map<string, Buffer>();
  return {
    files,
    async put(key, data) {
      files.set(key, data);
    },
    async get(key) {
      return files.get(key) ?? null;
    },
    async delete(key) {
      files.delete(key);
    },
    async deletePrefix(prefix) {
      for (const key of files.keys()) if (key.startsWith(prefix)) files.delete(key);
    },
  };
}

export const joinKey = (...parts: string[]) =>
  join(...parts)
    .split(sep)
    .join("/");
