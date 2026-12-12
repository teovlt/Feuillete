import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

/** Côté le plus long d'une photo envoyée (docs/SPEC.md §10 : 1600 px maximum, WebP). */
export const MAX_PHOTO_SIDE = 1600;

export type PickedPhoto = { uri: string; width: number; height: number };
export type PhotoSource = "library" | "camera";

export type PickResult = { photo: PickedPhoto } | { canceled: true } | { denied: true };

/**
 * Choisir une photo dans la galerie (sélecteur du système, sans permission sur Android récent) ou en prendre une
 * (la permission de l'appareil photo est demandée à ce moment-là, après l'explication de la feuille).
 * Les métadonnées EXIF ne sont pas lues ; le serveur les retire de toute façon.
 */
export async function pickPhoto(source: PhotoSource): Promise<PickResult> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.9, exif: false };
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { denied: true };
  }
  const result = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return { canceled: true };
  return { photo: { uri: asset.uri, width: asset.width, height: asset.height } };
}

/**
 * Réduit la photo à 1600 px sur son côté le plus long et la réencode en WebP avant l'envoi (moins de données
 * mobiles). En cas d'échec, la photo d'origine part telle quelle : le serveur la réencode de toute façon.
 */
export async function preparePhoto(photo: PickedPhoto): Promise<{ uri: string; type: string; name: string }> {
  try {
    const context = ImageManipulator.manipulate(photo.uri);
    const longest = Math.max(photo.width, photo.height);
    if (longest > MAX_PHOTO_SIDE) {
      context.resize(photo.width >= photo.height ? { width: MAX_PHOTO_SIDE } : { height: MAX_PHOTO_SIDE });
    }
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ compress: 0.82, format: SaveFormat.WEBP });
    return { uri: saved.uri, type: "image/webp", name: "photo.webp" };
  } catch {
    return { uri: photo.uri, type: "image/jpeg", name: "photo.jpg" };
  }
}
