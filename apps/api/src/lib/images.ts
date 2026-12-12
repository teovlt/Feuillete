import sharp from "sharp";

import { HttpError } from "./errors";

/** Formats acceptés en entrée. Le SVG (XSS stocké) et le GIF sont refusés (docs/REFONTE.md §2, faille 8). */
const ACCEPTED = new Set(["jpeg", "png", "webp", "heif"]);
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_SIDE = 1600;

export type ProcessedImage = { data: Buffer; width: number; height: number };

/**
 * Vérifie le vrai format du fichier (pas son extension), redresse selon l'orientation, réduit à 1 600 px
 * et réencode en WebP. Les métadonnées (EXIF, localisation) ne sont pas recopiées (docs/SPEC.md §9).
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  let format: string | undefined;
  try {
    ({ format } = await sharp(input, { limitInputPixels: 50_000_000 }).metadata());
  } catch {
    throw new HttpError(415, "UNSUPPORTED_IMAGE", "Ce fichier n'est pas une image lisible.");
  }
  if (!format || !ACCEPTED.has(format)) throw new HttpError(415, "UNSUPPORTED_IMAGE", "Formats acceptés : JPEG, PNG, WebP ou HEIC.");

  const { data, info } = await sharp(input, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
