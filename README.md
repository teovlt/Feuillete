# Feuilleté

Le carnet de recettes qu'on se passe entre proches : une app Android (Expo) et son API.

> Refonte complète de l'ancienne app web TuppaGram, rangée dans [`legacy/`](legacy/) pour référence.
> Reprendre le travail : [docs/PHASE-8.md](docs/PHASE-8.md) (phase en cours) · installation : [docs/PHASE-7.md](docs/PHASE-7.md) § 2
> Mettre en ligne (API sur Dokploy, APK de test via EAS) : [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md)
> Publier sur Google Play (fiche, formulaires, test fermé, production) : [docs/PLAY-STORE.md](docs/PLAY-STORE.md)
> Plan, audit et avancement : [docs/REFONTE.md](docs/REFONTE.md) · Direction artistique : [docs/DA.md](docs/DA.md) · Spec produit : [docs/SPEC.md](docs/SPEC.md)

## Organisation

```
apps/
  mobile/    app Expo (Expo Router, NativeWind, TanStack Query, Better Auth)
  api/       API Fastify + Drizzle + PostgreSQL + Better Auth
packages/
  shared/    constantes métier, schémas Zod et règles partagés app ↔ API
  config/    tsconfig et ESLint communs
docs/        refonte, DA (jetons, logos, planche), spec
legacy/      ancienne app web MERN (sera supprimée à la sortie)
```

Monorepo pnpm + Turborepo. Node 22 ou plus (24 recommandé, voir `.nvmrc`).

## Démarrer en local

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # puis mets un BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm db:up                                # Postgres sur le port 5433 (Docker)
pnpm db:migrate
pnpm db:seed                              # référentiel d'ingrédients + 53 recettes du compte @feuillete
pnpm db:seed:demo                         # facultatif : 4 comptes de démo avec abonnements, tampons, commentaires
pnpm dev:api                              # API sur http://localhost:4000
pnpm dev:mobile                           # Metro : ouvre l'app avec Expo Go ou un build de dev
```

Sur un téléphone, l'app joint l'API via l'IP de ton ordinateur (port 4000). Pense à mettre cette IP dans
`BETTER_AUTH_URL` de `apps/api/.env` si tu testes la connexion depuis le téléphone.
`pnpm --filter @feuillete/mobile web` lance aussi une version web de dev (pratique pour vérifier vite, pas un produit).

Comptes de démo (dev uniquement, refusé en production) : `lea.cuisine`, `malik.mijote`, `camille.patisse` (privé),
`jo.vege`, emails `<pseudo avec un tiret>@demo.feuillete.app`, mot de passe `feuillete-demo`.

## API

Documentation interactive (OpenAPI) sur http://localhost:4000/docs en dev, générée depuis les schémas Zod de
`packages/shared/src/api.ts`, qui servent aussi de contrat à l'app. Les routes de l'app sont sous `/v1`, celles de
l'authentification sous `/api/auth` (Better Auth). Hors `/v1` : `/media/*` (photos), `/r/:id` et `/u/:pseudo` (pages
de partage avec aperçu), `/compte/supprimer` (exigée par le Play Store), `/.well-known/assetlinks.json`.

Création de recette : `POST /v1/recipes` accepte un `id` (UUID) choisi par l'app, ce qui rend la création idempotente
(un brouillon renvoyé après une coupure réseau n'est pas dupliqué) ; les erreurs `RECIPE_INCOMPLETE` donnent les champs
en cause dans `error.details` (`[{ path, message }]`).

Notifications : `GET /v1/notifications` (par curseur), `GET /v1/notifications/unread-count`, `POST
/v1/notifications/read` (`ids`, ou toutes). Chaque push porte `pushDataSchema` (`packages/shared/src/api.ts`) :
notification, type, recette, commentaire et @pseudo de l'auteur, de quoi ouvrir le bon écran. Au-delà de 3 tampons
reçus en une heure, le 4ᵉ envoie un seul push qui les résume (`grouped`), les suivants de l'heure aucun ; les
notifications restent toutes dans la liste. `pnpm db:seed:demo` crée les notifications des abonnements de démo.

Profils : `GET /v1/me` compte mes recettes publiées, les recettes différentes que j'ai tamponnées (`counts.stamps`),
mes abonnés, mes abonnements et les demandes en attente ; `GET /v1/users/:pseudo` donne aussi `shareUrl` (la page
`/u/:pseudo`).

Modération : personne ne devient admin tout seul. Pour donner (ou retirer) le rôle :

```bash
pnpm --filter @feuillete/api admin:grant prenom@exemple.fr
pnpm --filter @feuillete/api admin:grant prenom@exemple.fr --revoke
```

## Vérifier

```bash
pnpm lint
pnpm typecheck
pnpm test          # tests API sur la base feuillete_test (Postgres de docker compose), paquet partagé, composants mobiles
                   # test/security.test.ts rejoue une à une les 15 failles de l'audit de l'ancienne app
pnpm format:check
```

La CI GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) lance tout ça, vérifie que le schéma Drizzle
n'a pas changé sans migration, construit l'API et exporte le bundle Android.

Les parcours P1, P3, P4 et P5 de la spec ont aussi leurs scénarios Maestro, à lancer sur un téléphone ou un émulateur :
[apps/mobile/.maestro/README.md](apps/mobile/.maestro/README.md).

Les textes de l'app passent peu à peu par `t()` ([src/lib/i18n.ts](apps/mobile/src/lib/i18n.ts), catalogue
`src/lib/messages/fr.ts`) : un nouveau texte va dans le catalogue, pas en dur dans l'écran.

## Design system

Les jetons de la DA ([`docs/design/tokens.json`](docs/design/tokens.json)) sont branchés sur NativeWind
(`apps/mobile/tailwind.config.js`, couleurs jour / « Carnet de nuit » par variables CSS) et sur un module TypeScript
(`apps/mobile/src/theme`) pour les SVG et les animations : `useTheme()` donne le schéma et les couleurs, `ThemeProvider`
impose un schéma à un sous-arbre, `useAppFonts()` charge Young Serif, Work Sans et Caveat avec expo-font. Après une
modification des couleurs : `pnpm --filter @feuillete/mobile theme` régénère `src/theme/global.css`.

Les composants sont dans [`apps/mobile/src/components`](apps/mobile/src/components) (un fichier par famille, tout est
exporté par `@/components`) : texte, icônes, boutons (principal, secondaire, discret, danger, icône, « Tamponner »),
champs (texte, mot de passe, recherche, zone de texte, compteur), puces et étiquettes, cases, radios, interrupteurs,
note, avatars, tampon animé et tache de café, cartes recette (grande, ligne, mini), carte du fil, barre du haut avec
la marque, barre d'onglets, onglets soulignés et segmentés, intercalaires, feuille du bas, dialogue, toasts, états
vides, squelettes, lignes de courses, d'ingrédient, d'étape avec minuteur, de notification, de réglage et de personne à suivre, fond carnet.
Ceux qui affichent des données prennent les types de `packages/shared/src/api.ts`.

**Catalogue** : en dev, ouvre `feuillete://dev/catalogue` (ou le lien « Catalogue du design system (dev) » de
l'accueil et de l'écran de bienvenue). Il montre chaque composant et ses états, en jour et en nuit. En production,
toute adresse sous `/dev` renvoie à l'accueil. Accessibilité : cibles de 48 dp, rôles et libellés pour le lecteur
d'écran, contrastes AA vérifiés par un test (`src/theme/__tests__/tokens.test.ts`), texte qui suit la taille choisie
dans le téléphone, animations remplacées par un fondu si le téléphone le demande.

## Écrans

Les écrans sont des routes Expo Router dans [`apps/mobile/src/app`](apps/mobile/src/app), groupés par parcours ; le
code propre à un parcours (hors composants génériques) est dans `apps/mobile/src/features`. Le layout racine aiguille
selon la session : sans compte → `(auth)`, compte sans onboarding → `(onboarding)`, sinon → `(tabs)`.

- **Accès** (`(auth)`) : bienvenue, inscription (email ou Google, CGU à cocher dans les deux cas), connexion, mot de
  passe oublié puis « lien envoyé » (même réponse que le compte existe ou non), nouveau mot de passe ouvert par le lien
  du mail (`feuillete://reset-password?token=…`).
- **Onboarding** (`(onboarding)`) : @pseudo s'il manque (compte créé avec Google), régimes et allergies, envies, proches
  à suivre ; chaque étape se passe, « Terminer » enregistre tout (`POST /v1/me/onboarding`).
- **Permission des notifications** (`notifications-permission`) : écran d'explication, présenté une seule fois, avant
  la demande du système : au premier minuteur du mode cuisine, au premier tampon reçu (sur les onglets, quand une
  notification « a tamponné ta recette » non lue arrive) et à la demande depuis les réglages. Le jeton push est envoyé
  à l'API à chaque ouverture de session (il faut un projet EAS).
- **Accueil** (`(tabs)/index`) : cloche en haut à droite avec la pastille des notifications non lues
  (`GET /v1/notifications/unread-count`, relu toutes les minutes, au retour au premier plan et à chaque push reçu) ;
  « Pour toi » (suggestions du moment selon mes régimes, allergies et envies, raccourci
  « Dans mon frigo », ce que mes amis ont cuisiné, de saison, tendances, puis les dernières recettes publiées à
  l'infini) et « Amis » (fil des tampons et des publications des comptes suivis, par curseur). Tirer pour rafraîchir,
  squelettes, états vide, erreur et hors ligne.
- **Recherche** (`(tabs)/search`) : recettes (plein texte pendant la frappe, filtres en feuille du bas : saison, temps,
  budget, difficulté, type de plat, régimes, allergènes à exclure, tri) et personnes (avec abonnement). Mes régimes et
  allergies de l'onboarding sont appliqués d'office, en puces retirables. Sans texte : recherches récentes (gardées sur
  le téléphone, par compte), frigo, de saison et tendances. `?seasonal=1` et `?mode=people` servent aux liens de
  l'accueil.
- **Dans mon frigo** (`fridge`) : saisie libre ou suggestions du référentiel, recettes faisables triées par
  ingrédients manquants (« Tu as tout », « Il manque : X », « Il manque n ingrédients ») ; le contenu du frigo reste sur
  le téléphone.
- **Fiche recette** (`recipe/[id]`) : photo (tamponnée si je l'ai faite), auteur avec « Suivre », temps, difficulté,
  budget, saison, régimes et allergènes ; portions ajustables (quantités recalculées par le parser partagé),
  ingrédients par groupe, astuce, étapes avec leurs minuteurs ; « Je l'ai fait ! », marque-page (appui long : carnets),
  « Ajouter aux courses » (portions et ingrédients à cocher), « Ils l'ont faite », commentaires, partage du lien
  `/r/:id`, signalement. États chargement, erreur, hors ligne (cache affiché avec un bandeau) et introuvable ou privée
  (l'API répond 404 dans les deux cas). Brouillon et recette masquée signalés à l'auteur. Les recettes enregistrées
  sont gardées sur le téléphone (AsyncStorage, par compte, effacées à la déconnexion) et s'ouvrent sans réseau ;
  dans « Ajouter aux courses », les ingrédients de base (Réglages) sont décochés d'office.
- **Je l'ai fait !** (`recipe/[id]/stamp`, modale) : note, avis, astuce, « Prévenir l'auteur » ; tampon animé et
  compteur « fait n fois », tache de café à 5. La photo du tampon arrive avec la création (lot 4).
- **Commentaires** (`recipe/[id]/comments`) : liste à l'infini, réponse à un commentaire, suppression (le mien, ou
  tout commentaire sur ma recette), signalement.
- **Mode cuisine** (`recipe/[id]/cook`) : une étape par écran en gros texte, écran toujours allumé (expo-keep-awake),
  balayage ou boutons pour changer d'étape, ingrédients de l'étape (aux portions choisies sur la fiche). Minuteurs
  détectés dans le texte : lancer, pause, +1 min, remise à zéro, plusieurs en même temps (bandeau pour y revenir) ;
  vibration à la fin et notification locale si l'app est en arrière-plan. Le premier minuteur passe par l'écran de
  permission des notifications. Quitter avec un minuteur en cours ou en cours de recette demande confirmation ; à la
  fin, « Tu l'as faite ? » mène au tampon.
- **Créer** (`(tabs)/create`, `recipe-editor/new`, `recipe-editor/[id]`) : nouvelle recette en 3 étapes (infos et
  photos, ingrédients, étapes) puis aperçu. Lignes d'ingrédients en texte libre analysées en direct (quantité, unité,
  ingrédient), reconnues ou non dans le référentiel, suggestions, groupes (« Pour la pâte »), saisie de plusieurs lignes
  collées ; étapes à réordonner, minuteurs détectés dans le texte (ajustables) ; photos réduites à 1600 px en WebP puis
  envoyées avec leur progression. Le brouillon est gardé en continu sur le téléphone (un fichier JSON par compte dans
  le dossier Documents de l'app, expo-file-system) et synchronisé avec le serveur dès qu'il a un titre ; une recette
  publiée n'est modifiée en ligne qu'à « Enregistrer ». L'onglet liste mes brouillons et mes dernières recettes.
- **Courses** (`(tabs)/shopping`, code dans `src/features/shopping`) : articles fusionnés et rangés par rayon, recettes
  d'origine en puces (voir la recette, retirer ses articles d'un coup), cases à cocher, ajout à la main (« 2 l lait »,
  suggestions du référentiel), suppression par appui long avec « Annuler », vidage des cochés, tout effacer, partage en
  texte. Hors ligne : la dernière liste et les changements en attente restent sur le téléphone (AsyncStorage, par
  compte) et partent dans l'ordre au retour du réseau ; un changement refusé par le serveur est annulé à l'écran.
  La fiche recette ajoute une recette avec `useAddRecipeToList()` (`src/features/shopping/hooks.ts`).
- **Profil** (`(tabs)/profile`, code dans `src/features/profile`) : avatar, nom, @pseudo, ville, bio, compteurs
  (recettes, tampons, abonnés, abonnements), puis « Mon carnet » (mes recettes publiées), « Tamponnées » et « Favoris »
  (« Tous mes favoris » et mes carnets, « Nouveau carnet »). Raccourcis vers les réglages, « Modifier mon profil » et
  les demandes d'abonnement en attente.
- **Profil d'une autre personne** (`user/[pseudo]`, seul le pseudo passe dans l'adresse) : suivre, demande envoyée
  (compte privé), se désabonner, « Te suit » ; recettes et tampons, ou « Ce carnet est privé » ; menu ⋯ : partager le
  lien `/u/:pseudo`, signaler, bloquer. On y arrive depuis l'auteur d'une fiche recette, la recherche de personnes et le
  fil Amis (`openProfile(pseudo)` dans `src/features/profile/parts.tsx`). Mon propre pseudo renvoie sur l'onglet Profil.
- **Abonnés et abonnements** (`user/[pseudo]/followers`, `user/[pseudo]/following`) et **demandes d'abonnement**
  (`follow-requests` : accepter ou refuser).
- **Carnet** (`notebook/[id]`, `notebook/favoris` pour mes favoris) : recettes du carnet, retrait avec « Annuler »,
  renommer, supprimer (avec confirmation ; les recettes restent dans les favoris).
- **Modifier mon profil** (`profile/edit`, modale) : photo (mêmes outils que la création : recadrage carré, WebP, envoi
  avec progression), nom, @pseudo (pris → message sous le champ), bio, ville ; seuls les champs changés partent.
- **Réglages** (`settings`, code dans `src/features/settings`) : compte (email, mot de passe, déconnexion), compte
  privé (passer en public accepte les demandes en attente, d'où une confirmation), utilisateurs bloqués, régimes,
  allergies et envies (mêmes choix que l'onboarding), ingrédients de base (ignorés par « Dans mon frigo »),
  notifications par type, thème (comme le téléphone, jour, carnet de nuit : gardé sur le téléphone,
  `src/theme/preference.tsx`), langue (français seulement), pages légales et suppression du compte en deux temps
  (@pseudo à retaper, mot de passe si le compte en a un), qui déconnecte et vide le cache.
- **Notifications** (`notifications`, code dans `src/features/notifications`) : par jour (aujourd'hui, hier, cette
  semaine, plus tôt), un tampon sur ma recette, un nouvel abonné, une demande d'abonnement, un commentaire, une
  réponse, chacun avec son signe sur l'avatar et la vignette de la recette. Dans une même journée, les tampons, les
  commentaires et les réponses sur une même recette ne font qu'une ligne (« Léa, Malik et 2 autres ont tamponné ta
  recette… »). Toucher une ligne la marque comme lue et ouvre la recette, ses commentaires (le commentaire en
  question surligné, `?commentId=`), le profil ou les demandes d'abonnement ; « Tout marquer comme lu » ; page après
  page, tirer pour rafraîchir ; états vide, hors ligne (liste en cache avec un bandeau) et erreur.
- **Notifications push** (`src/features/notifications/push.ts`, branché dans le layout racine) : toucher une
  notification ouvre le même écran que dans la liste, app fermée (dernière réponse du système au démarrage) comme en
  arrière-plan, et la marque comme lue ; un push regroupé (plus de 3 tampons en une heure) ouvre la liste. App
  ouverte, un push ne s'affiche pas mais met la pastille à jour. Les réglages par type sont appliqués par l'API ; le
  réglage « Minuteurs » coupé, le mode cuisine ne programme plus de notification de fin. Les réglages montrent aussi
  l'état de la permission du téléphone (activer, ou ouvrir les réglages du système si elle est refusée).
- **Conditions et confidentialité** (`legal/[doc]`) : résumés provisoires tirés de la spec, à remplacer par les textes
  complets en phase 8.

Tests des écrans : `apps/mobile/src/features/*/__tests__` (l'API et l'authentification y sont simulées).

## Base de données

Le schéma est dans [`apps/api/src/db/schema`](apps/api/src/db/schema) (Drizzle, enums tirés de `packages/shared`).
Après une modification : `pnpm db:generate` crée la migration SQL dans `apps/api/drizzle/`, à relire puis commiter.
