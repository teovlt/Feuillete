# Reprendre la phase 8 (Release) : point au 15/12/2026

La phase 8 met Feuilleté sur Google Play. Ce point dit ce qui est en ligne, ce qui est fait dans la Play Console
et ce qui reste. Installation d'un nouvel ordinateur : [PHASE-7.md § 2](PHASE-7.md#2-installer-sur-un-nouvel-ordinateur).
Le détail de chaque formulaire de la Play Console : [PLAY-STORE.md](PLAY-STORE.md).

## 1. Ce qui est en ligne

| Quoi | Où | État |
|---|---|---|
| Code | GitHub `teovlt/Feuillete`, branche **`main`** (l'ancienne app : `legacy/` et tag `tuppagram-v1`) | CI verte |
| API | Dokploy sur le VPS, service Application qui déploie `main` (Autodeploy), Dockerfile `apps/api/Dockerfile` | en ligne |
| Base | Dokploy, service PostgreSQL 17 (`feuillete-db`), URL interne dans `DATABASE_URL` de l'API | en ligne |
| Domaine | **`https://feuillete.teovillet.fr`** (enregistrement A `feuillete` chez le registrar de teovillet.fr) | `/health` ok |
| Pages publiques | `/confidentialite`, `/conditions`, `/compte/supprimer`, `/.well-known/assetlinks.json` | vérifiées le 15/12 |

Les variables de l'API se règlent dans Dokploy (onglet Environment), jamais dans le dépôt :
modèle dans [DEPLOIEMENT.md § 2](DEPLOIEMENT.md) et `apps/api/.env.example`.
`ANDROID_CERT_FINGERPRINTS` contient l'empreinte SHA-256 de la clé EAS (`D6:BA:92:…:C3:E4`).

## 2. L'app (EAS)

- Projet Expo **`@teovlt/feuillete`** (id `c6ab4249-…`, déjà dans `apps/mobile/app.json`), identifiant Android
  **`com.feuillete.myapp`** (définitif), version 1.0.0.
- La clé de signature est **gardée par EAS** (« Build Credentials MRdaURy7zh ») : rien à copier sur un nouveau PC,
  seulement `npx eas-cli@latest login`.
- `EXPO_PUBLIC_API_URL=https://feuillete.teovillet.fr` est réglée sur EAS pour `preview` et `production`.
- Builds faits le 15/12 : un **APK** `preview` (versionCode 1, installé sur le téléphone de test) et un **AAB**
  `production` (versionCode 2) pour la Play Console.
- **Toujours lancer les commandes EAS depuis `apps/mobile`** (depuis la racine, EAS crée un `app.json` parasite).

```bash
cd apps/mobile
npx eas-cli@latest build -p android --profile preview      # APK à installer directement
npx eas-cli@latest build -p android --profile production   # AAB pour Google Play (versionCode +1 tout seul)
```

## 3. Play Console : fait et reste

Compte développeur **personnel** : le test fermé (12 testeurs, 14 jours d'affilée) est obligatoire avant la production.

Fait au 15/12 (à revérifier dans le tableau de bord de la Console) :
- application créée, fiche principale et visuels (`docs/store/`) en cours ou faits ;
- formulaires « Contenu de l'application » en cours (sécurité des données : email + mot de passe, suppression
  via `https://feuillete.teovillet.fr/compte/supprimer`) ;
- release de **tests internes** en cours de création avec l'AAB. Deux erreurs sont apparues
  (« ne permet à aucun utilisateur actuel d'effectuer une mise à jour… », « ne permet pas d'ajouter ni de supprimer
  des app bundles ») : la release n'avait pas de bundle. Conseil donné : supprimer le brouillon, recréer la release,
  importer le `.aab` du build production et attendre la ligne « 2 (1.0.0) » avant Suivant.

Reste, dans l'ordre :
1. Release de tests internes publiée, testeurs ajoutés, lien d'inscription envoyé (Google n'envoie aucun email).
2. Configuration → Intégrité de l'application : ajouter le SHA-256 de la **clé Google Play** à
   `ANDROID_CERT_FINGERPRINTS` sur Dokploy (après la clé EAS, séparé par une virgule), redéployer.
3. Compte de test pour l'examen de Google, créé depuis l'app sur l'API en ligne, puis page « Accès à l'application »
   (texte anglais dans [PLAY-STORE.md § 4](PLAY-STORE.md)).
4. Captures d'écran prises sur le téléphone (liste dans PLAY-STORE.md § 8).
5. Toutes les cartes « Contenu de l'application » au vert.
6. **Test fermé** avec au moins 12 testeurs (viser 15–20), lien d'inscription envoyé, 14 jours d'affilée.
7. Demande d'accès à la production, puis release de production.

Plus tard, facultatif : connexion Google (`GOOGLE_CLIENT_ID` / `SECRET`, client OAuth « Web », redirection
`https://feuillete.teovillet.fr/api/auth/callback/google`, sans logo), emails avec Resend (domaine
`feuillete.teovillet.fr`, `MAIL_FROM=Feuilleté <noreply@feuillete.teovillet.fr>`), notifications push sur Android
(Firebase + clé FCM V1, [DEPLOIEMENT.md § 3](DEPLOIEMENT.md)).

## 4. Rappels de méthode

- `main` = production : un push sur `main` redéploie l'API. Travailler sur une branche courte, tout vérifier
  (format, lint, types, tests, build, test de bout en bout), puis fusionner en avance rapide.
- Toute modification de l'app (code ou `app.json`) demande un nouveau build EAS ; pour Google Play, un nouvel AAB
  `production` importé dans une nouvelle release.
- La phase 7 a été présentée ; la phase 8 se termine à la mise en production, à présenter avant de la dire finie.
