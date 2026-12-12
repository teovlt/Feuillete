import { type AnyColumn, type SQL, sql } from "drizzle-orm";

import { type Db } from "../db/client";
import { recipe } from "../db/schema";
import { HttpError } from "../lib/errors";

/**
 * Règles d'accès, appliquées côté serveur partout (docs/SPEC.md §8 « Visibilité », docs/REFONTE.md §2 faille 4).
 * Ces fragments SQL se combinent dans les requêtes : un contenu invisible n'est jamais lu, donc jamais renvoyé.
 */

/** Vrai si l'un des deux a bloqué l'autre. */
export function blockedBetween(viewerId: string | null, other: AnyColumn | SQL): SQL {
  if (!viewerId) return sql`false`;
  return sql`exists (select 1 from block b where (b.blocker_id = ${viewerId} and b.blocked_id = ${other}) or (b.blocker_id = ${other} and b.blocked_id = ${viewerId}))`;
}

/** Vrai si viewer suit other (abonnement accepté). */
export function followsAccepted(viewerId: string | null, other: AnyColumn | SQL): SQL {
  if (!viewerId) return sql`false`;
  return sql`exists (select 1 from follow f where f.follower_id = ${viewerId} and f.followee_id = ${other} and f.status = 'accepted')`;
}

export const isPrivateAccount = (userId: AnyColumn | SQL) =>
  sql`exists (select 1 from profile p where p.user_id = ${userId} and p.is_private)`;
/** Un compte suspendu (plugin admin de Better Auth) disparaît pour les autres. */
export const isBanned = (userId: AnyColumn | SQL) => sql`exists (select 1 from "user" bu where bu.id = ${userId} and bu.banned is true)`;

/**
 * Recette visible par viewer :
 * - l'auteur voit toujours les siennes (brouillons et recettes masquées compris) ;
 * - sinon il faut qu'elle soit publiée, non masquée, sans blocage, auteur non suspendu, et :
 *   publique d'un compte public, ou publique / abonnés et je suis abonné accepté. « Privée » : l'auteur seul.
 */
export function visibleRecipe(viewerId: string | null): SQL {
  const own = viewerId ? sql`${recipe.authorId} = ${viewerId}` : sql`false`;
  return sql`(${own} or (
    ${recipe.status} = 'published' and ${recipe.hiddenAt} is null
    and not ${blockedBetween(viewerId, recipe.authorId)}
    and not ${isBanned(recipe.authorId)}
    and (
      (${recipe.visibility} = 'public' and not ${isPrivateAccount(recipe.authorId)})
      or (${recipe.visibility} in ('public', 'followers') and ${followsAccepted(viewerId, recipe.authorId)})
    )
  ))`;
}

/** Visible par d'autres que l'auteur dans les listes publiques (recherche, fil, suggestions) : exclut mes propres brouillons. */
export const listedRecipe = (viewerId: string | null) => sql`(${recipe.status} = 'published' and ${visibleRecipe(viewerId)})`;

/** Peut-on voir le contenu (recettes, tampons, abonnés) d'un profil ? */
export function canSeeProfileContent(viewerId: string | null, userId: AnyColumn | SQL): SQL {
  const self = viewerId ? sql`${userId} = ${viewerId}` : sql`false`;
  return sql`(${self} or (not ${blockedBetween(viewerId, userId)} and not ${isBanned(userId)} and (not ${isPrivateAccount(userId)} or ${followsAccepted(viewerId, userId)})))`;
}

/** Charge une recette visible, sinon 404 (on ne révèle pas qu'elle existe). */
export async function requireVisibleRecipe(db: Db, viewerId: string | null, recipeId: string) {
  const [row] = await db
    .select({ id: recipe.id, authorId: recipe.authorId, status: recipe.status, title: recipe.title, servings: recipe.servings })
    .from(recipe)
    .where(sql`${recipe.id} = ${recipeId} and ${visibleRecipe(viewerId)}`)
    .limit(1);
  if (!row) throw notFound("Recette introuvable.");
  return row;
}

export const notFound = (message = "Introuvable.") => new HttpError(404, "NOT_FOUND", message);
export const forbidden = (message = "Action non autorisée.") => new HttpError(403, "FORBIDDEN", message);
