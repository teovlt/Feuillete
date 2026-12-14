# Publier Feuilleté sur Google Play (phase 8)

Tout ce qu'il faut remplir dans la [Play Console](https://play.google.com/console), dans l'ordre, avec les textes
prêts à coller. Compte **personnel** : un test fermé avec au moins 12 testeurs pendant 14 jours d'affilée est
obligatoire avant de pouvoir demander l'accès à la production (§ 7).

À avoir sous la main avant de commencer :

- L'API en ligne sur Dokploy ([DEPLOIEMENT.md](DEPLOIEMENT.md)), avec `LEGAL_PUBLISHER`, `CONTACT_EMAIL` et
  `LEGAL_HOST` remplis : ce sont eux qui remplissent les pages légales (§ 1). Dans ce guide, `https://API` désigne
  l'adresse publique de l'API (par exemple `https://api.mondomaine.fr`).
- Les visuels de [docs/store/](store/) : `icon.png` (512 × 512) et `feature-graphic.png` (1024 × 500).
  Leurs sources HTML sont dans `docs/store/src/` (rendu : § 8).
- Un AAB de production (§ 6).

## 1. Pages publiques à vérifier

| Page | Adresse | Sert à |
|---|---|---|
| Confidentialité | `https://API/confidentialite` | Règles relatives aux applications → Règles de confidentialité ; fiche |
| Conditions d'utilisation | `https://API/conditions` | Lien depuis la confidentialité et l'app |
| Suppression du compte | `https://API/compte/supprimer` | Sécurité des données → Suppression des données |

Ouvre-les : aucune ne doit afficher « [à compléter] ». Le même texte est lu dans l'app (Réglages, inscription),
servi par `GET /v1/legal/:doc`. Pour le modifier : `packages/shared/src/legal.ts` (et `LEGAL_UPDATED_AT`).

**L'email de contact** (`CONTACT_EMAIL`) est l'adresse publique à laquelle les utilisateurs et Google écrivent :
questions, demandes RGPD, suppression de compte sans l'app. Une adresse dédiée que tu lis vraiment
(par exemple une adresse Gmail créée pour l'app) ; c'est aussi celle à mettre en « Adresse e-mail » de la fiche (§ 3).

## 2. Créer l'application

Play Console → **Créer une application** :

| Champ | Valeur |
|---|---|
| Nom de l'application | `Feuilleté · carnet de recettes` (30 caractères, le maximum) |
| Langue par défaut | Français (France) – fr-FR |
| Application ou jeu | Application |
| Sans frais ou payante | Sans frais (définitif : une app gratuite ne peut plus devenir payante) |

L'identifiant `com.feuillete.myapp` est fixé au premier envoi d'un AAB et ne pourra plus changer.

## 3. Fiche principale du Play Store

Croissance → Présence sur le Play Store → **Fiche principale**.

**Brève description** (80 caractères max, ici 78) :

```text
Tes recettes et celles de tes proches. Cuisine-les, tamponne-les, partage-les.
```

**Description complète** (4 000 caractères max) :

```text
Feuilleté, c'est le carnet de recettes qu'on se passe : celles de mamie, des potes… et les tiennes, enfin au même endroit.

ON MANGE QUOI CE SOIR ?
• « Dans mon frigo » : dis ce que tu as, Feuilleté te dit quoi cuisiner.
• Des idées selon tes goûts, ta saison et ton temps : rapide, pas cher, végé…
• Tes régimes et allergies filtrent les recettes pour toi, sans que personne d'autre ne les voie.

CUISINE SANS STRESS
• Le mode cuisine, une étape par écran, en grand, avec l'écran qui reste allumé.
• Les minuteurs détectés dans le texte (« 10 min ») et lancés d'un geste.
• Les portions recalculées en direct.
• Tes recettes enregistrées et ta liste de courses restent lisibles sans réseau.

« JE L'AI FAIT ! »
• Tamponne une recette quand tu l'as faite : une note, un avis, une astuce pour la prochaine fois.
• Retrouve tout ce que tu as cuisiné, et ce que tes proches ont cuisiné.

TES RECETTES, EN TROIS ÉTAPES
• Infos, ingrédients, étapes : écris « 200 g de farine », Feuilleté comprend tout seul.
• Ajoute tes photos, garde un brouillon, publie quand c'est prêt.
• Tu choisis qui voit chaque recette : tout le monde, tes abonnés, ou toi seul.

LES COURSES DE LA SEMAINE
• Ajoute les ingrédients d'une recette en un geste, aux bonnes portions.
• La liste fusionne les quantités et se range par rayon.
• Tes ingrédients de base (sel, poivre, huile…) ne s'ajoutent pas tout seuls.

ENTRE PROCHES
• Suis ta famille et tes amis, vois ce qu'ils cuisinent.
• Range les recettes dans des carnets : « Noël », « Soirs de semaine »…
• Partage une recette par un lien, même à qui n'a pas l'app.
• Compte privé si tu préfères, blocage et signalement en un geste.

Gratuit, sans publicité, sans revente de données. Tu peux supprimer ton compte et tout ce que tu as publié à tout moment.
```

| Champ | Valeur |
|---|---|
| Icône de l'application | `docs/store/icon.png` |
| Image de présentation | `docs/store/feature-graphic.png` |
| Captures d'écran (téléphone) | 4 à 8, à faire sur le téléphone (§ 8) |
| Vidéo | rien |

Croissance → Présence sur le Play Store → **Paramètres du Play Store** :

| Champ | Valeur |
|---|---|
| Catégorie | Application → **Cuisine et boissons** |
| Tags | Recettes, Cuisine, Liste de courses (jusqu'à 5, choisis dans la liste proposée) |
| Adresse e-mail | la valeur de `CONTACT_EMAIL` |
| Site Web | rien (ou `https://API/compte/supprimer` si un site est exigé) |
| Téléphone | rien |

## 4. Contenu de l'application

Règles et programmes → **Contenu de l'application**. Une déclaration par carte :

### Règles de confidentialité

`https://API/confidentialite`

### Accès à l'application

« Tout ou partie des fonctionnalités sont soumises à restrictions » → ajoute des instructions :

- Nom : `Compte de test`
- Identifiant / mot de passe : ceux d'un compte que **tu crées sur l'API de production** pour l'examen, déjà
  passé par l'onboarding, qui suit 2 ou 3 comptes et a quelques recettes (ne le note nulle part ailleurs).
- Autres informations : `Se connecter avec « J'ai déjà un compte ». Aucune autre étape (pas de code par SMS ni par email).`

### Annonces

Non, l'application ne contient pas d'annonces.

### Classification du contenu (questionnaire IARC)

| Question | Réponse |
|---|---|
| Catégorie | Toutes les autres catégories d'applications (ni jeu, ni réseau social principal) ; si on te le propose, « Communication ou réseaux sociaux » convient aussi car les utilisateurs échangent |
| Violence, peur, sexualité, langage grossier, substances, jeux d'argent | Non à tout |
| Les utilisateurs peuvent-ils interagir ou échanger du contenu ? | **Oui** (commentaires, recettes publiées, photos) |
| L'app partage-t-elle la position de l'utilisateur avec d'autres ? | Non |
| Achats numériques | Non |
| L'app est-elle un navigateur ou un moteur de recherche web ? | Non |

Résultat attendu : PEGI 3 ou 12 avec la mention « Interactions entre utilisateurs ».

### Audience cible et contenu

| Question | Réponse |
|---|---|
| Tranches d'âge | **16–17 ans** et **18 ans et plus** (les conditions fixent 15 ans minimum ; ne coche pas les tranches enfants) |
| L'app pourrait-elle attirer les enfants ? | Non |

### Application d'actualités, Applications gouvernementales, Fonctionnalités financières, Applications de santé

Non / aucune à chaque fois (Feuilleté n'est pas une app de santé : les allergies ne servent qu'à filtrer des recettes).

### ID publicitaire

Non, l'app n'utilise pas l'identifiant publicitaire.

### Sécurité des données

**Collecte et partage**

| Question | Réponse |
|---|---|
| L'app collecte-t-elle ou partage-t-elle des types de données requis ? | Oui |
| Toutes les données sont-elles chiffrées en transit ? | Oui (HTTPS) |
| Quels moyens de suppression proposez-vous ? | Les utilisateurs peuvent demander la suppression de leurs données (dans l'app et via `https://API/compte/supprimer`) |
| Partage avec des tiers ? | **Non** pour toutes les données : l'hébergeur, Resend, Expo et Firebase traitent pour notre compte (prestataires), ce que Google ne compte pas comme un partage |

**Types de données collectées** (pour chacun : collectée, non partagée, traitement non éphémère) :

| Type (catégorie Play) | Obligatoire ? | Finalités à cocher |
|---|---|---|
| Informations personnelles → **Nom** | Obligatoire | Fonctionnalité de l'app, Gestion du compte |
| Informations personnelles → **Adresse e-mail** | Obligatoire | Fonctionnalité de l'app, Gestion du compte, Communications du développeur (mot de passe oublié) |
| Informations personnelles → **ID utilisateur** (@pseudo, identifiant du compte) | Obligatoire | Fonctionnalité de l'app, Gestion du compte |
| Informations personnelles → **Autres infos** (bio, ville, régimes, allergies, préférences) | Facultative | Fonctionnalité de l'app, Personnalisation |
| Photos et vidéos → **Photos** | Facultative | Fonctionnalité de l'app |
| Activité dans les applications → **Autre contenu généré par l'utilisateur** (recettes, commentaires, tampons, carnets, courses) | Facultative | Fonctionnalité de l'app |
| Activité dans les applications → **Interactions avec l'application** (abonnements, recettes enregistrées) | Obligatoire | Fonctionnalité de l'app, Personnalisation |
| Appareil ou autres ID → **Appareil ou autres ID** (jeton de notification) | Facultative | Fonctionnalité de l'app |

Non collectés : position, contacts, historique web, messages privés, infos financières, santé et forme
(au sens Play : données de capteurs ou dossiers médicaux), audio, fichiers, agenda, rapports de plantage,
diagnostics, identifiant publicitaire.

## 5. Permissions Android

Le manifeste final ne demande que : Internet et état du réseau, vibration, appareil photo (prendre la photo d'une
recette), notifications, démarrage (reprogrammer les notifications des minuteurs). Les accès larges aux photos (`READ_MEDIA_IMAGES`…),
le micro et la superposition d'écran sont retirés dans `apps/mobile/app.json` (`android.blockedPermissions`) :
la galerie passe par le sélecteur de photos du système. Aucune déclaration de permission sensible n'est donc à faire.
Si la Console en réclame une, c'est qu'une bibliothèque ajoutée en a remis une : vérifier avec
`npx expo prebuild --platform android --no-install` (puis supprimer le dossier `android/`).

## 6. Build de production (AAB) et signature

```bash
cd apps/mobile
npx eas-cli@latest env:set --name EXPO_PUBLIC_API_URL --value https://API --environment production --visibility plaintext
npx eas-cli@latest build -p android --profile production
```

- Le profil `production` produit un **AAB** et incrémente seul le `versionCode`. La version affichée est `1.0.0` (`app.json`).
- Le premier AAB s'envoie **à la main** dans la Console (Tests → Test fermé → Créer une release → Importer).
  Accepte la **signature d'applications Play** : Google garde la clé de distribution, EAS garde la clé d'importation.
- Ensuite, Configuration → **Intégrité de l'application** → Signature d'application : copie les empreintes
  **SHA-256** (et SHA-1) de la clé de signature Play, puis :
  - mets-les dans `ANDROID_CERT_FINGERPRINTS` de l'API (liens `/r/…` qui ouvrent l'app), séparées par des virgules,
    avec aussi celle de la clé EAS (`npx eas-cli@latest credentials`) ;
  - connexion Google : rien à faire côté Android, elle passe par le navigateur et le client OAuth « Web » de l'API
    (`GOOGLE_CLIENT_ID`, redirection `https://API/api/auth/callback/google`) ;
  - notifications : dans Firebase, l'app Android doit être déclarée avec le paquet `com.feuillete.myapp`
    ([DEPLOIEMENT.md](DEPLOIEMENT.md) § 3).
- Plus tard, `npx eas-cli@latest submit -p android` peut envoyer les builds tout seul (clé de compte de service
  Google Play à créer) ; pas nécessaire pour commencer.

## 7. Test fermé (obligatoire pour un compte personnel)

1. Tests → **Test fermé** → piste « Alpha » → Testeurs : crée une liste d'emails (comptes Google des testeurs)
   ou utilise un groupe Google. Il en faut **au moins 12**, inscrits et qui gardent l'app installée
   **14 jours d'affilée** (compte large : vise 15 à 20).
2. Pays : France (et ceux de tes testeurs).
3. Crée la release avec l'AAB, note de version : `Première version de test de Feuilleté.` Envoie en examen.
4. Une fois validée, partage le **lien d'inscription** aux testeurs : ils l'ouvrent avec le compte Google inscrit,
   acceptent, puis installent depuis le Play Store. Les comptes créés pendant le test vont sur l'API de production.
5. Pendant les 14 jours : publie des mises à jour (corrections), recueille les retours (Google demande ce qui a
   été appris du test lors de la demande d'accès).
6. Au bout de 14 jours : Tableau de bord → **Demander l'accès à la production**, réponds au questionnaire
   (comment les testeurs ont été recrutés, retours obtenus, changements faits, pourquoi l'app est prête).
7. Après accord : Production → Créer une release (le même AAB ou un plus récent), pays, déploiement progressif
   conseillé (20 %, puis 100 %).

## 8. Captures d'écran

Il en faut 2 au minimum, 4 à 8 conseillées : PNG ou JPEG, format portrait 9:16, 1080 × 1920 px ou plus. À prendre sur le
téléphone, avec le build de test et le compte de démo de l'examen, thème clair, réseau bon, heure propre :

1. Accueil « On mange quoi ce soir ? »
2. Dans mon frigo, avec des résultats
3. Fiche recette (photo, portions, ingrédients)
4. Mode cuisine avec un minuteur lancé
5. Tampon « Je l'ai fait ! »
6. Création d'une recette (ingrédients compris tout seuls)
7. Liste de courses rangée par rayon
8. Profil et carnets

Les visuels `icon.png` et `feature-graphic.png` se régénèrent depuis `docs/store/src/` :

```bash
cd docs/store
google-chrome --headless=new --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=1 \
  --window-size=1024,500 --screenshot=$PWD/feature-graphic.png file://$PWD/src/feature-graphic.html
google-chrome --headless=new --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=1 \
  --window-size=512,512 --screenshot=$PWD/icon.png file://$PWD/src/icon.html
convert icon.png -alpha set PNG32:icon.png
```

## 9. Avant d'envoyer en examen

- [ ] Les trois pages du § 1 s'ouvrent sans « [à compléter] ».
- [ ] Le compte de test de l'examen fonctionne sur l'API de production.
- [ ] Toutes les cartes de « Contenu de l'application » sont vertes.
- [ ] Fiche complète : textes, icône, image de présentation, captures.
- [ ] Mot de passe oublié testé (Resend configuré avec un domaine vérifié, sinon les emails ne partent pas).
- [ ] Notifications testées sur l'APK (FCM configuré).
