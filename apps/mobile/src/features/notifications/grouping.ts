import { type AppNotification, type NotificationType, type UserSummary } from "@feuillete/shared";

/** Une ligne de la liste : une notification, ou plusieurs regroupées (même type, même recette, même jour). */
export type NotificationGroup = {
  key: string;
  ids: string[];
  /** Celles qui ne sont pas encore lues (à marquer au toucher). */
  unreadIds: string[];
  type: NotificationType;
  /** Auteurs distincts, du plus récent au plus ancien. */
  actors: UserSummary[];
  recipe: AppNotification["recipe"];
  commentId: string | null;
  text: string;
  read: boolean;
  createdAt: string;
};

export type NotificationSection = { key: DayBucket; title: string; data: NotificationGroup[] };

export type DayBucket = "today" | "yesterday" | "week" | "earlier";

const SECTION_TITLES: Record<DayBucket, string> = {
  today: "Aujourd'hui",
  yesterday: "Hier",
  week: "Cette semaine",
  earlier: "Plus tôt",
};

/** Tampons, commentaires et réponses se regroupent par recette (docs/SPEC.md §8, colonne « Regroupement »). */
const GROUPABLE: NotificationType[] = ["stamp", "comment", "reply"];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Jour de la notification à l'heure du téléphone : aujourd'hui, hier, les 7 derniers jours, plus tôt. */
export function dayBucket(iso: string, now: Date = new Date()): DayBucket {
  const days = Math.round((startOfDay(now) - startOfDay(new Date(iso))) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return "week";
  return "earlier";
}

/** « Léa », « Léa et Malik », « Léa, Malik et Jo », « Léa, Malik et 2 autres ». */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "Quelqu'un";
  if (names.length === 2) return `${names[0]} et ${names[1]}`;
  if (names.length === 3) return `${names[0]}, ${names[1]} et ${names[2]}`;
  return `${names[0]}, ${names[1]} et ${names.length - 2} autres`;
}

/** Texte d'une ligne regroupée (une seule notification garde le texte du serveur, le même que le push). */
function groupText(type: NotificationType, actors: UserSummary[], count: number, recipeTitle: string | null, fallback: string): string {
  if (count === 1) return fallback;
  const who = joinNames(actors.map((a) => a.name));
  const many = actors.length > 1;
  const title = recipeTitle ?? "";
  switch (type) {
    case "stamp":
      return many ? `${who} ont tamponné ta recette ${title}` : `${who} a tamponné ta recette ${title} ${count} fois`;
    case "comment":
      return many ? `${who} ont commenté ta recette ${title}` : `${who} a laissé ${count} commentaires sur ta recette ${title}`;
    case "reply":
      return many ? `${who} t'ont répondu sur ${title}` : `${who} t'a répondu ${count} fois sur ${title}`;
    default:
      return fallback;
  }
}

/**
 * La liste par jour (aujourd'hui, hier, cette semaine, plus tôt), dans l'ordre de l'API (du plus récent au plus
 * ancien). Dans un même jour, les tampons, commentaires et réponses sur une même recette ne font qu'une ligne :
 * « Léa, Malik et 2 autres ont tamponné ta recette Gratin ». Recalculé sur toutes les pages chargées : une ligne
 * coupée entre deux pages se recolle quand la suivante arrive.
 */
export function groupNotifications(items: AppNotification[], now: Date = new Date()): NotificationSection[] {
  const sections: NotificationSection[] = [];
  const byKey = new Map<string, NotificationGroup & { notifications: AppNotification[] }>();

  for (const n of items) {
    const bucket = dayBucket(n.createdAt, now);
    let section = sections[sections.length - 1];
    if (section?.key !== bucket) {
      section = sections.find((s) => s.key === bucket);
      if (!section) {
        section = { key: bucket, title: SECTION_TITLES[bucket], data: [] };
        sections.push(section);
      }
    }
    const groupKey = GROUPABLE.includes(n.type) && n.recipe ? `${bucket}:${n.type}:${n.recipe.id}` : null;
    const existing = groupKey ? byKey.get(groupKey) : undefined;
    if (existing) {
      existing.notifications.push(n);
      existing.ids.push(n.id);
      if (!n.read) existing.unreadIds.push(n.id);
      if (n.actor && !existing.actors.some((a) => a.id === n.actor!.id)) existing.actors.push(n.actor);
      existing.read = existing.read && n.read;
      continue;
    }
    const group = {
      key: n.id,
      ids: [n.id],
      unreadIds: n.read ? [] : [n.id],
      type: n.type,
      actors: n.actor ? [n.actor] : [],
      recipe: n.recipe,
      commentId: n.commentId,
      text: n.text,
      read: n.read,
      createdAt: n.createdAt,
      notifications: [n],
    };
    if (groupKey) byKey.set(groupKey, group);
    section.data.push(group);
  }

  return sections.map((s) => ({
    ...s,
    data: s.data.map((g) => {
      const { notifications, ...rest } = g as NotificationGroup & { notifications?: AppNotification[] };
      const first = notifications?.[0];
      return {
        ...rest,
        text: groupText(rest.type, rest.actors, rest.ids.length, rest.recipe?.title ?? null, first?.text ?? rest.text),
      };
    }),
  }));
}
