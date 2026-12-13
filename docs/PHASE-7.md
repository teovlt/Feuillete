# Reprendre la refonte sur un autre ordinateur : phase 7 (Qualité)

Ce guide sert à continuer le travail ailleurs que sur l'ordinateur où les phases 0 à 6 ont été faites.
Il rassemble l'état du projet au 12/12/2026, l'installation de zéro et le plan de la phase 7.

## 1. Où on en est

- Branche de travail : **`refonte/feuillete`**. Tout y est fusionné et poussé.
  Il ne reste que `main` (l'ancienne app web, à ne pas toucher) et `refonte/feuillete` sur GitHub.
- Phases 0 à 6 faites (détail dans [REFONTE.md § 7](REFONTE.md#7-roadmap-par-phases-validation-à-chaque-étape)).
  La phase 6 (tous les écrans, en 7 lots) a été testée de bout en bout en web sur la vraie API.
- CI GitHub Actions verte sur le dernier commit : lint, types, tests (273 mobile, 51 partagés, 111 API),
  build de l'API, export du bundle Android, contrôle des migrations Drizzle, `expo-doctor`.
- **Jamais lancée sur un vrai téléphone Android** : c'est le premier chantier de la phase 7.

Documents de référence :

| Document | Contenu |
|---|---|
| [README](../README.md) | Organisation du monorepo, démarrage, API, design system, écrans, base de données |
| [REFONTE.md](REFONTE.md) | Audit de l'ancienne app, stack, feuille de route par phases et avancement |
| [SPEC.md](SPEC.md) | Spec produit : périmètre MVP, écrans, parcours P1 à P8, règles métier, exigences transverses (§ 10) |
| [DA.md](DA.md) | Direction artistique « Carnet de cuisine » ; jetons dans `design/tokens.json`, logos dans `design/assets/` |
| `apps/mobile/AGENTS.md` | Règles Expo (SDK 58) pour un agent : toujours lire la doc versionnée, `npx expo install`… |

## 2. Installer sur un nouvel ordinateur

Prérequis : Git, **Node 24** (voir `.nvmrc`), Docker (pour Postgres), et pnpm 9 via Corepack.

```bash
git clone git@github.com:teovlt/Feuillete.git feuillete
cd feuillete
git switch refonte/feuillete
corepack enable                           # fournit pnpm 9.3 (champ packageManager)
pnpm install
cp apps/api/.env.example apps/api/.env    # puis mets un BETTER_AUTH_SECRET : openssl rand -base64 32
pnpm db:up                                # Postgres 17 sur le port 5433 (FEUILLETE_DB_PORT pour en changer)
pnpm db:migrate
pnpm db:seed                              # 202 ingrédients + 53 recettes du compte @feuillete
pnpm db:seed:demo                         # 4 comptes de démo (identifiants dans le README)
```

Lancer :

```bash
pnpm dev:api                              # API sur http://localhost:4000
pnpm --filter @feuillete/mobile web       # version web de dev sur http://localhost:8081 (vérifs rapides)
pnpm dev:mobile                           # Metro pour un téléphone (build de dev nécessaire, voir § 4)
```

Vérifier que tout est bon, comme la CI :

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test                                 # les tests API utilisent la base feuillete_test du même Postgres
pnpm build
```

### Pièges connus

- **Erreurs de types sur les routes après un `expo start`** : le dossier généré `apps/mobile/.expo/types` est périmé.
  `rm -rf apps/mobile/.expo/types` puis relance `pnpm typecheck`.
- **`expo start` avec `CI=1`** ne surveille pas les fichiers : il sert l'ancien code tant qu'on ne le relance pas.
- Ports : Postgres sur **5433** et API sur **4000**, pour ne pas gêner d'autres projets sur 5432 / 3000.
- Ajouter un paquet à l'app : `npx expo install <paquet>` (versions compatibles SDK 58), jamais `pnpm add` direct.
- Après un changement du schéma Drizzle : `pnpm db:generate`, relire la migration SQL, la commiter
  (la CI échoue si le schéma a bougé sans migration).

## 3. Façon de travailler (gardée depuis le début de la refonte)

- **Validation à chaque phase** : on finit une phase, on la présente, on attend le « go » avant la suivante.
  On note l'avancement et les validations dans le tableau de [REFONTE.md § 7](REFONTE.md#7-roadmap-par-phases-validation-à-chaque-étape).
- On ne touche jamais à `main`. Le travail se fait sur `refonte/feuillete`, ou sur une branche coupée depuis elle
  (une par lot), fusionnée en avance rapide après test.
- Avant de fusionner un lot : test de bout en bout (web sur la vraie API, puis téléphone dès que possible),
  et `format:check`, `lint`, `typecheck`, `test`, `build` au vert.
- Textes de l'app en français, ton du carnet (voir DA.md). Les comptes et mots de passe de démo ne servent qu'en local.

## 4. Phase 7 : Qualité

Livrable prévu dans la feuille de route : E2E Maestro, perf, accessibilité, i18n, hors ligne.
Les exigences chiffrées sont dans [SPEC.md § 10](SPEC.md#10-exigences-transverses).

### 4.1 D'abord : faire tourner l'app sur un vrai Android

L'app utilise des modules natifs absents d'Expo Go (keep-awake, notifications, image picker / manipulator,
file system, network, AsyncStorage) : il faut un **build de dev**.

- `apps/mobile/eas.json` existe (profils `development`, `preview` en APK, `production`) et `expo-dev-client` est installé :
  `npx eas-cli@latest init` puis `build --profile development --platform android` (détail dans [DEPLOIEMENT.md](DEPLOIEMENT.md) § 3).
  Ou en local avec Android Studio : `npx expo run:android`.
- En dev, l'app trouve seule l'API sur l'IP de l'ordinateur qui sert Metro, port 4000 (`src/lib/config.ts`) ;
  pour un build `preview` ou `production`, `EXPO_PUBLIC_API_URL` (voir `apps/mobile/.env.example`).
  Mets aussi cette IP dans `BETTER_AUTH_URL` de `apps/api/.env` pour la connexion depuis le téléphone.
- Refaire sur le téléphone le parcours complet testé en web : inscription et onboarding, découvrir, recherche,
  frigo, fiche, mode cuisine (écran allumé, minuteurs, notification), Je l'ai fait, création avec photos,
  profil, courses, notifications.

### 4.2 Tests de bout en bout Maestro

Scénarios demandés par la spec : **P1** premier lancement, **P3** cuisiner une recette, **P4** publier une recette,
**P5** les courses de la semaine. À lancer sur le build de dev, puis à brancher dans la CI si possible.

### 4.3 Accessibilité

Contraste AA, libellés lecteur d'écran sur toutes les icônes, zones tactiles de 44 px, texte agrandi jusqu'à ×1,3,
réduction des animations respectée. À vérifier avec TalkBack sur le téléphone.
Note : sur la version web, `accessibilityState` (case cochée…) ne devient pas `aria-checked` ; sur Android il marche.

### 4.4 Performance

Démarrage à froid sous 2 s sur un milieu de gamme, fil à 60 i/s, images compressées avant l'envoi (déjà : 1600 px, WebP).
Mesurer sur un build `preview` (pas en dev).

### 4.5 Hors ligne

La spec veut recettes enregistrées, liste de courses et brouillons stockés localement et synchronisés au retour du réseau.
Déjà fait : brouillons (téléphone + synchro), liste de courses (file d'attente hors ligne).
Reste : **recettes enregistrées gardées durablement hors ligne** (aujourd'hui, seulement le cache des requêtes).

### 4.6 i18n

Français au lancement, l'app doit être prête pour l'anglais : sortir les textes dans des fichiers de traduction.

### 4.7 Restes des lots de la phase 6

- Vraie réception des pushs : build EAS + identifiants FCM (le serveur envoie déjà via Expo).
- Notification de minuteur en cours quand l'app est en arrière-plan : demande un service au premier plan.
- Suggestion du soir : le réglage existe, l'envoi automatique quotidien (tâche planifiée côté API) reste à faire.
- Textes légaux complets (conditions, confidentialité) : nécessaires avant la phase 8.
- Feuille « Ajouter aux courses » : le bouton annonce aussi le sel, le poivre… qui ne sont pas ajoutés
  (« Ajouter 8 ingrédients » pour 6 articles réellement ajoutés).

Ensuite, phase 8 (Release) : fiche Play Store, confidentialité, test fermé (12 testeurs pendant 14 jours), production.

## 5. Reprendre avec Claude Code

La mémoire de Claude Code reste sur l'ordinateur où elle a été écrite : sur le nouveau PC, Claude repart du dépôt.
Le [CLAUDE.md](../CLAUDE.md) à la racine lui donne les règles du projet et l'envoie vers ce guide.
Pour démarrer, une phrase suffit, par exemple :
« Lis docs/PHASE-7.md et lance la phase 7 en commençant par le build de dev Android. »
