import {
  type CommentInput,
  commentSchema,
  feedItemSchema,
  followResultSchema,
  forYouSchema,
  fridgeResultSchema,
  healthSchema,
  ingredientSuggestionSchema,
  type LegalDoc,
  legalDocumentSchema,
  meSchema,
  myStampedSchema,
  notebookSchema,
  notificationSchema,
  okSchema,
  type OnboardingInput,
  page,
  personSchema,
  type PreferencesUpdate,
  type ProfileUpdate,
  profileViewSchema,
  type pushTokenInputSchema,
  recipeCardSchema,
  recipeDetailSchema,
  type RecipeSearchQuery,
  type ReportInput,
  type StampInput,
  stampResultSchema,
  stampSchema,
  userSummarySchema,
} from "@feuillete/shared";
import { Platform } from "react-native";
import { z } from "zod";

import { authClient } from "./auth-client";
import { API_URL } from "./config";
import { intlLocale, t } from "./i18n";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    /** Détail d'une erreur de validation (VALIDATION_ERROR) : les champs refusés par le serveur. */
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

/**
 * Message du serveur pour un champ précis (erreur de validation de Fastify : `instancePath` « /comment »),
 * pour l'afficher sous ce champ plutôt qu'en haut de l'écran.
 */
export function serverFieldError(error: unknown, field: string): string | undefined {
  if (!(error instanceof ApiError) || !Array.isArray(error.details)) return undefined;
  const issue = (error.details as { instancePath?: string; message?: string }[]).find((d) => d.instancePath === `/${field}`);
  return issue ? (issue.message ?? error.message) : undefined;
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Appelle l'API avec la session courante et valide la réponse avec le schéma partagé. */
export async function apiRequest<S extends z.ZodType>(method: Method, path: string, schema: S, body?: unknown): Promise<z.infer<S>> {
  // La langue part avec chaque requête : le serveur pourra répondre dans la langue de l'app.
  const headers: Record<string, string> = { accept: "application/json", "accept-language": intlLocale };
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
    throw new ApiError(0, "NETWORK", t("errors.network"));
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (json as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
    throw new ApiError(res.status, err?.code ?? "HTTP_ERROR", err?.message ?? t("errors.http", { status: res.status }), err?.details);
  }
  return schema.parse(json);
}

export const apiGet = <S extends z.ZodType>(path: string, schema: S) => apiRequest("GET", path, schema);

/** Le serveur n'a pas pu être joint (pas de réseau, serveur éteint) : on affiche l'état « hors ligne ». */
export function isOfflineError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "NETWORK";
}

/** Message d'une erreur pour l'utilisateur : celui du serveur s'il y en a un. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : t("errors.generic");
}

type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/**
 * Chaîne de requête : les valeurs vides sont omises, les listes jointes par des virgules (format des filtres
 * de /v1/recipes/search). Écrit à la main : URLSearchParams n'est pas complet dans React Native.
 */
export function toQueryString(params: Record<string, QueryValue>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length) parts.push(`${key}=${value.map(encodeURIComponent).join(",")}`);
      continue;
    }
    parts.push(`${key}=${encodeURIComponent(String(value))}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

const peopleSchema = z.object({ items: z.array(personSchema) });
const recipePageSchema = page(recipeCardSchema);
const ingredientsSchema = z.object({ items: z.array(ingredientSuggestionSchema) });
const notebooksSchema = z.object({ items: z.array(notebookSchema) });
const unreadCountSchema = z.object({ count: z.number() });
const id = (value: string) => encodeURIComponent(value);

type PageParams = { cursor?: string; limit?: number };

export const api = {
  health: () => apiGet("/health", healthSchema),
  me: () => apiGet("/v1/me", meSchema),
  legal: (doc: LegalDoc) => apiGet(`/v1/legal/${doc}`, legalDocumentSchema),
  updateProfile: (input: ProfileUpdate) => apiRequest("PATCH", "/v1/me", meSchema, input),
  completeOnboarding: (input: OnboardingInput) => apiRequest("POST", "/v1/me/onboarding", meSchema, input),
  suggestedUsers: () => apiGet("/v1/users/suggested", peopleSchema),
  searchUsers: (q: string) => apiGet(`/v1/users/search?q=${encodeURIComponent(q)}&limit=20`, page(personSchema)),
  follow: (username: string) => apiRequest("POST", `/v1/users/${encodeURIComponent(username)}/follow`, followResultSchema),
  unfollow: (username: string) => apiRequest("DELETE", `/v1/users/${encodeURIComponent(username)}/follow`, okSchema),
  registerPushToken: (input: z.infer<typeof pushTokenInputSchema>) => apiRequest("POST", "/v1/me/push-tokens", okSchema, input),

  // Découvrir (phase 6, lot 2)
  forYou: () => apiGet("/v1/feed/for-you", forYouSchema),
  friendsFeed: ({ cursor, limit = 20 }: PageParams = {}) =>
    apiGet(`/v1/feed/friends${toQueryString({ cursor, limit })}`, page(feedItemSchema)),
  searchRecipes: (query: RecipeSearchQuery) =>
    apiGet(`/v1/recipes/search${toQueryString(query as Record<string, QueryValue>)}`, recipePageSchema),
  fridge: (have: string[]) => apiRequest("POST", "/v1/recipes/fridge", fridgeResultSchema, { have }),
  ingredients: (q: string) => apiGet(`/v1/ingredients${toQueryString({ q, limit: 6 })}`, ingredientsSchema),

  // Fiche recette et mode cuisine (phase 6, lot 3)
  recipe: (recipeId: string) => apiGet(`/v1/recipes/${id(recipeId)}`, recipeDetailSchema),
  saveRecipe: (recipeId: string) => apiRequest("PUT", `/v1/recipes/${id(recipeId)}/save`, okSchema),
  unsaveRecipe: (recipeId: string) => apiRequest("DELETE", `/v1/recipes/${id(recipeId)}/save`, okSchema),
  stamp: (recipeId: string, input: StampInput) => apiRequest("POST", `/v1/recipes/${id(recipeId)}/stamps`, stampResultSchema, input),
  recipeStamps: (recipeId: string, { cursor, limit = 3 }: PageParams = {}) =>
    apiGet(`/v1/recipes/${id(recipeId)}/stamps${toQueryString({ cursor, limit })}`, page(stampSchema)),
  comments: (recipeId: string, { cursor, limit = 20 }: PageParams = {}) =>
    apiGet(`/v1/recipes/${id(recipeId)}/comments${toQueryString({ cursor, limit })}`, page(commentSchema)),
  addComment: (recipeId: string, input: CommentInput) => apiRequest("POST", `/v1/recipes/${id(recipeId)}/comments`, commentSchema, input),
  deleteComment: (commentId: string) => apiRequest("DELETE", `/v1/comments/${id(commentId)}`, okSchema),
  notebooks: () => apiGet("/v1/me/notebooks", notebooksSchema),
  createNotebook: (name: string) => apiRequest("POST", "/v1/me/notebooks", notebookSchema, { name }),
  addToNotebook: (notebookId: string, recipeId: string) =>
    apiRequest("PUT", `/v1/notebooks/${id(notebookId)}/recipes/${id(recipeId)}`, okSchema),
  removeFromNotebook: (notebookId: string, recipeId: string) =>
    apiRequest("DELETE", `/v1/notebooks/${id(notebookId)}/recipes/${id(recipeId)}`, okSchema),
  report: (input: ReportInput) => apiRequest("POST", "/v1/reports", okSchema, input),

  // Profil, carnets et réglages (phase 6, lot 5)
  updatePreferences: (input: PreferencesUpdate) => apiRequest("PATCH", "/v1/me/preferences", meSchema, input),
  myRecipes: ({ cursor, limit = 20 }: PageParams = {}) =>
    apiGet(`/v1/me/recipes${toQueryString({ status: "published", cursor, limit })}`, recipePageSchema),
  myStamps: ({ cursor, limit = 20 }: PageParams = {}) => apiGet(`/v1/me/stamps${toQueryString({ cursor, limit })}`, page(myStampedSchema)),
  saved: ({ cursor, limit = 20 }: PageParams = {}) => apiGet(`/v1/me/saved${toQueryString({ cursor, limit })}`, recipePageSchema),
  profile: (username: string) => apiGet(`/v1/users/${id(username)}`, profileViewSchema),
  userRecipes: (username: string, { cursor, limit = 20 }: PageParams = {}) =>
    apiGet(`/v1/users/${id(username)}/recipes${toQueryString({ cursor, limit })}`, recipePageSchema),
  userStamps: (username: string, { cursor, limit = 20 }: PageParams = {}) =>
    apiGet(`/v1/users/${id(username)}/stamps${toQueryString({ cursor, limit })}`, page(myStampedSchema)),
  followList: (username: string, list: "followers" | "following", { cursor, limit = 30 }: PageParams = {}) =>
    apiGet(`/v1/users/${id(username)}/${list}${toQueryString({ cursor, limit })}`, page(personSchema)),
  followRequests: () => apiGet("/v1/me/follow-requests?limit=50", page(userSummarySchema)),
  acceptFollowRequest: (userId: string) => apiRequest("POST", `/v1/me/follow-requests/${id(userId)}/accept`, okSchema),
  /** Refuser une demande d'abonnement (ou retirer un abonné). */
  removeFollower: (userId: string) => apiRequest("DELETE", `/v1/me/followers/${id(userId)}`, okSchema),
  block: (username: string) => apiRequest("POST", `/v1/users/${id(username)}/block`, okSchema),
  unblock: (username: string) => apiRequest("DELETE", `/v1/users/${id(username)}/block`, okSchema),
  blocks: () => apiGet("/v1/me/blocks", peopleSchema),
  renameNotebook: (notebookId: string, name: string) => apiRequest("PATCH", `/v1/notebooks/${id(notebookId)}`, notebookSchema, { name }),
  deleteNotebook: (notebookId: string) => apiRequest("DELETE", `/v1/notebooks/${id(notebookId)}`, okSchema),
  notebookRecipes: (notebookId: string, { cursor, limit = 20 }: PageParams = {}) =>
    apiGet(`/v1/notebooks/${id(notebookId)}/recipes${toQueryString({ cursor, limit })}`, recipePageSchema),

  // Notifications (lot 7)
  notifications: ({ cursor, limit = 30 }: PageParams = {}) =>
    apiGet(`/v1/notifications${toQueryString({ cursor, limit })}`, page(notificationSchema)),
  unreadCount: () => apiGet("/v1/notifications/unread-count", unreadCountSchema),
  /** Marque comme lues les notifications données, ou toutes sans `ids`. */
  markNotificationsRead: (ids?: string[]) => apiRequest("POST", "/v1/notifications/read", okSchema, ids ? { ids } : {}),
};
