import { HttpError } from "./errors";

/** Curseur opaque (base64url d'un JSON) : l'app le renvoie tel quel pour la page suivante. */
export function encodeCursor(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

export function decodeCursor<T>(cursor: string | undefined, guard: (v: unknown) => v is T): T | null {
  if (!cursor) return null;
  try {
    const value: unknown = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    if (guard(value)) return value;
  } catch {
    // curseur illisible : traité comme invalide ci-dessous
  }
  throw new HttpError(400, "INVALID_CURSOR", "Curseur de pagination invalide.");
}

/** Curseur chronologique : date + identifiant pour départager. */
export type TimeCursor = { t: string; id: string };
export const isTimeCursor = (v: unknown): v is TimeCursor =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as TimeCursor).t === "string" &&
  typeof (v as TimeCursor).id === "string" &&
  !Number.isNaN(Date.parse((v as TimeCursor).t));

/** Curseur de classement : simple décalage. */
export type OffsetCursor = { o: number };
export const isOffsetCursor = (v: unknown): v is OffsetCursor =>
  typeof v === "object" &&
  v !== null &&
  Number.isInteger((v as OffsetCursor).o) &&
  (v as OffsetCursor).o >= 0 &&
  (v as OffsetCursor).o <= 10_000;

/** Coupe la page demandée (on lit limit + 1 lignes pour savoir s'il y a une suite). */
export function paginate<T>(rows: T[], limit: number, cursorOf: (last: T) => unknown) {
  const items = rows.slice(0, limit);
  const nextCursor = rows.length > limit && items.length ? encodeCursor(cursorOf(items[items.length - 1]!)) : null;
  return { items, nextCursor };
}

export const iso = (d: Date | string) => (d instanceof Date ? d.toISOString() : new Date(d).toISOString());
