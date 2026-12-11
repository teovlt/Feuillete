import { healthSchema, meSchema } from "@feuillete/shared";
import { Platform } from "react-native";
import { type z } from "zod";

import { authClient } from "./auth-client";
import { API_URL } from "./config";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Appelle l'API avec la session courante et valide la réponse avec le schéma partagé. */
export async function apiGet<S extends z.ZodType>(path: string, schema: S): Promise<z.infer<S>> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (Platform.OS !== "web") {
    const cookie = await authClient.getCookie();
    if (cookie) headers.cookie = cookie;
  }
  const res = await fetch(`${API_URL}${path}`, { headers, credentials: Platform.OS === "web" ? "include" : "omit" });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (body as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(res.status, err?.code ?? "HTTP_ERROR", err?.message ?? `Erreur ${res.status}`);
  }
  return schema.parse(body);
}

export const api = {
  health: () => apiGet("/health", healthSchema),
  me: () => apiGet("/v1/me", meSchema),
};
