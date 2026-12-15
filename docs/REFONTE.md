# TuppaGram → Feuilleté : refonte complète en app mobile (Expo / Play Store)

> Audit du code au 11/12/2026 (commit `9db853f`) + plan de refonte.
> Fonctionnement : **chaque phase se termine par une validation de ta part avant de passer à la suivante.**

---

## 1. État des lieux

| | Actuel |
|---|---|
| Front | React 19 + Vite + Tailwind v4 + shadcn, web uniquement, ~8 200 lignes |
| Back | Express 5 + Mongoose (MongoDB) + Socket.io + Firebase Storage |
| Auth | JWT 30 jours stocké en `localStorage`, Google via Firebase côté client |
| Tests | **Aucun** (ni unitaire, ni intégration, ni E2E) |
| CI/CD | Aucune. Husky lance seulement prettier |
| Qualité | 120 `any`, pas de mode strict TS, pas de lint, pas de validation des entrées côté API |
| Data fetching | `useEffect` + axios à la main dans 29 fichiers, pas de cache |

**Conclusion :** la base marche pour une démo, mais il y a des **failles de sécurité critiques**, aucun test, et une architecture web pas réutilisable telle quelle pour du mobile. → On repart sur une base propre et on garde la logique métier comme spec.

---

## 2. Audit sécurité (à corriger quoi qu'il arrive)

### 🔴 Critique
1. **Prise de contrôle de n'importe quel compte via Google login** — `POST /api/auth/login/google` ne vérifie aucun token Firebase/Google : il suffit d'envoyer `{ email }` pour recevoir un JWT valide de la victime (`authenticationController.ts` `signInWithGoogle`).
2. **IDOR sur la modification de profil** — `PUT /api/users/:id` ne vérifie pas que `:id` = l'utilisateur connecté. N'importe qui modifie le profil de n'importe qui, avec mass-assignment (`followers`, `auth_type`, `avatar`…) via `...req.body`.
3. **IDOR sur l'avatar** — `POST /api/uploads/avatar/:id` : n'importe qui remplace (et supprime) l'avatar de n'importe qui.
4. **Contenu privé lisible par tous** — `GET /api/posts/:id`, `GET /api/recipes/:id`, `GET /api/interactions/comments/...` sont publics et ignorent `visibility` / `isPublic`.
5. **Signalements exposés** — `GET /api/reports` accessible à tout utilisateur connecté, avec les emails des signaleurs.
6. **Premier inscrit = admin** — sur un déploiement neuf, le premier venu devient admin.

### 🟠 Élevé
7. `PUT /api/recipes/:id` : mass-assignment (on peut changer `author`, `averageRating`).
8. Upload : pas de limite de taille multer (DoS mémoire), **SVG autorisé** (XSS stocké), pas de vérification du vrai type de fichier.
9. Socket.io : `userId` pris dans la query sans auth → usurpation de présence.
10. Recherche : regex non échappée depuis l'input utilisateur (ReDoS) et aucune pagination sur `/api/recipes`.
11. Pas de rate limiting (login brute-force, spam commentaires/likes/signalements), pas de `helmet`.
12. Énumération d'utilisateurs au login ("Aucun utilisateur trouvé" vs "Identifiants invalides").
13. `err.message` renvoyé brut au client sur toutes les 500.
14. JWT 30 jours sans refresh ni révocation ; token en `localStorage`.
15. Inscription Google : le serveur télécharge une URL fournie par le client (`photoURL`) → SSRF limitée.

---

## 3. Audit bugs & dette technique

**Bugs fonctionnels**
- URL d'avatar cassée : `http://host` + URL Firebase complète concaténées (`register`, `createUser`).
- Liens de notifications morts : `/post/:id` et `/recipe/:id` n'existent pas côté client (`/recipes/:id`), `/user/<username>` vs `/user/<id>` mélangés.
- Notifications sans auteur (`actor`) → impossible d'afficher "X a aimé ta recette".
- Message d'erreur faux à l'inscription (mot de passe faible → "nom d'utilisateur contient des caractères non autorisés").
- Suppression de compte / post / recette **sans cascade** : likes, commentaires, favoris, notes, notifications, posts liés et photos Firebase restent orphelins. `deleteAccount` supprime un fichier local qui n'existe plus (avatars sur Firebase).
- Notation : on peut noter sa propre recette, pas de vérif d'existence, moyenne recalculée en relisant toutes les notes.
- Fil limité à 50 posts sans pagination ; un appel HTTP "likes count" **par carte** (N+1).
- Le README parle de `multer` local, le code utilise Firebase ; Dockerfile client/compose avec ports incohérents (3000 / 3001 / 5000).

**Dette**
- **Deux systèmes sociaux en doublon** : `followers/following` dans User **et** `Friendship`. Le fil utilise les amis, le bouton "suivre" les followers.
- **Post vs Recette** se chevauchent (un post peut référencer une recette, les deux ont likes/commentaires).
- Ingrédients = simples chaînes → impossible de recalculer les portions, de faire une liste de courses ou des filtres par ingrédient fiables.
- Logs applicatifs stockés en base Mongo, affichés dans l'admin.
- `name` forcé en MAJUSCULES + `forename` : modèle d'identité daté.
- Aucun index sur les requêtes chaudes (feed, recherche, notifications).
- Messages mélangés : français en dur + clés i18n (`server.users.errors…`) jamais traduites.

---

## 4. Fonctionnalités : garder / fixer / supprimer / ajouter

### ✅ Garder (en les refaisant proprement)
Comptes (email + Google), profils, recettes complètes (temps, difficulté, prix, régime, étapes, photos, astuces), favoris, notes, commentaires, likes, notifications, signalements, modération admin.

### 🔧 Fixer / repenser
| Actuel | Cible |
|---|---|
| Ingrédients en texte libre | Ingrédients structurés (quantité, unité, ingrédient, groupe "pour la pâte"…) |
| Follow + Amis | **Un seul modèle : abonnements** (comptes privés en option avec demande d'abonnement) |
| Posts "photo du jour" | **"Je l'ai fait"** : photo + avis rattachés à une recette (c'est le contenu social qui a de la valeur) + posts libres optionnels |
| Fil amis seulement | 2 onglets : **Abonnements** / **Découvrir** (tendances, saison, nouveautés) |
| Notifications par polling | Push natives (Expo Notifications) + temps réel |
| Admin web intégré | Back-office web séparé et minimal (modération + stats) |

### 🗑️ Supprimer
- Système `Friendship` (fusionné dans abonnements).
- Statut "en ligne" (peu utile, coûteux, pose des questions de vie privée).
- Logs en base + page Logs admin → remplacés par logs structurés + Sentry.
- Avatars "identicon" générés côté serveur → initiales/illustrations côté client.
- Upload SVG, `name` en majuscules + `forename` → `displayName` + `@username`.

### ✨ Ajouter : "comme Marmiton, mais mieux"
**Socle recette (MVP)**
1. **Ajustement des portions** : quantités recalculées en direct.
2. **Mode cuisine** : plein écran, écran toujours allumé, une étape à la fois, gros texte, **minuteurs intégrés par étape** (notifs même app fermée), navigation mains sales (gros boutons / swipe).
3. **Liste de courses intelligente** : ajout des ingrédients d'une ou plusieurs recettes, fusion des quantités, tri par rayon, cases à cocher, partage.
4. **Recherche "Mon frigo"** : je tape ce que j'ai → recettes faisables (ou à un ingrédient près).
5. **Filtres puissants** : temps total, budget, difficulté, régime, allergènes, type de plat, saison, ustensiles (airfryer, sans four…).
6. **Carnets** (collections) : favoris rangés en carnets ("Soirs de semaine", "Noël"…), partageables.
7. **Avis "Je l'ai fait"** avec photo, note et astuce : le vrai fil social.
8. **Partage par lien** (deep links) + aperçu riche.
9. **Hors-ligne** : les recettes en favori restent consultables sans réseau.

**Différenciants (v1.1+)**
10. **Remix** : je pars d'une recette existante et je publie ma variante (sans gluten, version airfryer…), avec un arbre des variantes. → signature originale de l'app.
11. **Import de recette depuis une URL** (lecture du balisage schema.org `Recipe` des sites) et **depuis une photo** (OCR / IA) d'une fiche manuscrite ou d'un livre.
12. **Planning de repas** de la semaine → génère la liste de courses.
13. **Valeurs nutritionnelles estimées** + étiquettes allergènes automatiques.
14. **Recettes de saison** : fruits et légumes du mois mis en avant.
15. **Défis hebdo** ("la meilleure quiche avec 5 ingrédients") + badges / niveaux de cuisinier.
16. **Assistant IA** : "qu'est-ce que je fais avec ça ?", substitutions d'ingrédients, adaptation d'une recette à un régime.
17. Mentions `@`, réponses aux commentaires, partage de carnet à plusieurs (foyer).

**Obligatoire pour le Play Store**
- Suppression de compte **dans l'app et via une URL web**.
- Politique de confidentialité en ligne + formulaire "Sécurité des données".
- Contenu généré par les utilisateurs : signalement, **blocage d'utilisateurs**, modération, CGU acceptées à l'inscription.
- Compte développeur perso récent : **test fermé avec au moins 12 testeurs pendant 14 jours** avant la production.
- Icônes adaptatives, splash, captures, fiche store, ciblage du dernier niveau d'API Android exigé.

---

## 5. Stack cible proposée

### Organisation : monorepo
```
apps/
  mobile/     → Expo (Android d'abord, iOS possible ensuite)
  api/        → backend
  admin/      → back-office web minimal (plus tard)
packages/
  shared/     → schémas Zod, types, constantes partagés mobile ↔ api
  config/     → tsconfig, eslint, prettier communs
```
pnpm workspaces + Turborepo.

### Mobile
| Besoin | Choix |
|---|---|
| Framework | **Expo** (dernier SDK stable), New Architecture, TypeScript strict |
| Navigation | **Expo Router** (routes fichiers, deep links natifs) |
| Données serveur | **TanStack Query** (cache, offline, pagination infinie, optimistic UI) |
| État local | Zustand (+ MMKV pour la persistance) |
| Formulaires | React Hook Form + Zod (schémas partagés avec l'API) |
| Style | **NativeWind** (Tailwind, continuité avec l'existant), thème jour/nuit par variables, jetons dans `docs/design/tokens.json` |
| UI perf | expo-image, FlashList, Reanimated, Gesture Handler, Bottom Sheet |
| Médias | expo-image-picker + expo-image-manipulator (compression avant upload) |
| Auth | Tokens dans **expo-secure-store**, Google Sign-In natif |
| Push | expo-notifications |
| i18n | i18next + expo-localization (FR d'abord, EN ensuite) |
| Monitoring | Sentry |
| Build & release | **EAS Build / Submit / Update** (mises à jour OTA) |

### Backend : 2 options, à trancher au "go"
**Option A (recommandée) : API TypeScript maison + PostgreSQL**
- **Fastify** (ou Hono) + **Drizzle ORM** + **PostgreSQL**
- Pourquoi Postgres plutôt que Mongo : les recettes sont très relationnelles (ingrédients ↔ recettes ↔ courses ↔ planning), et la recherche plein texte FR + `pg_trgm` couvre "Mon frigo" et la recherche floue sans service externe.
- **Better Auth** : email/mot de passe, Google, Apple, sessions révocables, compatible Expo.
- Images : stockage S3-compatible (Cloudflare R2), **upload direct depuis le mobile via URL pré-signée**, redimensionnement à la volée.
- Validation Zod partout, rate limiting, helmet, logs pino, erreurs normalisées.
- Hébergement : Railway / Fly.io / un VPS avec Docker + Postgres managé (Neon / Supabase).

**Option B : Supabase (Postgres + Auth + Storage + Realtime managés)**
- Beaucoup moins de backend à écrire et maintenir, sécurité par règles RLS.
- En contrepartie : logique métier éclatée entre SQL/RLS et Edge Functions, plus de dépendance à un fournisseur.

### Tests & qualité
| Niveau | Outil |
|---|---|
| API unitaire + intégration | **Vitest** + Supertest + Postgres de test (Testcontainers) |
| Mobile composants | Jest + React Native Testing Library |
| E2E mobile | **Maestro** (scénarios : inscription, créer recette, mode cuisine, liste de courses) |
| Contrats | Schémas Zod partagés = types identiques client/serveur |
| Lint/format | ESLint + Prettier (ou Biome), TS `strict`, Husky + lint-staged |
| CI | GitHub Actions : lint, typecheck, tests, build EAS de preview sur PR |
| Objectif | 80 %+ de couverture sur l'API, chaque faille de la section 2 couverte par un test de non-régression |

### Données existantes
Script de migration Mongo → Postgres (utilisateurs, recettes, commentaires, notes, favoris) **si tu as des vrais utilisateurs en prod**. Sinon on repart de zéro avec un jeu de données de démo (seed).

---

## 6. Identité & DA (phase 1, à faire ensemble)

> ✅ Faite et validée : voir **[DA.md](DA.md)** (tampon O8, palette Encre & Tomate, Young Serif + Work Sans + Caveat, texture « carnet en détail », design system complet). Le nom retenu est **Feuilleté** (il remplace TuppaGram). Ce qui suit est le cadrage d'origine.

Ce qu'on définira :
1. **Nom** : ⚠️ "Tuppa" évoque fortement la marque déposée *Tupperware*, ce qui est un risque sur le Play Store. On garde, on ajuste, ou on renomme : à trancher en premier. → **Tranché : Feuilleté.**
2. **Positionnement & ton** : ex. "la cuisine du quotidien, entre potes", "le carnet de recettes de famille, moderne", "gourmand & décomplexé"…
3. **Je te proposerai 3 directions visuelles contrastées** sous forme de planches (palette, typo, exemples d'écrans), par exemple :
   - *Carnet de cuisine* : papier, encre, typo éditoriale à empattements, illustrations au trait.
   - *Marché frais* : couleurs vives de légumes, formes rondes, très joyeux.
   - *Bistrot moderne* : contrasté, typographie forte, photo plein cadre, noir + une couleur signature.
4. Logo + icône d'app adaptative, iconographie, illustrations des états vides, motion (micro-animations), ton éditorial.
5. Design system : tokens (couleurs clair/sombre, typo, espacements, rayons), composants de base.

---

## 7. Roadmap par phases (validation à chaque étape)

| # | Phase | Livrable | Validation |
|---|---|---|---|
| 0 | **Audit & plan** | Ce document | ✅ validé |
| 1 | Identité & DA | Nom, 3 planches de direction → 1 retenue, logo, palette, typo → [DA.md](DA.md) | ✅ validée le 11/12/2026 |
| 2 | Spéc produit | Périmètre MVP vs v1.1, parcours utilisateurs, liste des écrans, maquettes basse fidélité → [SPEC.md](SPEC.md) | ✅ validée le 11/12/2026 |
| 3 | Fondations | Monorepo, CI, schéma de base de données, auth, squelette Expo + API qui se parlent → [README](../README.md) | ✅ validée le 12/12/2026 |
| 4 | Backend | Endpoints MVP + tests + seed → [README § API](../README.md#api) | ✅ validée le 12/12/2026 |
| 5 | Design system mobile | Tokens + composants (boutons, cartes recette, champs, sheets…) → [README § Design system](../README.md#design-system) | ✅ validée le 12/12/2026 |
| 6 | Écrans par lots | Auth/onboarding → Découvrir/Recherche → Recette/Mode cuisine → Création → Profil/Carnets → Courses → Social/Notifs → [README § Écrans](../README.md#écrans) | les 7 lots sont construits, fusionnés dans refonte/feuillete et testés de bout en bout en web sur la vraie API ; lot 1 ✅ validé le 12/12/2026 (« go lot 2 dans le cloud stp ») ; le 12/12/2026, passage à la phase 7 demandé (« met le guide et tout sur github pour que je continue phase 7 sur mon pc ») |
| 7 | Qualité | E2E Maestro, perf, accessibilité, i18n, hors-ligne → guide de reprise : [PHASE-7.md](PHASE-7.md) | le 13/12/2026, « Go phase 7 ici finalement » ; construite le 14/12/2026 (déploiement Dokploy + EAS, scénarios Maestro, accessibilité, `expo-image`, recettes enregistrées hors ligne, mécanisme i18n, suggestion du soir, ingrédients de base) ; présentée le 14/12/2026, restes listés dans PHASE-7.md § 4 ; le 14/12/2026, passage à la phase 8 demandé (« Oui, maintenant j'ai créer le compte google play dev on peut commencer à tout remplir pour publier ? ») |
| 8 | Release | Fiche Play Store, confidentialité, test fermé (12 testeurs / 14 jours), production | ← **on est ici** : compte Google Play développeur créé ; le 14/12/2026, la refonte passe sur `main` (« Bascule et donne tous les .env », ancienne app au tag `tuppagram-v1`) ; le 15/12/2026, API en ligne sur `https://feuillete.teovillet.fr`, APK et AAB construits avec EAS, Play Console en cours → point de reprise : [PHASE-8.md](PHASE-8.md) ✋ |

Phase 6, lot 4 (création et modification de recette : saisie guidée en 3 étapes, ingrédients analysés en direct, minuteurs, photos, brouillon gardé sur le téléphone et synchronisé, publication, modification, suppression) : fait, testé en web sur la vraie API, fusionné dans refonte/feuillete ; en attente de ta validation ✋

> Phase 6, lot 6 (Courses : liste par rayon, ajout à la main, retrait d'une recette, vidage, partage, hors ligne) : fait, testé en web sur la vraie API, fusionné dans refonte/feuillete ; en attente de ta validation ✋

> Phase 6, lot 7 (Social et notifications : écran Notifications par jour avec regroupement par recette, cloche et pastille des non lues sur l'accueil, lu / tout lu, toucher d'un push qui ouvre le bon écran app fermée ou en arrière-plan, écran d'explication au premier tampon reçu, état de la permission dans les réglages, réglage « Minuteurs » respecté, push regroupé au-delà de 3 tampons par heure) : fait, testé en web sur la vraie API avec deux comptes de démo, fusionné dans refonte/feuillete ; la réception réelle des pushs demande un build EAS sur un téléphone. **Les 7 lots de la phase 6 sont construits**, fusionnés et testés de bout en bout : en attente de ta validation ✋

> Phase 6, lot 5 (Profil et carnets : mon profil, profil d'une autre personne avec abonnement, abonnés et demandes, carnets, modification du profil, réglages avec thème, goûts, ingrédients de base, notifications, compte privé, bloqués et suppression du compte) : fait, testé en web sur la vraie API, fusionné dans refonte/feuillete ; en attente de ta validation ✋

L'ancienne app web reste dans le repo (dossier `legacy/`) jusqu'à ce que la nouvelle la remplace, puis on la supprime.

---

## 8. Décisions à confirmer avec le "go" (mes recommandations par défaut)

1. **Backend** : Option A (Fastify + Postgres + Drizzle + Better Auth), sauf si tu préfères Supabase.
2. **Plateformes** : Android d'abord, code prêt pour iOS.
3. **Web** : pas de version web grand public au départ (juste un back-office admin + une page web de partage de recette / suppression de compte).
4. **Données** : on repart de zéro avec un seed, sauf si tu as des utilisateurs à migrer.
5. **Langue** : FR au lancement, i18n prête pour l'EN.
6. **Monétisation** : rien au MVP (option plus tard : premium planning/IA, sans pub intrusive).
