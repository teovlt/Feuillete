import {
  ANDROID_PACKAGE,
  APP_NAME,
  APP_SLUG,
  DIFFICULTY_LABELS,
  LEGAL_DOCS,
  type LegalDocument,
  legalDocument,
  type LegalInfo,
  PLAY_STORE_URL,
  storageKeySchema,
} from "@feuillete/shared";
import { eq, sql } from "drizzle-orm";
import { type FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { recipe, user } from "../db/schema";
import { type Deps, mediaUrl, shareBase } from "../deps";
import { type Env } from "../env";
import { canSeeProfileContent, listedRecipe, visibleRecipe } from "../services/access";

const PLAY_STORE = PLAY_STORE_URL;
const MISSING = "[à compléter]";

/** Éditeur, contact et hébergeur des pages légales, tirés de la configuration. */
export function legalInfo(env: Env): LegalInfo {
  return { publisher: env.LEGAL_PUBLISHER ?? MISSING, contact: env.CONTACT_EMAIL ?? MISSING, host: env.LEGAL_HOST ?? MISSING };
}

const LEGAL_PATHS: Record<LegalDocument["doc"], string> = { confidentialite: "/confidentialite", conditions: "/conditions" };

function legalBody(d: LegalDocument): string {
  const date = new Date(`${d.updatedAt}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const sections = d.sections
    .map(
      (s) =>
        `<div class="card"><h2>${escape(s.heading)}</h2>${s.paragraphs.map((p) => `<p>${escape(p)}</p>`).join("")}${
          s.items.length ? `<ul>${s.items.map((i) => `<li>${escape(i)}</li>`).join("")}</ul>` : ""
        }</div>`,
    )
    .join("\n");
  return `<h1>${escape(d.title)}</h1><p class="meta">Mise à jour le ${date}</p><p>${escape(d.intro)}</p>\n${sections}
<p class="meta"><a href="/confidentialite">Confidentialité</a> · <a href="/conditions">Conditions d'utilisation</a> · <a href="/compte/supprimer">Supprimer mon compte</a></p>`;
}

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

/** Pictogramme de l'app (docs/design/assets/app-icon-full.svg), le même que le logo de l'écran de connexion Google. */
const MARK = `<svg width="96" height="96" viewBox="0 0 108 108" role="img" aria-label="Logo ${APP_NAME}"><rect width="108" height="108" rx="24" fill="#FFFDF8"/><g transform="rotate(-8 54 54)"><circle cx="54" cy="54" r="29" fill="none" stroke="#1E2A47" stroke-width="6" stroke-linecap="round" stroke-dasharray="150.21 32" transform="rotate(-13.39 54 54)"/><text x="54" y="67" text-anchor="middle" font-family="Young Serif, Georgia, serif" font-size="36" fill="#1E2A47">F</text><circle cx="74.51" cy="33.49" r="4.6" fill="#C23A22"/></g></svg>`;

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

  const info = legalInfo(env);
  if (env.NODE_ENV === "production" && Object.values(info).includes(MISSING)) {
    app.log.warn("Pages légales incomplètes : renseigne LEGAL_PUBLISHER, CONTACT_EMAIL et LEGAL_HOST avant la publication.");
  }

  /** Confidentialité et conditions d'utilisation : pages web publiques (liens de la fiche Google Play). */
  for (const doc of LEGAL_DOCS) {
    app.get(LEGAL_PATHS[doc], async (_request, reply) => {
      const d = legalDocument(doc, info);
      reply.type("text/html; charset=utf-8");
      return page({ title: d.title, description: d.intro, url: `${base}${LEGAL_PATHS[doc]}`, body: legalBody(d) });
    });
  }

  /**
   * Page d'accueil publique : à quoi sert l'app, sans connexion. Google l'exige pour l'écran de connexion
   * « Continuer avec Google » (même nom que l'app, objectif expliqué, liens vers les pages légales).
   */
  app.get("/", async (_request, reply) => {
    reply.type("text/html; charset=utf-8");
    return page({
      title: "Ton carnet de recettes",
      description: `${APP_NAME} est une app Android pour garder tes recettes, les cuisiner pas à pas et les partager avec tes proches.`,
      url: `${base}/`,
      body: `<p style="margin:28px 0 0">${MARK}</p>
<h1>${APP_NAME}</h1>
<p><strong>${APP_NAME}</strong> est une application Android gratuite et sans publicité pour garder tes recettes, les cuisiner pas à pas et les partager avec tes proches.</p>
<div class="card"><h2>Ce que tu peux faire</h2><ul>
<li>Écrire tes recettes : ingrédients, étapes, photos ; les quantités s'adaptent au nombre de personnes.</li>
<li>Cuisiner en mode pas à pas, avec des minuteurs qui se lancent depuis les étapes.</li>
<li>Tamponner « Je l'ai fait » les plats que tu as cuisinés, et suivre ce que cuisinent tes proches.</li>
<li>Trouver quoi cuisiner avec ce qu'il y a dans ton frigo, et faire ta liste de courses rangée par rayon.</li>
</ul></div>
<div class="card"><h2>Ton compte</h2>
<p>Tu crées ton compte avec ton email et un mot de passe, ou avec « Continuer avec Google ». Avec Google, ${APP_NAME} ne reçoit que ton nom, ton adresse email et ta photo de profil, seulement pour créer ton compte et t'identifier. Rien n'est publié ni partagé en ton nom.</p>
<p class="meta">Le détail est dans la <a href="/confidentialite">politique de confidentialité</a>. Tu peux <a href="/compte/supprimer">supprimer ton compte</a> à tout moment.</p></div>
<p class="meta"><a href="/confidentialite">Confidentialité</a> · <a href="/conditions">Conditions d'utilisation</a> · <a href="/compte/supprimer">Supprimer mon compte</a></p>`,
    });
  });

  /** Suppression du compte : page web exigée par le Play Store, en plus du bouton dans l'app. */
  app.get("/compte/supprimer", async (_request, reply) => {
    const CONTACT = info.contact;
    reply.type("text/html; charset=utf-8");
    return page({
      title: "Supprimer mon compte",
      description: `Comment supprimer ton compte ${APP_NAME} et ce qui est effacé.`,
      url: `${base}/compte/supprimer`,
      body: `<h1>Supprimer mon compte</h1>
<div class="card"><h2>Depuis l'app</h2><ol>
<li>Profil → Réglages → <strong>Supprimer mon compte</strong>.</li>
<li>Confirme avec ton mot de passe (ou en te reconnectant avec Google), puis ton pseudo.</li></ol></div>
<div class="card"><h2>Sans l'app</h2><p>Écris à <a href="mailto:${escape(CONTACT)}?subject=Suppression%20de%20compte">${escape(CONTACT)}</a> depuis l'adresse de ton compte en précisant ton pseudo. On te répond sous 7 jours.</p></div>
<div class="card"><h2>Ce qui est effacé</h2><ul>
<li>Ton compte, ton profil et tes préférences.</li>
<li>Tes recettes (elles ne sont pas anonymisées), photos, tampons, commentaires, carnets et ta liste de courses.</li>
<li>Tes abonnements, notifications et appareils enregistrés.</li></ul>
<p class="meta">La suppression est immédiate dans l'app ; les copies de sauvegarde sont effacées sous 30 jours au plus.</p></div>
<p class="meta"><a href="/confidentialite">Confidentialité</a> · <a href="/conditions">Conditions d'utilisation</a></p>`,
    });
  });

  /** Liens qui ouvrent l'app (Android App Links), dès que l'empreinte du certificat est configurée. */
  app.get("/.well-known/assetlinks.json", async (_request, reply) => {
    if (!env.ANDROID_CERT_FINGERPRINTS.length) return reply.status(404).send([]);
    return [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: { namespace: "android_app", package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: env.ANDROID_CERT_FINGERPRINTS },
      },
    ];
  });
};
