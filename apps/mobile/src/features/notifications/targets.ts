import { type AppNotification, type NotificationType, type PushData, pushDataSchema } from "@feuillete/shared";
import { type Href } from "expo-router";

/** Ce qu'il faut pour savoir où mène une notification, qu'elle vienne de la liste ou d'un push. */
export type NotificationTarget = {
  type: NotificationType;
  recipeId: string | null;
  commentId: string | null;
  actorUsername: string | null;
  grouped?: boolean;
};

/**
 * Où mène une notification (docs/SPEC.md §4 « Social ») : un tampon ouvre la recette, un commentaire ou une
 * réponse ses commentaires, un nouvel abonné son profil, une demande la liste des demandes. Seuls des
 * identifiants et le @pseudo public passent dans l'adresse. `null` : plus rien à ouvrir (recette supprimée ou
 * devenue invisible, compte disparu) ; le minuteur n'ouvre rien de plus que l'app.
 */
export function notificationHref(target: NotificationTarget): Href | null {
  if (target.grouped) return "/notifications";
  const { recipeId, commentId, actorUsername } = target;
  switch (target.type) {
    case "stamp":
      return recipeId ? { pathname: "/recipe/[id]", params: { id: recipeId } } : null;
    case "comment":
    case "reply":
      if (!recipeId) return null;
      return { pathname: "/recipe/[id]/comments", params: commentId ? { id: recipeId, commentId } : { id: recipeId } };
    case "follow":
      return actorUsername ? { pathname: "/user/[username]", params: { username: actorUsername } } : null;
    case "follow_request":
      return "/follow-requests";
    case "evening_suggestion":
      return recipeId ? { pathname: "/recipe/[id]", params: { id: recipeId } } : "/";
    case "timer":
      return null;
  }
}

/** Cible d'une notification de la liste : la recette n'y est que si elle m'est encore visible. */
export function targetOf(n: Pick<AppNotification, "type" | "recipe" | "commentId" | "actor">): NotificationTarget {
  return { type: n.type, recipeId: n.recipe?.id ?? null, commentId: n.commentId, actorUsername: n.actor?.username ?? null };
}

/** Données d'un push de l'API (schéma partagé), ou null pour une notification qui n'en vient pas (minuteur local). */
export function parsePushData(data: unknown): PushData | null {
  const parsed = pushDataSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}
