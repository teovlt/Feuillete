# Feuilleté · Spec produit (phase 2)

> Brouillon à valider. Il s'appuie sur l'audit et le plan ([REFONTE.md](REFONTE.md)) et sur la DA validée ([DA.md](DA.md)).
> Plan des écrans en basse fidélité : planche DA, page « DA retenue », tableau « Plan des écrans MVP ».

---

## 1. Vision

**Feuilleté est le carnet de recettes qu'on se passe entre proches.** On y retrouve les recettes de sa famille, de ses amis et les siennes. On les cuisine facilement, avec les portions ajustées, la liste de courses et un mode cuisine. Et on **tamponne** ce qu'on a vraiment fait.

**En quoi on fait mieux que Marmiton**
1. **La preuve plutôt que la popularité** : une note ne compte que si on a tamponné « Je l'ai fait ». Pas d'avis de gens qui n'ont jamais cuisiné la recette.
2. **Le social de proches**, pas d'influenceurs : on suit des gens qu'on connaît, et le fil montre ce qu'ils ont cuisiné.
3. **Cuisiner pour de vrai** : le frigo, les portions, les courses fusionnées par rayon, le mode cuisine avec ses minuteurs, et le hors-ligne.
4. **Une identité forte** : le carnet, le tampon, les notes dans la marge.
5. **Respectueux** : pas de pub intrusive, des notifications sobres et réglables, des données minimales.

## 2. Pour qui

| Profil | Besoin principal | Ce qui le fait rester |
|---|---|---|
| **Léa, 28 ans**, cuisine en semaine, reçoit ses potes le week-end | « Qu'est-ce que je fais ce soir avec ce que j'ai ? » | le frigo, le mode cuisine, voir ce que ses amis cuisinent |
| **Hugo, 22 ans**, étudiant, budget serré | des recettes rapides et pas chères, une liste de courses claire | les filtres budget et temps, les courses fusionnées |
| **Martine, 58 ans**, a les recettes de famille sur des fiches papier | transmettre ses recettes à ses enfants | la création simple, le carnet partagé, le sceau « Recette de famille » (v1.1) |

## 3. Principes produit

1. **Le tampon est la monnaie de l'app** : il sert de preuve, de compteur et de lien social.
2. **Une main sale suffit** : en mode cuisine, de gros boutons, le balayage et la voix plus tard.
3. **Ça marche dans la cuisine sans réseau** : les recettes enregistrées et la liste de courses sont lisibles hors ligne.
4. **Rien n'est demandé sans explication** : permissions, notifications, données.
5. **Un bouton principal par écran.**
6. **Les états vides donnent envie d'agir**, jamais une page blanche.

## 4. Périmètre

### MVP : la première version publiée sur le Play Store

**Compte et profil**
- Inscription et connexion par email + mot de passe, ou avec Google (natif). Mot de passe oublié.
- Acceptation des CGU et de la politique de confidentialité à l'inscription.
- Onboarding en 3 écrans : régimes et allergies, envies (rapide, pas cher, végé…), suivre des amis (recherche, contacts plus tard).
- Profil : nom affiché, @pseudo, photo, bio courte (Caveat), ville facultative.
- Compte public par défaut ; option **compte privé**, où les abonnements doivent être acceptés.
- **Suppression du compte** dans l'app et via une page web (obligatoire pour le Play Store).

**Recettes**
- Fiche recette :
  - titre, photo(s) (3 maximum), temps de préparation, de cuisson et total, portions, difficulté (Facile / Moyen / Chef), budget (€ à €€€), régimes, type de plat, saison(s) ;
  - **ingrédients structurés** : quantité, unité, ingrédient, précision, groupe (« pour la pâte ») ;
  - **étapes**, avec pour chacune un texte, un minuteur facultatif et une photo facultative ;
  - astuce de l'auteur (affichée en note Caveat).
- **Ajustement des portions** : les quantités sont recalculées en direct.
- **Visibilité** : publique, abonnés, ou privée (seulement dans mon carnet).
- **Créer et modifier** une recette en 3 étapes (infos → ingrédients → étapes), avec un brouillon automatique.
- **Supprimer** une recette (confirmation demandée ; les tampons et commentaires associés sont supprimés).

**Cuisiner**
- **Mode cuisine** :
  - une étape par écran, gros texte, écran toujours allumé ;
  - ingrédients de l'étape rappelés ;
  - **minuteurs par étape**, avec une notification persistante qui reste même app fermée (Pause, « +1 min »).
- **Je l'ai fait** : on tamponne, avec une photo facultative, une note de 1 à 5, un commentaire et une astuce, plus le choix de prévenir l'auteur. On peut le refaire : le compteur « fait 3 fois » augmente.
- **Liste de courses** :
  - ajout des ingrédients d'une ou plusieurs recettes, en tenant compte des portions ;
  - **fusion des quantités** ;
  - **tri par rayon** ;
  - articles ajoutés à la main, cases à cocher, vidage des articles cochés ;
  - **partage en texte** (SMS, messagerie).

**Découvrir**
- **Accueil** :
  - onglet « **Pour toi** » : suggestions du soir selon le moment, les régimes et les envies ; recettes de saison ; ce que mes amis ont cuisiné ;
  - onglet « **Amis** » : le fil des tampons et des publications des comptes suivis.
- **Recherche** :
  - plein texte (titres, ingrédients, auteurs) ;
  - **filtres** : temps max, budget, difficulté, régime, allergènes à exclure, type de plat, saison ;
  - recherche de personnes.
- **Dans mon frigo** :
  - je saisis ce que j'ai ;
  - j'obtiens les recettes faisables, triées par nombre d'ingrédients manquants ;
  - les ingrédients de base (sel, poivre, huile, eau) sont ignorés ; cette liste est réglable.
- **Recettes de saison** : chaque ingrédient du référentiel porte ses mois de saison. Une recette est « de saison » si ses légumes et fruits principaux le sont.

**Mon carnet**
- **Enregistrer** une recette (le marque-page).
- **Carnets** : des collections nommées, comme « Soirs de semaine » ou « Noël ».
- Onglets du profil : Mon carnet (mes recettes), Tamponnées (ce que j'ai fait), Favoris et carnets.
- **Hors ligne** : les recettes enregistrées et la liste de courses restent consultables sans réseau.

**Social**
- **S'abonner et se désabonner** (et accepter les demandes si le compte est privé).
- **Commentaires** sur une recette, avec un niveau de réponse.
- **Partage par lien** : la page web de la recette s'ouvre dans l'app si elle est installée, et un aperçu riche s'affiche dans les messageries.
- **Notifications push** : un ami a tamponné ma recette, nouvel abonné ou demande d'abonnement, commentaire ou réponse, minuteur. Elles sont réglables par type.

**Confiance et sécurité** (obligatoire pour le contenu publié par les utilisateurs)
- **Signaler** une recette, un commentaire, une photo ou un profil.
- **Bloquer** un utilisateur : on ne voit plus son contenu et il ne peut plus interagir avec moi.
- **Back-office web** minimal : traitement des signalements, masquage de contenu, suspension de compte.

**Expérience**
- **Carnet de nuit** (mode sombre), qui suit le réglage du téléphone ; il ne coûte presque rien grâce aux jetons.
- **Coup de tampon**, tirer pour rafraîchir et chargement aux couleurs du tampon.
- Français uniquement, avec des traductions prêtes à être ajoutées.

### v1.1 : juste après le lancement
- **Remix** : je pars d'une recette pour publier ma variante, avec l'arbre des variantes. C'est la signature de l'app.
- **Import** depuis un lien (balisage `Recipe` des sites) et depuis une photo de fiche papier (lecture du texte).
- **Planning de la semaine**, qui génère la liste de courses.
- **Liste de courses partagée en direct** (foyer) et **carnets partagés** à plusieurs.
- **Badges de collection** et page « Mes tampons ».
- **Défis du mois** (badge Hiver, etc.).
- **Widgets** Android : ce soir, courses, minuteur.
- **Sceau « Recette de famille »**.
- Mentions `@` dans les commentaires.
- Valeurs nutritionnelles estimées et étiquettes allergènes automatiques.

### Plus tard
- **Assistant** : « qu'est-ce que je fais avec ça ? », substitutions d'ingrédients, adaptation à un régime.
- iOS, anglais, commande vocale en mode cuisine (« suivant »), import des contacts pour trouver ses amis.
- Monétisation éventuelle (premium planning ou assistant), sans publicité intrusive.

### Hors périmètre
- Version web grand public. Le web se limite à la page de partage d'une recette, à la suppression de compte et aux pages légales.
- Messagerie privée, stories, vidéo.
- Statut « en ligne », système d'amis séparé des abonnements, posts libres sans recette.

## 5. Architecture de l'information

**Barre d'onglets (5)** : Accueil · Rechercher · **+ Créer** · Courses · Profil

| Onglet | Écrans | Intercalaire |
|---|---|---|
| Accueil | Pour toi, Amis (fil), notifications | Découvrir (tomate) |
| Rechercher | recherche, filtres, Dans mon frigo, résultats, profils | Découvrir (tomate) |
| + Créer | création ou modification de recette (3 étapes), brouillons | Carnet (encre) |
| Courses | liste, ajout d'article | Courses (mie foncée) |
| Profil | mon carnet, tamponnées, favoris et carnets, réglages | Carnet (encre) |
| *(depuis partout)* | fiche recette, mode cuisine, Je l'ai fait, commentaires | Recettes (basilic) |

Liens profonds : `feuillete.app/r/{id}` (domaine à confirmer) (recette), `/u/{pseudo}` (profil), `/c/{id}` (carnet partagé, v1.1).

## 6. Inventaire des écrans (MVP)

✅ = déjà maquetté en haute fidélité dans la planche DA.

| # | Écran | Section | Maquette |
|---|---|---|---|
| **Accès** ||||
| 1 | Lancement (icône centrée sur le carnet) | – | ✅ (Surfaces mobiles) |
| 2 | Bienvenue (logo empilé, Créer mon carnet / J'ai déjà un compte) | – | ✅ |
| 3 | Inscription (email, mot de passe, Google, CGU) | – | |
| 4 | Connexion | – | |
| 5 | Mot de passe oublié, puis lien reçu | – | |
| 6–8 | Onboarding : régimes et allergies → envies → suivre des amis | – | |
| 9 | Permission notifications (expliquée) | – | ✅ |
| **Découvrir** ||||
| 10 | Accueil « Pour toi » | Découvrir | ✅ |
| 11 | Accueil « Amis » (fil) | Découvrir | ✅ |
| 12 | Notifications (liste) | Découvrir | |
| 13 | Recherche (vide : récentes, tendances, saison) | Découvrir | |
| 14 | Résultats + feuille de filtres | Découvrir | |
| 15 | Dans mon frigo | Découvrir | ✅ |
| 16 | Profil d'un autre utilisateur | Découvrir | |
| 17 | Abonnés / abonnements | Découvrir | |
| **Recettes** ||||
| 18 | Fiche recette | Recettes | ✅ |
| 19 | Commentaires | Recettes | |
| 20 | Mode cuisine | Recettes | ✅ (jour et nuit) |
| 21 | Fin du mode cuisine → proposition « Je l'ai fait » | Recettes | |
| 22 | Je l'ai fait (tampon, photo, note, avis) | Recettes | ✅ |
| 23 | Feuille de partage / signalement | Recettes | ✅ |
| 24 | Ajouter aux courses (portions, ingrédients à cocher) | Recettes | |
| **Créer** ||||
| 25 | Créer : infos (photo, titre, temps, portions, difficulté, budget, visibilité) | Carnet | ✅ |
| 26 | Créer : ingrédients (saisie rapide avec suggestions du référentiel) | Carnet | |
| 27 | Créer : étapes (texte, minuteur, photo, réordonner) | Carnet | |
| 28 | Aperçu avant publication + coup de tampon | Carnet | |
| **Courses** ||||
| 29 | Liste de courses | Courses | ✅ |
| 30 | Ajouter un article | Courses | |
| **Carnet et compte** ||||
| 31 | Mon profil (mon carnet, tamponnées, favoris) | Carnet | ✅ |
| 32 | Un carnet (collection) | Carnet | |
| 33 | Modifier le profil | Carnet | |
| 34 | Réglages (notifications par type, nuit, compte privé, ingrédients de base, langue) | Carnet | partiel |
| 35 | Utilisateurs bloqués | Carnet | |
| 36 | Supprimer mon compte (confirmation en 2 temps) | Carnet | ✅ (dialogue) |
| **Transverses** ||||
| 37 | États vides, erreurs, hors ligne | tous | ✅ |
| 38 | Confirmation de suppression, toasts | tous | ✅ |

## 7. Parcours clés

### P1 · Premier lancement
1. Lancement → Bienvenue → « Créer mon carnet ».
2. Inscription (Google en un geste, ou email), puis acceptation des CGU.
3. Onboarding : régimes → envies → amis à suivre (on peut passer).
4. Accueil « Pour toi », déjà personnalisé.
5. Au premier minuteur ou au premier tampon reçu : écran d'explication, puis demande de permission notifications.
**Réussi si** l'utilisateur voit une recette qui lui plaît en moins de 60 secondes.

### P2 · « On mange quoi ce soir ? »
1. Accueil → « Dans mon frigo » : je saisis poireaux, lardons, crème.
2. Résultats triés : « Tu as tout » d'abord, puis « Il manque 1 ».
3. J'ouvre une fiche → j'ajuste à 2 personnes → j'ajoute les ingrédients manquants aux courses.

### P3 · Cuisiner une recette
1. Fiche → « Lancer le mode cuisine ».
2. Étape par étape. Un minuteur se lance d'un geste, et la notification persistante permet de quitter l'app.
3. Dernière étape → « Bravo ! Tu l'as faite ? » → Je l'ai fait : tampon, photo, note.
4. Coup de tampon, et l'auteur est prévenu s'il l'a souhaité.
5. À la 5ᵉ fois, la tache de café apparaît sur la fiche.

### P4 · Publier une recette
1. « + » → infos → ingrédients (saisie « 200 g farine » analysée automatiquement) → étapes (le minuteur est détecté dans « 10 min »).
2. Aperçu → Publier : coup de tampon et toast « Recette publiée ».
3. Le brouillon est enregistré en continu : si on quitte, on reprend plus tard.

### P5 · Les courses de la semaine
1. Depuis 3 fiches → « Ajouter aux courses ».
2. Liste fusionnée par rayon : 6 poireaux au lieu de 3 + 3.
3. Au magasin, hors ligne : je coche, et la synchronisation se fait au retour du réseau.
4. Je partage la liste en texte avec mon coloc.

### P6 · Suivre ses proches
1. Recherche → profil de Léa → S'abonner (ou demande, si son compte est privé).
2. Onglet Amis : Léa a tamponné un gratin → j'enregistre la recette.
3. Je commente, et Léa reçoit une notification.

### P7 · Confiance
1. Sur un commentaire déplacé : ⋯ → Signaler (motif) → toast « Merci, on regarde ».
2. ⋯ sur le profil → Bloquer → confirmation. Son contenu disparaît.
3. Côté back-office : signalement → masquer → suspendre si besoin.

### P8 · Quitter
1. Réglages → Supprimer mon compte → explication de ce qui sera effacé → saisie du pseudo → suppression.
2. Toutes les données sont effacées sous 30 jours au plus. Les recettes publiées sont supprimées (pas d'anonymisation).

## 8. Règles métier

**Tampon et note**
- On ne peut **noter qu'en tamponnant** : la note fait partie du « Je l'ai fait ». Pas de note sans tampon.
- **L'auteur ne peut ni tamponner ni noter sa propre recette.** Cela corrige le bug actuel de l'auto-notation.
- On peut tamponner plusieurs fois. La note retenue est la dernière ; le compteur « fait n fois » est personnel.
- Le compteur public est le nombre de **personnes distinctes** qui ont tamponné.
- La tache de café s'affiche quand **moi** j'ai fait la recette 5 fois ou plus. Elle n'est visible que par moi.

**Visibilité**
- Publique : visible par tous, dans la recherche et le fil.
- Abonnés : visible uniquement par les abonnés acceptés.
- Privée : seulement moi.
- Compte privé : toutes ses recettes sont au mieux en visibilité « abonnés ».
- Un utilisateur bloqué ne voit rien de moi, et je ne vois rien de lui, dans les deux sens.
- La visibilité est vérifiée **côté serveur** sur la fiche, les commentaires et les liens partagés. Cela corrige une faille critique de l'audit.

**Ingrédients**
- **Référentiel** d'ingrédients : nom, pluriel, rayon, mois de saison, allergènes, et une densité facultative pour les conversions.
- Un ingrédient absent du référentiel est accepté en texte libre, rangé dans le rayon « Divers », puis proposé à la modération pour être ajouté.
- **Unités** : g, kg, ml, cl, l, c. à café, c. à soupe, pincée, pièce, gousse, tranche, botte, sachet, « à volonté ».
- **Portions** : multiplication des quantités.
  - Arrondi à ¼ pour les cuillères.
  - Arrondi à l'entier supérieur pour les pièces (œufs, gousses).
  - « À volonté » n'est jamais multiplié.

**Courses**
- Fusion quand l'ingrédient et la famille d'unité sont les mêmes (masse, volume, pièce). Conversion g↔kg et ml↔cl↔l. Si les unités ne sont pas compatibles, deux lignes restent.
- Chaque article garde la trace de la ou des recettes d'origine.
- Tri par rayon, dans un ordre fixe au MVP : Fruits & légumes, Boucherie, Poissonnerie, Crèmerie, Épicerie salée, Épicerie sucrée, Boulangerie, Surgelés, Boissons, Divers.

**Frigo**
- Les ingrédients de base (sel, poivre, huile, eau, sucre) sont ignorés par défaut ; la liste est réglable.
- Score = nombre d'ingrédients manquants, puis temps total en cas d'égalité.
- Affichage : « Tu as tout », « Il manque : X », « Il manque n ingrédients » (3 au maximum).

**Notifications**

| Type | Par défaut | Regroupement |
|---|---|---|
| Un ami a tamponné ma recette | activée | regroupées au-delà de 3 par heure |
| Nouvel abonné / demande | activée | – |
| Commentaire / réponse | activée | par recette |
| Minuteur | activée (nécessaire au mode cuisine) | – |
| Suggestion du soir | **désactivée** | 1 par jour au maximum |
| Liste de courses partagée (v1.1) | activée | – |

**Modération**
- Motifs de signalement : spam, contenu choquant, harcèlement, droits d'auteur, autre.
- Un contenu est masqué automatiquement s'il reçoit au moins 3 signalements de comptes distincts, en attendant une décision.
- Les signalements ne révèlent jamais l'identité de celui qui signale. Cela corrige une faille de l'audit.

## 9. Données collectées

Pour la politique de confidentialité et le formulaire « Sécurité des données » du Play Store :
- **Collectées** : email, nom affiché, pseudo, photo de profil, contenus publiés (recettes, photos, commentaires, tampons), préférences (régimes, envies), jeton de notification, rapports de plantage (Sentry, sans données personnelles).
- **Non collectées** : localisation précise, contacts (au MVP), publicité, revente.
- Photos : les métadonnées EXIF (dont la localisation) sont supprimées avant l'envoi.
- Export de mes données sur demande (v1.1).

## 10. Exigences transverses

- **Accessibilité** :
  - contraste AA ;
  - libellés pour le lecteur d'écran sur toutes les icônes ;
  - zones tactiles de 44 px ;
  - texte agrandi jusqu'à ×1,3 ;
  - réduction des animations respectée.
- **Performance** :
  - démarrage à froid en moins de 2 s sur un milieu de gamme ;
  - fil fluide à 60 images par seconde ;
  - images compressées avant l'envoi (1600 px maximum, WebP).
- **Hors ligne** : recettes enregistrées, liste de courses et brouillons sont stockés localement et synchronisés au retour du réseau.
- **Qualité** :
  - chaque faille de l'audit est couverte par un test ;
  - scénarios de bout en bout Maestro pour P1, P3, P4 et P5.

## 11. Mesures de succès (MVP)

| Mesure | Cible au lancement |
|---|---|
| Activation : 1er tampon dans les 7 jours suivant l'inscription | ≥ 30 % |
| Rétention à 30 jours | ≥ 20 % |
| Recettes publiées par utilisateur actif et par mois | ≥ 0,5 |
| Utilisation du mode cuisine parmi les fiches ouvertes | ≥ 15 % |
| Plantages | < 0,5 % des sessions |

## 12. Points tranchés

✅ Validés le 11/12/2026 : les 6 recommandations ci-dessous sont retenues telles quelles.

1. **Accueil en deux onglets « Pour toi / Amis »** plutôt qu'un onglet Fil séparé : c'est déjà le cas dans les maquettes.
2. **Note uniquement via « Je l'ai fait »** : c'est le différenciant, mais il y aura moins de notes au début.
3. **Recettes de saison dès le MVP** : peu coûteux grâce au référentiel d'ingrédients.
4. **Liste de courses partagée en texte au MVP**, la synchro en direct venant en v1.1.
5. **Compte privé dès le MVP** : demandé par les profils « famille ».
6. **Contenu de départ** : une cinquantaine de recettes de démo, écrites pour l'app, au lancement, pour que l'accueil ne soit pas vide.
