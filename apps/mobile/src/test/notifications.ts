/** Données de test des notifications (lot 7). */
import { type AppNotification } from "@feuillete/shared";

import { hugo, lea, malik } from "@/dev/fixtures";

export { hugo, lea, malik };

export const RECIPE = { id: "00000000-0000-4000-8000-000000000101", title: "Gratin de poireaux", cover: null };
export const OTHER_RECIPE = { id: "00000000-0000-4000-8000-000000000102", title: "Tarte Tatin", cover: null };
export const COMMENT_ID = "00000000-0000-4000-8000-000000000301";

/** Il y a `hours` heures (avant maintenant). */
export const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

let seq = 0;
export const notification = (patch: Partial<AppNotification> = {}): AppNotification => {
  seq += 1;
  return {
    id: `00000000-0000-4000-8000-${String(900 + seq).padStart(12, "0")}`,
    type: "stamp",
    actor: lea,
    recipe: RECIPE,
    commentId: null,
    text: `${patch.actor?.name ?? lea.name} a tamponné ta recette ${(patch.recipe ?? RECIPE)?.title ?? ""}`.trim(),
    read: false,
    createdAt: hoursAgo(1),
    ...patch,
  };
};
