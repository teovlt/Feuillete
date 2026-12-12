import { APP_NAME, APP_SLUG, DIFFICULTY_LABELS, storageKeySchema } from "@feuillete/shared";
import { eq, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { recipe, user } from "../db/schema";
import { type Deps, mediaUrl, shareBase } from "../deps";
import { canSeeProfileContent, listedRecipe, visibleRecipe } from "../services/access";

const PLAY_STORE = `https://play.google.com/store/apps/details?id=app.${APP_SLUG}`;
const CONTACT = "bonjour@feuillete.app";

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Page web minimale aux couleurs du carnet (mie, encre, tomate). Le web se limite au partage et aux pages obligatoires. */
function page(opts: { title: string; description: string; url: string; image?: string | null; body: string; deepLink?: string }) {
  const t = escape(opts.title);
  const d = escape(opts.description);
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t} · ${APP_NAME}</title>
<meta name="description" content="${d}">
<meta property="og:site_name" content="${APP_NAME}">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${escape(opts.url)}">
<meta property="og:type" content="article">
${opts.image ? `<meta property="og:image" content="${escape(opts.image)}">\n<meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
<meta name="theme-color" content="#F3EEE4">
<style>
  :root { color-scheme: light dark; --paper: #F3EEE4; --ink: #1F2A44; --soft: #5B6478; --tomato: #C2412D; --card: #FBF8F2; }
  @media (prefers-color-scheme: dark) { :root { --paper: #161E33; --ink: #F3EEE4; --soft: #A9B0C0; --tomato: #E8735A; --card: #1F2A44; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--paper); color: var(--ink); font: 17px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 640px; margin: 0 auto; padding: 32px 20px 56px; }
  h1, h2 { font-family: "Young Serif", Georgia, serif; font-weight: 400; line-height: 1.15; }
  h1 { font-size: 34px; margin: 8px 0 12px; }
  .brand { font-family: "Young Serif", Georgia, serif; font-size: 20px; color: var(--ink); text-decoration: none; }
  .meta { color: var(--soft); }
  .card { background: var(--card); border-radius: 18px; padding: 20px; margin: 20px 0; }
  img.cover { width: 100%; border-radius: 18px; aspect-ratio: 4 / 3; object-fit: cover; }
  .btn { display: inline-block; background: var(--tomato); color: #fff; padding: 14px 22px; border-radius: 14px; text-decoration: none; font-weight: 600; margin: 6px 8px 6px 0; }
  .btn.secondary { background: transparent; color: var(--ink); border: 1.5px solid var(--ink); }
  li { margin: 6px 0; }
</style>
</head>
<body><main>
<a class="brand" href="${PLAY_STORE}">${APP_NAME}</a>
${opts.body}
<p>${opts.deepLink ? `<a class="btn" href="${escape(opts.deepLink)}">Ouvrir dans l'app</a>` : ""}<a class="btn secondary" href="${PLAY_STORE}">Télécharger ${APP_NAME}</a></p>
</main></body>
</html>`;
}

const notFoundPage = (url: string) =>
  page({
    title: "Page introuvable",
    description: "Cette recette n'existe plus ou n'est pas partagée publiquement.",
    url,
    body: `<h1>Introuvable</h1><p class="meta">Cette recette n'existe plus, ou son auteur ne la partage qu'avec ses proches dans l'app.</p>`,
  });

export const webRoutes: FastifyPluginAsyncZod<Deps> = async (app, { db, env, storage }) => {
  const base = shareBase(env);

  /** Photos envoyées. Les clés sont des UUID impossibles à deviner ; les fichiers ne changent jamais. */
  app.get("/media/*", { config: { rateLimit: false } }, async (request, reply) => {
    const key = (request.params as { "*": string })["*"];
    if (!storageKeySchema.safeParse(key).success) return reply.status(404).send();
    const data = await storage.get(key);
    if (!data) return reply.status(404).send();
    return reply.header("content-type", "image/webp").header("cache-control", "public, max-age=31536000, immutable").send(data);
  });

  /** Page de partage d'une recette : aperçu riche dans les messageries, ouverture dans l'app si elle est installée. */
  app.get("/r/:id", { schema: { params: z.object({ id: z.string() }) } }, async (request, reply) => {
    const url = `${base}/r/${request.params.id}`;
    reply.type("text/html; charset=utf-8");
    if (!/^[0-9a-f-]{36}$/i.test(request.params.id)) return reply.status(404).send(notFoundPage(url));
    // Seules les recettes publiques d'un compte public ont une page web (visibilité vérifiée côté serveur).
    const [r] = await db
      .select({
        id: recipe.id,
        title: recipe.title,
        totalMinutes: recipe.totalMinutes,
        servings: recipe.servings,
        difficulty: recipe.difficulty,
        tip: recipe.tip,
        author: user.name,
        username: user.username,
        cover: sql<
          string | null
        >`(select rp.storage_key from recipe_photo rp where rp.recipe_id = "recipe"."id" order by rp.position limit 1)`,
      })
      .from(recipe)
      .innerJoin(user, eq(user.id, recipe.authorId))
      .where(sql`${recipe.id} = ${request.params.id} and ${visibleRecipe(null)}`);
    if (!r) return reply.status(404).send(notFoundPage(url));
    const lines = await db.execute<{ name: string; quantity: number | null; unit: string | null }>(
      sql`select name, quantity::float as quantity, unit from recipe_ingredient where recipe_id = ${r.id} order by position limit 30`,
    );
    const facts = `${r.totalMinutes} min · ${r.servings} pers. · ${DIFFICULTY_LABELS[r.difficulty]}`;
    return page({
      title: r.title,
      description: `${facts} — une recette de ${r.author} à retrouver dans ${APP_NAME}.`,
      url,
      image: mediaUrl(env, r.cover),
      deepLink: `${APP_SLUG}://recipe/${r.id}`,
      body: `${r.cover ? `<img class="cover" src="${escape(mediaUrl(env, r.cover)!)}" alt="">` : ""}
<h1>${escape(r.title)}</h1>
<p class="meta">par ${escape(r.author)}${r.username ? ` (@${escape(r.username)})` : ""} · ${facts}</p>
${r.tip ? `<p><em>${escape(r.tip)}</em></p>` : ""}
<div class="card"><h2>Ingrédients</h2><ul>${lines.map((l) => `<li>${escape(l.name)}</li>`).join("")}</ul>
<p class="meta">Quantités, étapes, minuteurs et mode cuisine dans l'app.</p></div>`,
    });
  });

  /** Page de partage d'un profil (compte public uniquement). */
  app.get("/u/:username", { schema: { params: z.object({ username: z.string().max(40) }) } }, async (request, reply) => {
    const url = `${base}/u/${encodeURIComponent(request.params.username)}`;
    reply.type("text/html; charset=utf-8");
    const [u] = await db
      .select({ id: user.id, name: user.name, username: user.username, image: user.image, visible: canSeeProfileContent(null, user.id) })
      .from(user)
      .where(eq(user.username, request.params.username.toLowerCase()));
    if (!u || !u.visible) return reply.status(404).send(notFoundPage(url));
    const [{ n } = { n: 0 }] = await db.execute<{ n: number }>(
      sql`select count(*)::int as n from recipe where recipe.author_id = ${u.id} and ${listedRecipe(null)}`,
    );
    return page({
      title: `Le carnet de ${u.name}`,
      description: `${n} recette${n > 1 ? "s" : ""} à découvrir dans ${APP_NAME}.`,
      url,
      image: mediaUrl(env, u.image),
      deepLink: `${APP_SLUG}://u/${u.username}`,
      body: `<h1>Le carnet de ${escape(u.name)}</h1><p class="meta">@${escape(u.username ?? "")} · ${n} recette${n > 1 ? "s" : ""}</p>`,
    });
  });

  /** Suppression du compte : page web exigée par le Play Store, en plus du bouton dans l'app. */
  app.get("/compte/supprimer", async (_request, reply) => {
    reply.type("text/html; charset=utf-8");
    return page({
      title: "Supprimer mon compte",
      description: `Comment supprimer ton compte ${APP_NAME} et ce qui est effacé.`,
      url: `${base}/compte/supprimer`,
      body: `<h1>Supprimer mon compte</h1>
<div class="card"><h2>Depuis l'app</h2><ol>
<li>Profil → Réglages → <strong>Supprimer mon compte</strong>.</li>
<li>Confirme avec ton mot de passe (ou en te reconnectant avec Google), puis ton pseudo.</li></ol></div>
<div class="card"><h2>Sans l'app</h2><p>Écris à <a href="mailto:${CONTACT}?subject=Suppression%20de%20compte">${CONTACT}</a> depuis l'adresse de ton compte en précisant ton pseudo. On te répond sous 7 jours.</p></div>
<div class="card"><h2>Ce qui est effacé</h2><ul>
<li>Ton compte, ton profil et tes préférences.</li>
<li>Tes recettes (elles ne sont pas anonymisées), photos, tampons, commentaires, carnets et ta liste de courses.</li>
<li>Tes abonnements, notifications et appareils enregistrés.</li></ul>
<p class="meta">La suppression est immédiate dans l'app ; les copies de sauvegarde sont effacées sous 30 jours au plus.</p></div>`,
    });
  });

  /** Liens qui ouvrent l'app (Android App Links), dès que l'empreinte du certificat est configurée. */
  app.get("/.well-known/assetlinks.json", async (_request, reply) => {
    if (!env.ANDROID_CERT_FINGERPRINTS.length) return reply.status(404).send([]);
    return [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: { namespace: "android_app", package_name: `app.${APP_SLUG}`, sha256_cert_fingerprints: env.ANDROID_CERT_FINGERPRINTS },
      },
    ];
  });
};
