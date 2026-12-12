import {
  followResultSchema,
  healthSchema,
  meSchema,
  okSchema,
  type OnboardingInput,
  page,
  personSchema,
  type ProfileUpdate,
  type pushTokenInputSchema,
} from "@feuillete/shared";
import { Platform } from "react-native";
import { z } from "zod";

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

type Method = "GET" | "POST" | "PATCH" | "DELETE";

/** Appelle l'API avec la session courante et valide la réponse avec le schéma partagé. */
export async function apiRequest<S extends z.ZodType>(method: Method, path: string, schema: S, body?: unknown): Promise<z.infer<S>> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (Platform.OS !== "web") {
    const cookie = await authClient.getCookie();
    if (cookie) headers.cookie = cookie;
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: Platform.OS === "web" ? "include" : "omit",
    });
  } catch {
    throw new ApiError(0, "NETWORK", "Impossible de joindre le serveur.");
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (json as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(res.status, err?.code ?? "HTTP_ERROR", err?.message ?? `Erreur ${res.status}`);
  }
  return schema.parse(json);
}

export const apiGet = <S extends z.ZodType>(path: string, schema: S) => apiRequest("GET", path, schema);

const peopleSchema = z.object({ items: z.array(personSchema) });

export const api = {
  health: () => apiGet("/health", healthSchema),
  me: () => apiGet("/v1/me", meSchema),
  updateProfile: (input: ProfileUpdate) => apiRequest("PATCH", "/v1/me", meSchema, input),
  completeOnboarding: (input: OnboardingInput) => apiRequest("POST", "/v1/me/onboarding", meSchema, input),
  suggestedUsers: () => apiGet("/v1/users/suggested", peopleSchema),
  searchUsers: (q: string) => apiGet(`/v1/users/search?q=${encodeURIComponent(q)}&limit=20`, page(personSchema)),
  follow: (username: string) => apiRequest("POST", `/v1/users/${encodeURIComponent(username)}/follow`, followResultSchema),
  unfollow: (username: string) => apiRequest("DELETE", `/v1/users/${encodeURIComponent(username)}/follow`, okSchema),
  registerPushToken: (input: z.infer<typeof pushTokenInputSchema>) => apiRequest("POST", "/v1/me/push-tokens", okSchema, input),
};
