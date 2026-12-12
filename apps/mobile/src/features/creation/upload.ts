import { type Upload, uploadSchema } from "@feuillete/shared";
import { Platform } from "react-native";

import { authClient } from "@/lib/auth-client";
import { API_URL } from "@/lib/config";

export type UploadErrorCode = "NETWORK" | "TOO_LARGE" | "REJECTED" | "SERVER" | "ABORTED";

export class UploadError extends Error {
  constructor(
    public readonly code: UploadErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export type UploadFile = { uri: string; type: string; name: string };

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/** Message lisible d'une réponse en erreur de POST /v1/uploads. */
export function uploadErrorFor(status: number, body: string): UploadError {
  const message = (parseJson(body) as { error?: { message?: string } } | null)?.error?.message;
  if (status === 0) return new UploadError("NETWORK", "Envoi impossible : vérifie ta connexion.");
  if (status === 413) return new UploadError("TOO_LARGE", message ?? "Photo trop lourde (10 Mo maximum).");
  if (status >= 400 && status < 500) return new UploadError("REJECTED", message ?? "Cette photo n'a pas été acceptée.");
  return new UploadError("SERVER", "Le serveur n'a pas pu enregistrer la photo, réessaie.");
}

async function formDataFor(file: UploadFile): Promise<FormData> {
  const data = new FormData();
  if (Platform.OS === "web") {
    const blob = await (await fetch(file.uri)).blob();
    data.append("file", blob, file.name);
  } else {
    // Forme propre à React Native : le fichier est lu par la couche native au moment de l'envoi.
    data.append("file", file as unknown as Blob);
  }
  return data;
}

/**
 * Envoie une photo en multipart (POST /v1/uploads) avec la session courante. XMLHttpRequest plutôt que fetch :
 * c'est lui qui donne l'avancement de l'envoi (onProgress, de 0 à 1). `abort()` annule (photo retirée).
 */
export function uploadPhoto(file: UploadFile, onProgress?: (progress: number) => void): { promise: Promise<Upload>; abort: () => void } {
  const xhr = new XMLHttpRequest();
  let aborted = false;
  const promise = (async () => {
    const [data, cookie] = await Promise.all([formDataFor(file), Platform.OS === "web" ? null : authClient.getCookie()]);
    if (aborted) throw new UploadError("ABORTED", "Envoi annulé.");
    return new Promise<Upload>((resolve, reject) => {
      xhr.open("POST", `${API_URL}/v1/uploads`);
      xhr.setRequestHeader("accept", "application/json");
      if (cookie) xhr.setRequestHeader("cookie", cookie);
      xhr.withCredentials = Platform.OS === "web";
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) onProgress?.(Math.min(1, event.loaded / event.total));
      };
      xhr.onload = () => {
        if (xhr.status === 201) {
          const parsed = uploadSchema.safeParse(parseJson(xhr.responseText));
          if (parsed.success) {
            onProgress?.(1);
            resolve(parsed.data);
          } else reject(new UploadError("SERVER", "Réponse inattendue du serveur, réessaie."));
          return;
        }
        reject(uploadErrorFor(xhr.status, xhr.responseText));
      };
      xhr.onerror = () => reject(uploadErrorFor(0, ""));
      xhr.ontimeout = () => reject(uploadErrorFor(0, ""));
      xhr.onabort = () => reject(new UploadError("ABORTED", "Envoi annulé."));
      xhr.send(data);
    });
  })();
  return {
    promise,
    abort: () => {
      aborted = true;
      if (xhr.readyState !== XMLHttpRequest.UNSENT && xhr.readyState !== XMLHttpRequest.DONE) xhr.abort();
    },
  };
}
