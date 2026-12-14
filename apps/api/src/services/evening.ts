import { and, inArray, sql } from "drizzle-orm";

import { notification, profile, pushToken, recipe } from "../db/schema";
import { type Deps } from "../deps";
import { blockedBetween, isBanned, listedRecipe } from "./access";
import { notify } from "./notifications";
import { currentMonth } from "./recipes";

/**
 * Suggestion du soir (docs/SPEC.md §8) : une idée de plat par jour au plus, seulement pour qui l'a activée
 * (désactivée par défaut). Envoyée entre 17 h 30 et 20 h, heure de Paris ; une relance après un redémarrage
 * dans ce créneau ne renvoie rien, grâce à la notification déjà créée.
 */
export const EVENING_WINDOW = { from: 17 * 60 + 30, to: 20 * 60 } as const;

/** Minutes écoulées depuis minuit, heure de Paris. */
export function parisMinutes(now: Date): number {
  const parts = new Intl.DateTimeFormat("fr-FR", { hour: "numeric", minute: "numeric", hourCycle: "h23", timeZone: "Europe/Paris" })
    .formatToParts(now)
    .reduce<Record<string, string>>((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  return Number(parts.hour) * 60 + Number(parts.minute);
}

export const isEveningWindow = (now: Date) => {
  const m = parisMinutes(now);
  return m >= EVENING_WINDOW.from && m < EVENING_WINDOW.to;
};

/** Envoie la suggestion du soir à qui y a droit ; renvoie le nombre de personnes servies. */
export async function sendEveningSuggestions(deps: Pick<Deps, "db" | "pusher" | "env">, now = new Date()): Promise<number> {
  const { db } = deps;
  const since = new Date(now.getTime() - 20 * 60 * 60 * 1000);
  const people = await db
    .select({ userId: profile.userId, diets: profile.diets, allergies: profile.allergies })
    .from(profile)
    .where(
      and(
        sql`(${profile.notificationPrefs} ->> 'evening_suggestion')::boolean is true`,
        sql`exists (select 1 from ${pushToken} where ${pushToken.userId} = ${profile.userId})`,
        sql`not ${isBanned(profile.userId)}`,
        sql`not exists (select 1 from ${notification} where ${notification.userId} = ${profile.userId}
          and ${notification.type} = 'evening_suggestion' and ${notification.createdAt} > ${since.toISOString()}::timestamptz)`,
      ),
    );

  const month = currentMonth(now);
  const today = now.toISOString().slice(0, 10);
  let served = 0;
  for (const p of people) {
    const fits = [
      listedRecipe(p.userId),
      sql`${recipe.authorId} <> ${p.userId}`,
      sql`not ${blockedBetween(p.userId, recipe.authorId)}`,
      inArray(recipe.dishType, ["main", "starter", "side"]),
    ];
    if (p.diets.length) fits.push(sql`${recipe.diets} @> ${sql.param(p.diets)}::text[]`);
    if (p.allergies.length) fits.push(sql`not (${recipe.allergens} && ${sql.param(p.allergies)}::text[])`);
    const [pick] = await db
      .select({ id: recipe.id, authorId: recipe.authorId })
      .from(recipe)
      .where(and(...fits))
      // De saison d'abord, puis un tirage qui change chaque jour.
      .orderBy(sql`(${recipe.seasonMonths} @> array[${month}]::smallint[]) desc`, sql`md5(${recipe.id}::text || ${today} || ${p.userId})`)
      .limit(1);
    if (!pick) continue;
    await notify(deps, { userId: p.userId, type: "evening_suggestion", actorId: pick.authorId, recipeId: pick.id });
    served++;
  }
  return served;
}

/** Vérifie toutes les 10 minutes s'il est l'heure ; renvoie de quoi arrêter. Une seule instance de l'API suffit. */
export function scheduleEveningSuggestions(deps: Pick<Deps, "db" | "pusher" | "env">, log: { error: (o: object, m: string) => void }) {
  let running = false;
  const tick = () => {
    if (running || !isEveningWindow(new Date())) return;
    running = true;
    sendEveningSuggestions(deps)
      .catch((err: unknown) => log.error({ err }, "suggestion du soir : envoi impossible"))
      .finally(() => {
        running = false;
      });
  };
  const timer = setInterval(tick, 10 * 60 * 1000);
  timer.unref();
  tick();
  return () => clearInterval(timer);
}
