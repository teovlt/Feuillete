# Feuilleté · Direction artistique (validée)

> Phase 1 terminée et validée le **11 décembre 2026**.
> Planche de référence : https://claude.ai/artifact/XUSHTF2cXYLJnauVKWhWZM (pages « DA retenue » et « Design system »).
> Copie locale des sources : [`docs/design/`](design/).

---

## 1. En une phrase

**Le carnet de recettes qu'on se passe, modernisé.** Du papier quadrillé, de l'encre bleu nuit, une touche de tomate, des notes manuscrites dans la marge. Et un geste à nous : **on tamponne ce qu'on a cuisiné**.

## 2. Nom et ton

- **Nom : Feuilleté.** Choisi le 11/12/2026 pour remplacer TuppaGram, qui ne racontait pas le carnet et risquait la confusion avec Tupperware. Le mot a deux sens : on **feuillette** son carnet, et la **pâte feuilletée** est de la cuisine. Sur le Play Store, on l'écrit avec l'accent ; pour les identifiants techniques (paquet Android, domaine, pseudo), on l'écrit sans accent : `feuillete`. 21 pistes ont été comparées, elles sont sur la page « Pistes & comparatifs » de la planche.
- ⚠️ À vérifier avant la mise en ligne : la base des marques de l'INPI (classes 9 et 42, et 16 pour l'imprimé), et la disponibilité du nom de domaine et du nom sur le Play Store. Une recherche rapide n'a trouvé aucune appli de recettes nommée ainsi.
- **Ton :** on tutoie. On reste chaleureux, simple et concret, comme une note laissée par un proche (« Mamie en met toujours un peu plus ! »). Pas de jargon de chef, pas d'injonction.
- **Accroche :** « Les recettes qu'on se passe, enfin au même endroit. » Sous-titre manuscrit : « celles de mamie, des potes… et les tiennes ».

## 3. Logo : le tampon « O8 »

Un anneau ouvert, comme un tampon mal encré, avec un **F** en Young Serif au centre et un **point tomate** dans le manque, en haut à droite. L'ensemble est penché à −8°.

| Élément | Valeur (repère 108 × 108) |
|---|---|
| Anneau | rayon 29, trait 6, bouts arrondis, ouverture de 32 centrée à 315° |
| F | Young Serif 36, baseline y = 67, centré (l'encre du F est décalée de 0,5 unité seulement) |
| Point | rayon 4,6, posé dans l'ouverture |
| Inclinaison | −8° |
| Taille minimale | 24 px |

**Règles d'usage**
- **Empilé** (tampon au-dessus du nom) : uniquement sur les écrans de connexion, d'inscription et de lancement.
- **Tampon seul** : à gauche dans la barre du haut, ainsi que pour l'icône d'app et la notification.
- **Horizontal** (tampon + nom) : partage, fiche Play Store, site, communication.
- À ne pas faire : étirer le logo, changer la couleur du point sans raison (seules les variantes ci-dessous sont autorisées), ajouter un contour ou une ombre.

**Variantes de couleur**
- Encre + point tomate : la version par défaut.
- Blanc, point encre : sur fond tomate.
- Crème, point corail : version nuit.
- Tomate, point encre : le tampon « Je l'ai fait ».
- Mono (`currentColor`) : icônes Android à thème, notification.

Fichiers : [`docs/design/assets/`](design/assets/) (14 SVG : tampon, logos horizontal et empilé, calques de l'icône adaptative, icône de notification).
⚠️ Le F et le nom sont encore en texte Young Serif. Il faudra les **convertir en tracés** avant l'export final des icônes, en phase 5.

## 4. Couleurs

| Jeton | Jour | Nuit | Usage |
|---|---|---|---|
| papier | `#F3EEE4` | `#161E33` | fond des écrans |
| carte | `#FFFDF8` | `#1F2944` | cartes, champs, barres |
| encre | `#1E2A47` | `#F3EEE4` | texte, contours, ombres |
| encre-douce | `#5A6480` | `#A9B1C7` | texte secondaire |
| tomate | `#C23A22` | `#E8735C` | action, tampon, accent |
| basilic | `#3F6E4A` | `#7FB08A` | succès, végé, de saison |
| mie | `#E6D9BF` | `#3A3426` | photos, scotch |
| mie-foncée | `#CDB98F` | `#8C7B57` | intercalaire Courses |
| quadrillage | `#DCE2EC` | `#26304A` | texture du carnet |

Contrastes : tomate sur papier ≈ 5,4 ; blanc sur tomate ≈ 5,4 ; corail sur nuit ≈ 6,1. Tout passe le niveau AA.
Sur fond tomate (jour), le texte est blanc. Sur fond corail (nuit), le texte est bleu nuit.

## 5. Typographie

Trois polices, toutes sous licence libre (OFL), chargées avec `expo-font` :
- **Young Serif** : titres, le F du logo, texte du mode cuisine.
- **Work Sans** (400, 500, 600) : toute l'interface.
- **Caveat** (600) : notes manuscrites, toujours en tomate, avec parcimonie (une note par écran au plus).

| Style | Police | Taille / interligne |
|---|---|---|
| Affiche | Young Serif | 34 / 38 |
| Titre d'écran | Young Serif | 26 / 30 |
| Titre de carte | Young Serif | 19 / 23 |
| Étape (mode cuisine) | Young Serif | 27 / 34 |
| Sous-titre | Work Sans 600 | 16 / 22 |
| Corps | Work Sans 400 | 15 / 22 |
| Corps petit | Work Sans 400 | 13 / 18 |
| Étiquette | Work Sans 600, capitales, +10 % | 12 / 16 |
| Légende | Work Sans 400 | 11 / 14 |
| Note | Caveat 600, tomate | 22 / 24 |

Les tailles suivent le réglage de taille de texte du téléphone, jusqu'à ×1,3 sans casser la mise en page.

## 6. Texture « C » : le carnet en détail

Le fond de tous les écrans est une page de carnet :
- **Quadrillage** de 16 px, avec des traits de 1 px couleur quadrillage.
- **Trous de reliure** : ronds de 7 px tous les 44 px, à 7 px du bord gauche.
- **Marge** : un trait tomate à 35 %, à 15 px du bord. Le contenu commence à 18 px.
- **Intercalaires** au bord droit, un par section. L'onglet actif fait 9 px de large, les autres 5 px :
  - **Découvrir** = tomate (accueil, recherche, frigo, fil) ;
  - **Recettes** = basilic (fiche, mode cuisine, Je l'ai fait) ;
  - **Courses** = mie foncée ;
  - **Carnet** = encre (profil, carnets, création, réglages).
- **Tache de café** : sur la fiche d'une recette que tu as faite **5 fois ou plus**, jamais sous du texte important.
- **Nuit** : même dessin, avec un quadrillage `#26304A` sur `#161E33`, et des trous et une marge atténués.

## 7. Relief, formes, espacements

- **Bordure** de 1,5 px encre partout. Les zones à remplir sont en pointillés.
- **Ombre tampon** : décalage de 2 × 3 px, sans flou, couleur encre. Quand on appuie, l'ombre disparaît et l'élément s'enfonce de 2 × 3 px.
- **Rayons** : 4 (photos), 6 (cartes, boutons, champs), 12 (feuilles du bas), pastille (filtres, compteurs).
- **Espacements** sur une base de 4 : 4, 8, 12, 16, 20, 24, 32, 48.
- **Zone tactile** minimale de 44 × 44, portée à **48 × 48 dp** sur Android en phase 5 (recommandation Android).
- **Photos** « scotchées » : cadre blanc de 6 px, bande de scotch couleur mie, légère rotation (±3°).

## 8. Icônes

Grille de 24, trait de 2 px, bouts et angles arrondis, dans l'esprit du tampon au trait. L'état actif est en tomate. Les icônes sont toujours au trait, sauf le cœur et l'étoile actifs. Le jeu de base compte 24 icônes : il est visible sur la planche Fondations.

## 9. Le tampon, geste de l'app

- **On ne like pas, on tamponne** ce qu'on a vraiment cuisiné. Le compteur indique combien de personnes ont fait la recette.
- **Coup de tampon** (320 ms) : le tampon arrive agrandi ×1,4 et penché à −14°, puis retombe à ×1 et −8° avec un léger rebond, des gouttes d'encre et une vibration courte. Il est joué quand on tamponne, quand on publie une recette ou quand on débloque un badge, jamais plus d'une fois par écran.
- **Tirer pour rafraîchir** : l'anneau se dessine sous le doigt, puis le point tombe dans le manque au relâché.
- **Chargement** : le manque et le point tournent ensemble, à un tour par seconde.
- **Point tomate** sous l'onglet actif de la barre d'onglets.
- **Anneau ouvert** autour de l'avatar d'un ami qui a cuisiné aujourd'hui.
- **Badges de collection** (v1.1) : même dessin que le logo, avec un anneau extérieur en pointillé. Exemples : De saison, Dix !, Première, En feu, Tablée, Coup de cœur, défis du mois.
- **Sceau « Recette de famille »** (v1.1) : un texte circulaire avec l'année d'origine, réservé aux recettes transmises.

## 10. Mouvement

| Jeton | Durée | Usage |
|---|---|---|
| rapide | 120 ms | appui, cases, interrupteurs |
| normal | 200 ms | feuilles, toasts, onglets |
| lent | 320 ms | coup de tampon, changement de section |

- **Page tournée** : entre deux sections, la page glisse avec 2° de rotation.
- **Réduction des animations** : si le téléphone la demande, tout devient un simple fondu.

## 11. Surfaces mobiles (Android)

- **Notifications** : on tutoie, avec une seule info par notification. Les réglages se font par type (amis, minuteur, suggestions, courses). Les suggestions sont **désactivées par défaut**. Le minuteur du mode cuisine est une notification persistante avec les boutons Pause et « +1 min ».
- **Petite icône de barre d'état** : le tampon en blanc uni.
- **Icône adaptative** : le calque avant contient le tampon dans la zone sûre de 66 dp, le calque arrière une carte unie, et un calque mono sert aux icônes à thème.
- **Écran de lancement** : l'icône centrée sur le carnet.
- **Widgets** (v1.1) : « ce soir ? » en 4 × 2, courses en 2 × 2, minuteur en 2 × 2.
- **Permissions** : on explique toujours avant de demander, avec un écran dédié et une promesse claire.
- **Fiche Play Store** : une image de présentation, puis 4 captures sur fond tomate avec une légende en Young Serif.

## 12. Jetons et implémentation

- [`docs/design/tokens.json`](design/tokens.json) : la source de vérité (couleurs jour/nuit, typographie, espacements, rayons, relief, texture, logo, mouvement).
- [`docs/design/tokens.ts`](design/tokens.ts) : les accès typés et les variables jour/nuit pour NativeWind.
- **Choix du style : NativeWind** (Tailwind), par continuité avec l'existant. Le thème jour/nuit passe par des variables.
- En phase 3, ces fichiers seront déplacés dans `packages/config` ; les composants seront construits en phase 5.

## 13. Sources de la planche

- [`docs/design/canvas/`](design/canvas/) : copie de tous les tableaux (`.dc.html`) et de `canvas.json`. Le fichier `support.js` est fourni par la planche Claude, il n'est pas copié.
- [`docs/design/generators/`](design/generators/) : les scripts Python qui génèrent les tableaux et les SVG.
  - `gen_ds.py fond|comp|tampon|mobile <sortie>` : les 4 tableaux du design system.
  - `gen_ecrans.py 1|2 <sortie>` : les 10 écrans clés.
  - `gen_assets.py` : les logos et l'icône.
  - `gen_finale.py`, `gen_plan.py`, `gen_fonds.py`, `gen_noms.py pistes|situation` : le récap, le plan des écrans, les fonds et les pistes de nom.
  - Le nom et la lettre du tampon sont deux constantes, `NAME` et `LETTER`, dans `common.py`.
  - `mkprev.py` : un aperçu local d'un tableau.

## 14. Historique des choix

1. Trois directions explorées : A « Carnet de cuisine », B « Marché frais », C « Bistrot moderne ». **A retenue.**
2. Logos : 8 logos typographiques, 32 icônes, un logo « tampon + nom », un couvercle de bocal (écarté), puis le tampon simplifié. Le **tampon à anneau ouvert** a été retenu, et parmi ses 12 variantes, **O8 « point tomate »**.
3. Le logo empilé a d'abord été jugé bizarre partout, puis **réservé aux écrans de connexion**. Dans la barre du haut, on met le tampon seul.
4. Fonds : A le zoom, B un papier par usage, C le carnet en détail. **C retenu.**
5. Palette Encre & Tomate. Polices Young Serif + Work Sans + Caveat.
6. Nom : TuppaGram d'abord gardé, puis remplacé le 11/12/2026 par **Feuilleté**, choisi parmi 21 noms qui évoquent à la fois le carnet et la cuisine (finalistes : Papillote, Feuilleté, Petits Carreaux). La lettre du tampon passe de T à F.
