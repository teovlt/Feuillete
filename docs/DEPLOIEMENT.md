# Déployer Feuilleté (API sur Dokploy, app en APK de test)

En attendant le Play Store (phase 8), on met en ligne :

- **l'API et sa base Postgres** sur ton VPS Dokploy, derrière un sous-domaine en HTTPS ;
- **l'app Android** sous forme d'APK construit par EAS, à installer sur ton téléphone et celui de tes testeurs.

L'image Docker de l'API est testée par la CI à chaque push : elle démarre sur une base vide, applique les migrations,
charge le référentiel et les 53 recettes @feuillete, puis répond sur `/health`.

## 0. Ce qu'il te faut

- Un sous-domaine qui pointe vers le VPS, par exemple `api.feuillete.fr` : un enregistrement DNS **A** vers l'IP du VPS
  (et **AAAA** si tu as de l'IPv6). Dans la suite, remplace `api.exemple.fr` par le tien.
- Dokploy avec accès au dépôt GitHub `teovlt/Feuillete` (Settings → Git → GitHub, l'app GitHub de Dokploy).
- Un compte Expo (gratuit) pour EAS : <https://expo.dev/signup>.
- Facultatif mais conseillé : un compte [Resend](https://resend.com) pour les emails « mot de passe oublié »
  (sans clé, les emails partent seulement dans les journaux de l'API).

## 1. La base de données

Dans Dokploy : **Projects → Create Project** « Feuilleté », puis dans le projet **Create Service → Database → PostgreSQL**.

| Champ | Valeur |
|---|---|
| Name | `feuillete-db` |
| Database Name | `feuillete` |
| Database User | `feuillete` |
| Database Password | un mot de passe long (le générateur de Dokploy convient) |
| Docker Image | `postgres:17` |

**Create**, puis **Deploy**. Ne publie pas de port externe : l'API la joint par le réseau interne de Dokploy.
Note l'**Internal Connection URL** affichée sur la page de la base (de la forme
`postgresql://feuillete:<mot de passe>@<nom-interne>:5432/feuillete`) : c'est le `DATABASE_URL` de l'API.

Les extensions `pg_trgm` et `unaccent` (recherche) sont dans l'image officielle et sont créées par la première migration.

**Sauvegardes** : onglet **Backups** de la base. Ajoute d'abord une destination S3 (Settings → S3 Destinations :
Cloudflare R2, Backblaze B2, Scaleway… tous ont une offre gratuite ou presque), puis une sauvegarde quotidienne.

## 2. L'API

Dans le même projet : **Create Service → Application**, nom `feuillete-api`.

### Source et build

| Onglet / champ | Valeur |
|---|---|
| Provider | GitHub, dépôt `teovlt/Feuillete`, branche `main` |
| Build Type | **Dockerfile** |
| Docker File | `apps/api/Dockerfile` |
| Docker Context Path | `.` (la racine du dépôt : l'image a besoin du paquet partagé) |
| Autodeploy | activé : chaque push sur la branche redéploie |

### Variables d'environnement (onglet Environment)

```env
NODE_ENV=production
DATABASE_URL=postgresql://feuillete:<mot de passe>@<nom-interne>:5432/feuillete
BETTER_AUTH_URL=https://api.exemple.fr
BETTER_AUTH_SECRET=<openssl rand -base64 32>
LOG_LEVEL=info

# Emails (mot de passe oublié). Le domaine de MAIL_FROM doit être vérifié dans Resend.
RESEND_API_KEY=
MAIL_FROM=Feuilleté <bonjour@exemple.fr>

# Notifications push (service Expo). Le jeton se crée sur expo.dev → Access tokens ; facultatif.
PUSH_ENABLED=true
EXPO_ACCESS_TOKEN=

# Connexion Google : facultative, laisse vide pour l'instant.
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Empreinte SHA-256 du certificat Android (liens /r/:id qui ouvrent l'app), voir § 3.4.
ANDROID_CERT_FINGERPRINTS=

# Pages légales publiques (/confidentialite, /conditions, /compte/supprimer), exigées par Google Play.
LEGAL_PUBLISHER=Ton nom complet
CONTACT_EMAIL=une-adresse-de-contact@exemple.fr
LEGAL_HOST=Nom de l'hébergeur du VPS, ville, pays
```

- `BETTER_AUTH_URL` est l'adresse publique en **https** : elle sert aussi aux liens des photos et des pages de partage.
- `BETTER_AUTH_SECRET` : génère-le une fois (`openssl rand -base64 32`) et ne le change plus, sinon tout le monde est déconnecté.
- Déjà réglés dans l'image : `PORT=4000`, `HOST=0.0.0.0`, `UPLOAD_DIR=/data/uploads`.
- `SEED_ON_START=false` désactive le chargement du référentiel au démarrage (il est idempotent, on peut le laisser).
- Les comptes de démo ne sont jamais créés en production : le script refuse de tourner avec `NODE_ENV=production`.

### Photos (onglet Advanced → Volumes / Mounts)

Ajoute un **Volume Mount** : nom `feuillete-uploads`, chemin dans le conteneur `/data/uploads`.
Sans lui, les photos envoyées disparaissent à chaque redéploiement.

### Domaine (onglet Domains)

| Champ | Valeur |
|---|---|
| Host | `api.exemple.fr` |
| Path | `/` |
| Container Port | `4000` |
| HTTPS | activé, certificat **Let's Encrypt** |

### Premier déploiement

**Deploy**, puis suis l'onglet **Logs**. Au démarrage, tu dois voir dans l'ordre :

```
Migrations appliquées.
Référentiel : 202 ingrédients. Recettes @feuillete : 53 ajoutées (53 au total).
Server listening at http://0.0.0.0:4000
```

Vérifie depuis ton ordinateur :

```bash
curl https://api.exemple.fr/health        # {"status":"ok","db":"up","version":"0.1.0"}
```

Pour donner le rôle admin (modération) à ton compte, une fois créé depuis l'app : onglet **Terminal** du conteneur
`feuillete-api` dans Dokploy (ou `docker exec -it <conteneur> sh` sur le VPS), puis :

```bash
node dist/admin-grant.js ton@email.fr            # --revoke pour le retirer
```

## 3. L'app Android (APK de test)

Tout se fait depuis `apps/mobile`, avec la CLI EAS (`npx eas-cli@latest …`, ou `npm i -g eas-cli` puis `eas …`).

### 3.1 Lier le projet à EAS (une seule fois)

```bash
cd apps/mobile
npx eas-cli@latest login
npx eas-cli@latest init                   # crée le projet sur expo.dev et ajoute extra.eas.projectId dans app.json
```

Commite la modification d'`app.json` (l'identifiant du projet sert aussi aux notifications push).

### 3.2 Dire à l'app où est l'API

L'URL est lue au moment du build. On la range dans les variables d'environnement EAS, une fois par environnement :

```bash
npx eas-cli@latest env:set --name EXPO_PUBLIC_API_URL --value https://api.exemple.fr --environment preview --visibility plaintext
npx eas-cli@latest env:set --name EXPO_PUBLIC_API_URL --value https://api.exemple.fr --environment production --visibility plaintext
```

Sans cette variable, un build de release chercherait l'API sur `localhost` et rien ne marcherait.
L'adresse doit être en **https** : Android refuse le http en clair dans les builds de release.

### 3.3 Construire et installer

```bash
npx eas-cli@latest build -p android --profile preview
```

Le build tourne sur les serveurs d'Expo (une quinzaine de minutes, offre gratuite limitée en nombre de builds par mois).
À la première fois, EAS propose de **générer la clé de signature Android** : accepte, il la garde pour toi.
À la fin, il donne un lien et un QR code : ouvre-le sur le téléphone, télécharge l'APK et autorise l'installation
depuis le navigateur quand Android le demande. Tes testeurs font pareil avec le même lien.

Les trois profils d'`eas.json` :

| Profil | Pour quoi |
|---|---|
| `development` | build de dev (avec `expo-dev-client`) : l'app se branche sur Metro de ton ordinateur, pour développer sur le téléphone |
| `preview` | APK autonome qui parle à l'API en ligne : c'est celui à partager |
| `production` | AAB pour le Play Store (phase 8), numéro de version incrémenté tout seul |

### 3.4 Liens de partage qui ouvrent l'app

L'API sert déjà `https://api.exemple.fr/.well-known/assetlinks.json`. Pour qu'Android l'accepte :

```bash
npx eas-cli@latest credentials -p android    # profil preview → Keystore : note le SHA-256 Fingerprint
```

Mets cette empreinte dans `ANDROID_CERT_FINGERPRINTS` de l'API (Dokploy) et redéploie.
Côté app, les liens `https://feuillete.teovillet.fr/r/…` et `/u/…` sont déclarés dans `apps/mobile/app.json`
(`android.intentFilters`, `autoVerify`) et redirigés vers la fiche ou le profil par `src/app/+native-intent.tsx`.
Si le domaine change, modifier `host` dans `app.json` et refaire un build. Après l'envoi sur Google Play, ajoute aussi
l'empreinte SHA-256 de la clé de signature Play (Intégrité de l'application), séparée par une virgule.

### 3.5 Notifications push sur Android

Les pushs Android passent par Firebase Cloud Messaging. Sans cette étape, l'app marche mais ne reçoit pas de push.

1. Crée un projet sur <https://console.firebase.google.com>, ajoute une app Android avec le package `com.feuillete.myapp`,
   télécharge `google-services.json`.
2. Place-le dans `apps/mobile/google-services.json` et ajoute dans `app.json`, sous `expo.android` :
   `"googleServicesFile": "./google-services.json"`.
3. Firebase → Paramètres du projet → Comptes de service → **Générer une nouvelle clé privée** (fichier JSON),
   puis `npx eas-cli@latest credentials -p android` → **Google Service Account → FCM V1** → envoie ce fichier.
4. Reconstruis l'APK.

## 4. Mettre à jour

- **API** : un push sur `main` redéploie tout seul (Autodeploy). Les migrations s'appliquent au démarrage.
- **App** : relance `eas build -p android --profile preview` et repartage le lien.
  Un build `development` déjà installé doit aussi être refait quand un module natif est ajouté
  (`expo-image` et `expo-localization` l'ont été en phase 7) ; sinon l'app s'ouvre sur une erreur de module manquant.

## 5. Si ça coince

| Symptôme | Piste |
|---|---|
| Le déploiement échoue au build | Onglet Deployments → logs : vérifie Docker File `apps/api/Dockerfile` et Context Path `.` |
| `Configuration invalide` dans les logs | Une variable manque ou est mal formée (URL sans `https://`, secret de moins de 32 caractères) |
| `/health` répond `db: down` | `DATABASE_URL` : prends l'URL **interne** de la base, et vérifie que la base est démarrée |
| Le certificat HTTPS ne vient pas | Le DNS ne pointe pas encore vers le VPS, ou les ports 80 et 443 sont fermés |
| L'app affiche « pas de réseau » partout | `EXPO_PUBLIC_API_URL` absent du build, ou en http : corrige et reconstruis |
| Connexion refusée depuis l'app | `BETTER_AUTH_URL` doit être exactement l'adresse publique en https |
| Les photos disparaissent | Le volume `/data/uploads` n'est pas monté |
