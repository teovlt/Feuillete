import { type NotificationType, type PushData } from "@feuillete/shared";
import { and, eq, gt, isNull, ne, sql } from "drizzle-orm";

import { notification, profile, pushToken, recipe, user } from "../db/schema";
import { type Deps } from "../deps";
import { blockedBetween } from "./access";

export type NotifyInput = {
  userId: string;
  type: NotificationType;
  actorId: string;
  recipeId?: string | null;
  commentId?: string | null;
};

/** Texte d'une notification, identique dans la liste de l'app et dans la notification push. */
export function notificationText(type: NotificationType, actor: string | null, recipeTitle: string | null): string {
  const who = actor ?? "Quelqu'un";
  const title = recipeTitle ? ` ${recipeTitle}` : "";
  switch (type) {
    case "stamp":
      return `${who} a tamponné ta recette${title}`;
    case "follow":
      return `${who} s'est abonné à ton carnet`;
    case "follow_request":
      return `${who} demande à s'abonner à ton carnet`;
    case "comment":
      return `${who} a commenté ta recette${title}`;
    case "reply":
      return `${who} t'a répondu${recipeTitle ? ` sur${title}` : ""}`;
    case "timer":
      return "Ton minuteur est terminé";
    case "evening_suggestion":
      return recipeTitle ? `Une idée pour ce soir :${title}` : "Une idée pour ce soir ?";
  }
}

/** Au-delà de ce nombre de tampons reçus en une heure, les pushs sont regroupés (docs/SPEC.md §8). */
export const STAMP_PUSHES_PER_HOUR = 3;

/**
 * Crée une notification et envoie le push si la personne l'a activé (docs/SPEC.md §8, « Notifications ») :
 * jamais à soi-même ni entre comptes bloqués ; tampons regroupés au-delà de 3 par heure (le 4ᵉ envoie un seul
 * push qui les résume, les suivants de l'heure n'en envoient pas) ; commentaires regroupés par recette (un push
 * par demi-heure tant que les précédents ne sont pas lus). La notification reste toujours dans la liste.
 */
export async function notify({ db, pusher, env }: Pick<Deps, "db" | "pusher" | "env">, input: NotifyInput) {
  if (input.userId === input.actorId) return;
  const [blocked] = await db.execute<{ blocked: boolean }>(sql`select ${blockedBetween(input.actorId, sql`${input.userId}`)} as blocked`);
  if (blocked?.blocked) return;

  const [created] = await db
    .insert(notification)
    .values({
      userId: input.userId,
      type: input.type,
      actorId: input.actorId,
      recipeId: input.recipeId ?? null,
      commentId: input.commentId ?? null,
    })
    .returning({ id: notification.id, createdAt: notification.createdAt });
  if (!created || !env.PUSH_ENABLED) return;

  const [prefs] = await db.select({ prefs: profile.notificationPrefs }).from(profile).where(eq(profile.userId, input.userId));
  if (prefs && prefs.prefs[input.type] === false) return;

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const halfHourAgo = new Date(Date.now() - 30 * 60 * 1000);
  let stampsThisHour = 0;
  if (input.type === "stamp") {
    const [recent] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(notification)
      .where(and(eq(notification.userId, input.userId), eq(notification.type, "stamp"), gt(notification.createdAt, hourAgo)));
    stampsThisHour = recent?.n ?? 0;
    if (stampsThisHour > STAMP_PUSHES_PER_HOUR + 1) return;
  }
  if ((input.type === "comment" || input.type === "reply") && input.recipeId) {
    const [earlier] = await db
      .select({ id: notification.id })
      .from(notification)
      .where(
        and(
          eq(notification.userId, input.userId),
          eq(notification.type, input.type),
          eq(notification.recipeId, input.recipeId),
          isNull(notification.readAt),
          gt(notification.createdAt, halfHourAgo),
          ne(notification.id, created.id),
        ),
      )
      .limit(1);
    if (earlier) return;
  }

  const tokens = await db.select({ token: pushToken.token }).from(pushToken).where(eq(pushToken.userId, input.userId));
  if (!tokens.length) return;

  // 4ᵉ tampon de l'heure : un seul push qui résume, et qui ouvre la liste des notifications.
  if (stampsThisHour > STAMP_PUSHES_PER_HOUR) {
    const data: PushData = {
      notificationId: null,
      type: "stamp",
      recipeId: null,
      commentId: null,
      actorUsername: null,
      grouped: true,
    };
    await pusher.send(
      tokens.map(({ token }) => ({
        to: token,
        title: "Feuilleté",
        body: `${stampsThisHour} tampons sur tes recettes en une heure !`,
        data,
      })),
    );
    return;
  }

  const [actor] = await db.select({ name: user.name, username: user.username }).from(user).where(eq(user.id, input.actorId));
  const [r] = input.recipeId ? await db.select({ title: recipe.title }).from(recipe).where(eq(recipe.id, input.recipeId)) : [];
  const body = notificationText(input.type, actor?.name ?? null, r?.title ?? null);
  const data: PushData = {
    notificationId: created.id,
    type: input.type,
    recipeId: input.recipeId ?? null,
    commentId: input.commentId ?? null,
    actorUsername: actor?.username ?? null,
    grouped: false,
  };
  await pusher.send(tokens.map(({ token }) => ({ to: token, title: "Feuilleté", body, data })));
}
