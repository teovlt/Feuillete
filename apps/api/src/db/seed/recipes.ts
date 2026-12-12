import { type Difficulty, type DishType } from "@feuillete/shared";

/**
 * Recettes de départ, écrites pour Feuilleté (docs/SPEC.md §12, point 6) et publiées par le compte @feuillete.
 * Ingrédients : une ligne par ingrédient, analysée comme une saisie de l'app (« 200 g de farine »).
 *   « # Pour la pâte » ouvre un groupe ; « * » marque un ingrédient principal (il décide de la saison).
 * Étapes : une par ligne ; les minuteurs sont détectés dans le texte (« 25 min »).
 * Les régimes (végétarien, vegan, sans gluten…) sont calculés depuis le référentiel, pas déclarés à la main.
 */
export type SeedRecipe = {
  title: string;
  dish: DishType;
  difficulty: Difficulty;
  budget: 1 | 2 | 3;
  prep: number;
  cook: number;
  servings: number;
  tip?: string;
  ingredients: string;
  steps: string;
};

export const RECIPES: SeedRecipe[] = [
  {
    title: "Gratin de poireaux au comté",
    dish: "main",
    difficulty: "easy",
    budget: 1,
    prep: 20,
    cook: 35,
    servings: 4,
    tip: "Garde le vert des poireaux pour une soupe : rien ne se perd.",
    ingredients: `
*6 poireaux
40 g de beurre
30 g de farine
50 cl de lait
150 g de comté (râpé)
1 pincée de muscade
sel à volonté
poivre à volonté`,
    steps: `
Préchauffe le four à 200 °C.
Coupe le blanc des poireaux en tronçons de 3 cm et lave-les bien.
Fais-les cuire 10 min à la vapeur ou dans l'eau bouillante salée, puis égoutte-les soigneusement.
Fais fondre le beurre, ajoute la farine et remue 1 min, puis verse le lait petit à petit en fouettant jusqu'à ce que la sauce nappe la cuillère.
Hors du feu, ajoute la moitié du comté, la muscade, du sel et du poivre.
Range les poireaux dans un plat, nappe de sauce, parsème le reste de comté et enfourne 25 min, jusqu'à ce que le dessus soit bien doré.`,
  },
  {
    title: "Velouté de potimarron au lait de coco",
    dish: "starter",
    difficulty: "easy",
    budget: 1,
    prep: 15,
    cook: 30,
    servings: 4,
    tip: "Pas besoin d'éplucher le potimarron : sa peau fond à la cuisson.",
    ingredients: `
*1 potimarron (environ 1 kg)
1 oignon
1 l de bouillon de légumes
20 cl de lait de coco
1 c. à soupe d'huile d'olive
1 pincée de muscade
sel à volonté
poivre à volonté`,
    steps: `
Coupe le potimarron en deux, retire les graines et taille-le en cubes avec la peau.
Émince l'oignon et fais-le revenir 5 min dans l'huile d'olive, sans coloration.
Ajoute le potimarron et le bouillon, porte à ébullition puis laisse cuire 25 min à feu moyen.
Mixe finement avec le lait de coco et la muscade, puis rectifie l'assaisonnement.`,
  },
  {
    title: "Soupe à l'oignon gratinée",
    dish: "starter",
    difficulty: "medium",
    budget: 1,
    prep: 20,
    cook: 50,
    servings: 4,
    tip: "Prends ton temps sur les oignons : c'est leur caramel qui fait toute la soupe.",
    ingredients: `
*6 oignons
50 g de beurre
1 c. à soupe de farine
15 cl de vin blanc
1,5 l de bouillon de légumes
1 baguette
150 g de gruyère râpé
sel à volonté
poivre à volonté`,
    steps: `
Émince finement les oignons.
Fais-les fondre dans le beurre à feu doux pendant 30 min en remuant souvent, jusqu'à ce qu'ils soient bien dorés.
Saupoudre de farine, mélange 1 min puis déglace au vin blanc.
Verse le bouillon chaud et laisse mijoter 15 min. Sale et poivre.
Répartis la soupe dans des bols allant au four, pose dessus des tranches de baguette grillées et couvre de gruyère.
Passe sous le gril 5 min, jusqu'à ce que le fromage bouillonne.`,
  },
  {
    title: "Hachis parmentier",
    dish: "main",
    difficulty: "easy",
    budget: 2,
    prep: 30,
    cook: 30,
    servings: 6,
    tip: "Un reste de pot-au-feu ou de bœuf bourguignon remplace parfaitement la viande hachée.",
    ingredients: `
1,2 kg de pommes de terre
600 g de bœuf haché
2 oignons
2 gousses d'ail
30 cl de lait
60 g de beurre
80 g de gruyère râpé
1 pincée de muscade
1 c. à soupe d'huile
sel à volonté
poivre à volonté`,
    steps: `
Épluche les pommes de terre et fais-les cuire 20 min dans l'eau salée.
Pendant ce temps, fais revenir les oignons émincés et l'ail dans l'huile, puis ajoute la viande et laisse dorer 8 min. Sale et poivre.
Écrase les pommes de terre avec le lait chaud, le beurre et la muscade.
Préchauffe le four à 200 °C.
Étale la viande dans un plat, recouvre de purée, parsème de gruyère.
Enfourne 20 min, jusqu'à ce que le dessus soit doré.`,
  },
  {
    title: "Blanquette de veau à l'ancienne",
    dish: "main",
    difficulty: "medium",
    budget: 3,
    prep: 30,
    cook: 100,
    servings: 6,
    tip: "Encore meilleure le lendemain : la sauce a eu le temps de prendre tous les parfums.",
    ingredients: `
1,2 kg de veau (épaule et tendron)
3 carottes
1 oignon
250 g de champignons de Paris
2 l d'eau
thym (2 brins)
laurier (2 feuilles)
40 g de beurre
40 g de farine
20 cl de crème fraîche
1 citron
sel à volonté
poivre à volonté`,
    steps: `
Coupe la viande en gros cubes, couvre-la d'eau froide et porte à ébullition. Écume, puis ajoute les carottes en rondelles, l'oignon, le thym et le laurier.
Laisse frémir 1 h 30 à couvert.
Fais revenir les champignons émincés dans une noix de beurre pendant 5 min.
Égoutte la viande et les carottes en gardant 70 cl de bouillon.
Fais fondre le beurre, ajoute la farine, puis verse le bouillon en fouettant. Laisse épaissir 5 min.
Hors du feu, ajoute la crème et le jus du citron, remets la viande, les carottes et les champignons. Réchauffe doucement sans faire bouillir.`,
  },
  {
    title: "Bœuf bourguignon",
    dish: "main",
    difficulty: "medium",
    budget: 3,
    prep: 30,
    cook: 180,
    servings: 6,
    tip: "La veille, fais mariner la viande dans le vin avec les légumes : elle n'en sera que plus tendre.",
    ingredients: `
1,2 kg de bœuf (paleron ou joue)
75 cl de vin rouge
200 g de lardons
3 carottes
2 oignons
250 g de champignons de Paris
2 gousses d'ail
2 c. à soupe de farine
thym (2 brins)
laurier (2 feuilles)
2 c. à soupe d'huile
sel à volonté
poivre à volonté`,
    steps: `
Coupe la viande en gros cubes et fais-la dorer en plusieurs fois dans l'huile, dans une cocotte. Réserve.
Fais revenir les lardons, les oignons émincés et les carottes en rondelles 5 min.
Remets la viande, saupoudre de farine et mélange 2 min.
Verse le vin, ajoute l'ail, le thym et le laurier, sale et poivre. Complète d'eau à hauteur si besoin.
Couvre et laisse mijoter 2 h 30 à feu très doux.
Ajoute les champignons émincés et prolonge la cuisson 30 min.`,
  },
  {
    title: "Tartiflette",
    dish: "main",
    difficulty: "easy",
    budget: 2,
    prep: 20,
    cook: 45,
    servings: 4,
    ingredients: `
1 kg de pommes de terre
1 reblochon
200 g de lardons
1 oignon
10 cl de vin blanc
10 cl de crème fraîche
poivre à volonté`,
    steps: `
Fais cuire les pommes de terre avec leur peau 20 min dans l'eau salée, puis épluche-les et coupe-les en rondelles.
Fais revenir l'oignon émincé et les lardons 8 min, puis déglace au vin blanc.
Préchauffe le four à 200 °C.
Dans un plat, alterne pommes de terre, lardons et crème. Poivre.
Coupe le reblochon en deux dans l'épaisseur et pose-le, croûte vers le haut.
Enfourne 25 min, jusqu'à ce que le fromage soit fondu et doré.`,
  },
  {
    title: "Poulet rôti et légumes d'hiver",
    dish: "main",
    difficulty: "easy",
    budget: 2,
    prep: 20,
    cook: 75,
    servings: 4,
    tip: "Laisse reposer le poulet 10 minutes sous une feuille d'aluminium avant de le découper : il reste juteux.",
    ingredients: `
1 poulet (environ 1,5 kg)
600 g de pommes de terre
4 carottes
*2 panais
2 oignons rouges
10 gousses d'ail (une tête)
thym (4 brins)
3 c. à soupe d'huile d'olive
sel à volonté
poivre à volonté`,
    steps: `
Préchauffe le four à 200 °C et sors le poulet du réfrigérateur 30 min avant.
Coupe les légumes en gros morceaux, mélange-les avec l'huile, le thym, du sel et du poivre, et étale-les dans un grand plat avec les gousses d'ail entières.
Sale et poivre le poulet, pose-le sur les légumes.
Enfourne 1 h 15 en arrosant le poulet de son jus toutes les 20 minutes.
Vérifie la cuisson : le jus qui coule de la cuisse doit être clair.`,
  },
  {
    title: "Curry de pois chiches et patate douce",
    dish: "main",
    difficulty: "easy",
    budget: 1,
    prep: 15,
    cook: 30,
    servings: 4,
    tip: "Une poignée de pousses d'épinard ajoutée à la fin, et le plat est complet.",
    ingredients: `
400 g de pois chiches (cuits)
2 patates douces
40 cl de lait de coco
400 g de tomates pelées
1 oignon
2 gousses d'ail
20 g de gingembre (frais)
2 c. à soupe de curry
1 c. à soupe d'huile d'olive
1 botte de coriandre
sel à volonté`,
    steps: `
Fais revenir l'oignon émincé dans l'huile 5 min, puis ajoute l'ail et le gingembre râpés et le curry. Remue 1 min.
Ajoute les patates douces en cubes, les tomates et le lait de coco. Sale.
Laisse mijoter 20 min à couvert, jusqu'à ce que les patates douces soient tendres.
Ajoute les pois chiches égouttés et prolonge 5 min.
Parsème de coriandre ciselée au moment de servir, avec du riz.`,
  },
  {
    title: "Dahl de lentilles corail",
    dish: "main",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 25,
    servings: 4,
    ingredients: `
250 g de lentilles corail
40 cl de lait de coco
400 g de tomates pelées
60 cl d'eau
1 oignon
2 gousses d'ail
15 g de gingembre (frais)
1 c. à café de curcuma
1 c. à café de cumin
1 citron vert
1 c. à soupe d'huile
coriandre à volonté
sel à volonté`,
    steps: `
Rince les lentilles jusqu'à ce que l'eau soit claire.
Fais revenir l'oignon émincé dans l'huile 5 min, puis ajoute l'ail, le gingembre et les épices. Remue 1 min.
Ajoute les lentilles, les tomates, le lait de coco et l'eau. Sale.
Laisse cuire 20 min à feu doux en remuant de temps en temps : les lentilles doivent fondre.
Ajoute le jus du citron vert et la coriandre au moment de servir.`,
  },
  {
    title: "Risotto crémeux aux champignons",
    dish: "main",
    difficulty: "medium",
    budget: 2,
    prep: 10,
    cook: 25,
    servings: 4,
    tip: "Le secret, c'est de ne jamais noyer le riz : une louche à la fois, et on remue.",
    ingredients: `
300 g de riz arborio
*400 g de champignons (mélangés)
2 échalotes
10 cl de vin blanc
1 l de bouillon de légumes
60 g de parmesan (râpé)
40 g de beurre
2 c. à soupe d'huile d'olive
persil à volonté
sel à volonté
poivre à volonté`,
    steps: `
Fais chauffer le bouillon et garde-le frémissant.
Fais dorer les champignons émincés 5 min dans 1 c. à soupe d'huile, sale et réserve.
Fais suer les échalotes ciselées dans le reste d'huile, ajoute le riz et remue 2 min jusqu'à ce qu'il devienne nacré.
Verse le vin blanc et laisse-le s'évaporer.
Ajoute le bouillon louche par louche en remuant, en attendant qu'il soit absorbé avant d'en remettre, pendant 18 min.
Hors du feu, incorpore le beurre, le parmesan et les champignons. Couvre 2 min, puis sers avec du persil.`,
  },
  {
    title: "Endives au jambon",
    dish: "main",
    difficulty: "easy",
    budget: 2,
    prep: 20,
    cook: 45,
    servings: 4,
    ingredients: `
*8 endives
8 tranches de jambon
40 g de beurre
40 g de farine
50 cl de lait
100 g de gruyère râpé
1 pincée de muscade
sel à volonté
poivre à volonté`,
    steps: `
Retire le cœur amer à la base des endives et fais-les cuire 15 min à la vapeur. Presse-les doucement pour enlever l'eau.
Prépare la béchamel : fais fondre le beurre, ajoute la farine, puis le lait en fouettant. Laisse épaissir 5 min, assaisonne et ajoute la muscade.
Préchauffe le four à 200 °C.
Roule chaque endive dans une tranche de jambon et range-les dans un plat.
Nappe de béchamel, parsème de gruyère et enfourne 25 min.`,
  },
  {
    title: "Quiche lorraine",
    dish: "main",
    difficulty: "easy",
    budget: 1,
    prep: 15,
    cook: 35,
    servings: 6,
    ingredients: `
1 pâte brisée
200 g de lardons
3 œufs
20 cl de crème fraîche
20 cl de lait
1 pincée de muscade
poivre à volonté`,
    steps: `
Préchauffe le four à 180 °C et étale la pâte dans un moule. Pique le fond avec une fourchette.
Fais revenir les lardons 5 min à sec et égoutte-les.
Bats les œufs avec la crème, le lait, la muscade et du poivre (les lardons salent déjà).
Répartis les lardons sur la pâte et verse l'appareil.
Enfourne 35 min, jusqu'à ce que la quiche soit dorée et prise au centre.`,
  },
  {
    title: "Croque-monsieur du dimanche soir",
    dish: "main",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 10,
    servings: 2,
    tip: "Une fine couche de moutarde sous le jambon, et c'est une autre histoire.",
    ingredients: `
4 tranches de pain de mie
2 tranches de jambon
100 g de gruyère râpé
2 c. à soupe de crème fraîche
20 g de beurre
1 c. à café de moutarde`,
    steps: `
Préchauffe le four en position gril.
Beurre les tranches de pain sur une face. Sur la face non beurrée de deux tranches, étale la moutarde, pose le jambon et un peu de gruyère.
Referme avec les autres tranches, face beurrée vers l'extérieur.
Mélange la crème avec le reste du gruyère et étale sur le dessus.
Fais gratiner 8 min, jusqu'à ce que le dessus soit doré.`,
  },
  {
    title: "Chili con carne",
    dish: "main",
    difficulty: "easy",
    budget: 2,
    prep: 15,
    cook: 45,
    servings: 6,
    ingredients: `
600 g de bœuf haché
500 g de haricots rouges (cuits)
800 g de tomates pelées
2 oignons
2 poivrons
3 gousses d'ail
2 c. à café de cumin
2 c. à café de paprika
1 c. à café de piment d'Espelette
2 c. à soupe d'huile
sel à volonté`,
    steps: `
Fais revenir les oignons et les poivrons en dés dans l'huile 8 min.
Ajoute l'ail et les épices, remue 1 min, puis la viande. Fais-la dorer 5 min en l'émiettant.
Verse les tomates, sale, et laisse mijoter 30 min à couvert.
Ajoute les haricots égouttés et prolonge 10 min. Sers avec du riz ou des tortillas.`,
  },
  {
    title: "Lasagnes à la bolognaise",
    dish: "main",
    difficulty: "medium",
    budget: 2,
    prep: 40,
    cook: 75,
    servings: 6,
    ingredients: `
# Pour la sauce
500 g de bœuf haché
70 cl de coulis de tomate
1 oignon
1 carotte
2 gousses d'ail
1 c. à soupe d'huile d'olive
# Pour la béchamel
50 g de beurre
50 g de farine
75 cl de lait
1 pincée de muscade
# Pour le montage
250 g de lasagnes (feuilles)
80 g de parmesan (râpé)
sel à volonté
poivre à volonté`,
    steps: `
Fais revenir l'oignon, la carotte et l'ail hachés dans l'huile 5 min, ajoute la viande et laisse dorer.
Verse le coulis, sale, poivre et laisse mijoter 30 min à feu doux.
Prépare la béchamel : beurre fondu, farine, puis lait versé en fouettant. Laisse épaissir 5 min et ajoute la muscade.
Préchauffe le four à 180 °C.
Dans un plat, alterne sauce, feuilles de lasagnes et béchamel, en finissant par la béchamel. Parsème de parmesan.
Enfourne 40 min, puis laisse reposer 10 min avant de couper.`,
  },
  {
    title: "Spaghetti carbonara",
    dish: "main",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 12,
    servings: 4,
    tip: "Pas de crème : c'est l'eau de cuisson des pâtes, mélangée aux œufs, qui rend la sauce onctueuse.",
    ingredients: `
400 g de spaghetti
200 g de lardons
4 œufs
80 g de parmesan (râpé)
poivre à volonté`,
    steps: `
Fais cuire les spaghetti dans une grande casserole d'eau salée, selon le temps indiqué sur le paquet.
Pendant ce temps, fais dorer les lardons à sec 5 min.
Bats les œufs avec le parmesan et beaucoup de poivre.
Égoutte les pâtes en gardant une louche d'eau de cuisson et verse-les sur les lardons, hors du feu.
Ajoute les œufs et un peu d'eau de cuisson en mélangeant vivement : la sauce doit napper sans cuire les œufs.`,
  },
  {
    title: "Gratin dauphinois",
    dish: "side",
    difficulty: "easy",
    budget: 1,
    prep: 20,
    cook: 75,
    servings: 6,
    ingredients: `
1,2 kg de pommes de terre
50 cl de lait
25 cl de crème liquide
2 gousses d'ail
1 pincée de muscade
20 g de beurre
sel à volonté
poivre à volonté`,
    steps: `
Préchauffe le four à 160 °C. Frotte un plat avec une gousse d'ail coupée en deux, puis beurre-le.
Épluche les pommes de terre et coupe-les en fines rondelles, sans les laver.
Fais chauffer le lait et la crème avec l'ail écrasé, la muscade, du sel et du poivre.
Ajoute les pommes de terre et laisse cuire 10 min à feu doux en remuant délicatement.
Verse le tout dans le plat et enfourne 1 h, jusqu'à ce que le dessus soit doré et les pommes de terre fondantes.`,
  },
  {
    title: "Purée de panais à la muscade",
    dish: "side",
    difficulty: "easy",
    budget: 1,
    prep: 15,
    cook: 25,
    servings: 4,
    ingredients: `
*600 g de panais
300 g de pommes de terre
40 g de beurre
15 cl de lait
1 pincée de muscade
sel à volonté
poivre à volonté`,
    steps: `
Épluche les panais et les pommes de terre et coupe-les en morceaux.
Fais-les cuire 25 min dans l'eau salée, jusqu'à ce qu'ils s'écrasent facilement.
Égoutte et écrase avec le beurre et le lait chaud.
Assaisonne avec la muscade, du sel et du poivre.`,
  },
  {
    title: "Choux de Bruxelles rôtis au miel",
    dish: "side",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 25,
    servings: 4,
    tip: "Ceux qui pensaient détester les choux de Bruxelles changent souvent d'avis avec celle-ci.",
    ingredients: `
*600 g de choux de Bruxelles
2 c. à soupe de miel
3 c. à soupe d'huile d'olive
50 g de noisettes
sel à volonté
poivre à volonté`,
    steps: `
Préchauffe le four à 210 °C.
Coupe les choux en deux, mélange-les avec l'huile, du sel et du poivre et étale-les face coupée vers le bas.
Enfourne 20 min.
Arrose de miel, ajoute les noisettes concassées et prolonge 5 min.`,
  },
  {
    title: "Salade d'endives, poire et noix",
    dish: "starter",
    difficulty: "easy",
    budget: 2,
    prep: 15,
    cook: 0,
    servings: 4,
    ingredients: `
*4 endives
*2 poires
60 g de noix
80 g de roquefort
3 c. à soupe d'huile d'olive
1 c. à soupe de vinaigre de vin
1 c. à café de moutarde
sel à volonté
poivre à volonté`,
    steps: `
Fouette la moutarde, le vinaigre, l'huile, du sel et du poivre.
Émince les endives et coupe les poires en lamelles.
Mélange avec la vinaigrette, puis parsème de noix concassées et de roquefort émietté.`,
  },
  {
    title: "Soupe de légumes d'hiver",
    dish: "starter",
    difficulty: "easy",
    budget: 1,
    prep: 20,
    cook: 35,
    servings: 6,
    ingredients: `
*2 poireaux
3 carottes
3 pommes de terre
*2 navets
*200 g de céleri-rave
1 oignon
2 l d'eau
2 c. à soupe d'huile d'olive
sel à volonté
poivre à volonté`,
    steps: `
Épluche et coupe tous les légumes en morceaux.
Fais revenir l'oignon et les poireaux dans l'huile 5 min.
Ajoute le reste des légumes et l'eau, sale et poivre.
Laisse cuire 30 min à frémissement, puis mixe ou écrase selon ton goût.`,
  },
  {
    title: "Butternut rôtie, feta et graines de courge",
    dish: "main",
    difficulty: "easy",
    budget: 2,
    prep: 15,
    cook: 35,
    servings: 4,
    ingredients: `
*1 butternut
150 g de feta
40 g de graines de courge
80 g de roquette
thym (2 brins)
1 c. à soupe de miel
3 c. à soupe d'huile d'olive
sel à volonté
poivre à volonté`,
    steps: `
Préchauffe le four à 200 °C.
Épluche la butternut, retire les graines et coupe-la en quartiers.
Mélange avec l'huile, le thym, le miel, du sel et du poivre et enfourne 35 min.
Fais griller les graines de courge 3 min à sec dans une poêle.
Dresse la butternut sur la roquette, émiette la feta et parsème de graines.`,
  },
  {
    title: "Saumon en papillote, fenouil et citron",
    dish: "main",
    difficulty: "easy",
    budget: 3,
    prep: 15,
    cook: 20,
    servings: 4,
    ingredients: `
600 g de saumon (en pavés)
*500 g de fenouil (2 bulbes)
1 citron
2 c. à soupe d'huile d'olive
aneth à volonté
sel à volonté
poivre à volonté`,
    steps: `
Préchauffe le four à 200 °C.
Émince finement le fenouil et répartis-le sur quatre feuilles de papier cuisson.
Pose un pavé de saumon sur chaque lit de fenouil, ajoute deux rondelles de citron, l'aneth, un filet d'huile, du sel et du poivre.
Referme bien les papillotes et enfourne 20 min.`,
  },
  {
    title: "Moules marinières",
    dish: "main",
    difficulty: "easy",
    budget: 2,
    prep: 20,
    cook: 10,
    servings: 4,
    ingredients: `
2 kg de moules
3 échalotes
20 cl de vin blanc
30 g de beurre
persil à volonté
poivre à volonté`,
    steps: `
Gratte et rince les moules, en jetant celles qui restent ouvertes quand on les touche.
Fais fondre les échalotes ciselées dans le beurre 3 min dans une grande cocotte.
Ajoute les moules et le vin blanc, poivre, couvre et laisse cuire 6 min à feu vif en secouant la cocotte.
Dès que les moules sont ouvertes, parsème de persil et sers aussitôt.`,
  },
  {
    title: "Cabillaud et purée de carottes au cumin",
    dish: "main",
    difficulty: "easy",
    budget: 2,
    prep: 15,
    cook: 25,
    servings: 4,
    ingredients: `
600 g de cabillaud (dos)
800 g de carottes
40 g de beurre
1 c. à café de cumin
1 citron
1 c. à soupe d'huile d'olive
sel à volonté
poivre à volonté`,
    steps: `
Fais cuire les carottes en rondelles 20 min dans l'eau salée.
Écrase-les avec le beurre et le cumin, sale et poivre.
Fais cuire le cabillaud 4 min de chaque côté dans l'huile, à feu moyen.
Sers le poisson sur la purée, avec un filet de jus de citron.`,
  },
  {
    title: "Pâtes au thon, câpres et olives",
    dish: "main",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 15,
    servings: 4,
    tip: "Le plat des soirs où le frigo est presque vide : tout vient du placard.",
    ingredients: `
350 g de pâtes (penne)
200 g de thon au naturel (en boîte)
400 g de tomates pelées
1 oignon
2 gousses d'ail
1 c. à soupe de câpres
60 g d'olives noires
2 c. à soupe d'huile d'olive
1 c. à café d'herbes de Provence
sel à volonté`,
    steps: `
Fais cuire les pâtes dans l'eau salée.
Fais revenir l'oignon et l'ail dans l'huile 5 min, ajoute les tomates et les herbes et laisse compoter 10 min.
Ajoute le thon émietté, les câpres et les olives et réchauffe 2 min.
Mélange avec les pâtes égouttées.`,
  },
  {
    title: "Omelette baveuse aux fines herbes",
    dish: "main",
    difficulty: "easy",
    budget: 1,
    prep: 5,
    cook: 5,
    servings: 2,
    ingredients: `
5 œufs
15 g de beurre
ciboulette à volonté
persil à volonté
sel à volonté
poivre à volonté`,
    steps: `
Bats les œufs avec les herbes ciselées, du sel et du poivre, sans trop les faire mousser.
Fais mousser le beurre dans une poêle à feu moyen et verse les œufs.
Ramène les bords vers le centre avec une spatule pendant 2 min.
Plie l'omelette en deux quand le dessus est encore légèrement baveux.`,
  },
  {
    title: "Shakshuka",
    dish: "main",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 25,
    servings: 2,
    ingredients: `
4 œufs
400 g de tomates pelées
1 poivron
1 oignon
2 gousses d'ail
1 c. à café de cumin
1 c. à café de paprika
2 c. à soupe d'huile d'olive
coriandre à volonté
sel à volonté`,
    steps: `
Fais revenir l'oignon et le poivron en lanières dans l'huile 8 min.
Ajoute l'ail et les épices, puis les tomates. Sale et laisse mijoter 10 min.
Creuse quatre puits dans la sauce et casse un œuf dans chacun.
Couvre et laisse cuire 6 min : le blanc doit être pris, le jaune encore coulant.
Parsème de coriandre et sers avec du pain.`,
  },
  {
    title: "Crêpes de la Chandeleur",
    dish: "dessert",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 30,
    servings: 6,
    tip: "La pâte est encore meilleure après une heure de repos.",
    ingredients: `
250 g de farine
4 œufs
50 cl de lait
50 g de beurre (fondu)
2 c. à soupe de sucre
1 pincée de sel`,
    steps: `
Mélange la farine, le sucre et le sel, puis ajoute les œufs.
Verse le lait petit à petit en fouettant pour éviter les grumeaux, puis ajoute le beurre fondu.
Laisse reposer la pâte 1 h si tu peux.
Fais cuire les crêpes dans une poêle chaude légèrement beurrée, 1 min de chaque côté.`,
  },
  {
    title: "Ratatouille au four",
    dish: "main",
    difficulty: "easy",
    budget: 1,
    prep: 25,
    cook: 60,
    servings: 6,
    ingredients: `
*2 aubergines
*3 courgettes
*2 poivrons
*4 tomates
2 oignons
3 gousses d'ail
thym (3 brins)
4 c. à soupe d'huile d'olive
sel à volonté
poivre à volonté`,
    steps: `
Préchauffe le four à 180 °C.
Coupe tous les légumes en cubes de même taille.
Mélange-les dans un grand plat avec l'ail écrasé, le thym, l'huile, du sel et du poivre.
Enfourne 1 h en remuant à mi-cuisson, jusqu'à ce que les légumes soient fondants et légèrement caramélisés.`,
  },
  {
    title: "Taboulé à la menthe",
    dish: "starter",
    difficulty: "easy",
    budget: 1,
    prep: 20,
    cook: 0,
    servings: 6,
    ingredients: `
200 g de semoule
*4 tomates
*1 concombre
1 oignon rouge
1 botte de menthe
1 botte de persil
2 citrons
6 c. à soupe d'huile d'olive
sel à volonté`,
    steps: `
Verse le jus des citrons et l'huile sur la semoule crue, avec une pincée de sel. Mélange.
Ajoute les tomates et le concombre en petits dés, avec leur jus : il fera gonfler la semoule.
Ajoute l'oignon et les herbes ciselés.
Laisse reposer 2 heures au frais en remuant de temps en temps.`,
  },
  {
    title: "Tomates, mozzarella et basilic",
    dish: "starter",
    difficulty: "easy",
    budget: 2,
    prep: 10,
    cook: 0,
    servings: 4,
    ingredients: `
*4 tomates
250 g de mozzarella
basilic à volonté
3 c. à soupe d'huile d'olive
1 c. à soupe de vinaigre balsamique
sel à volonté
poivre à volonté`,
    steps: `
Coupe les tomates et la mozzarella en tranches.
Alterne-les dans un plat avec les feuilles de basilic.
Arrose d'huile et de vinaigre, puis sale et poivre au dernier moment.`,
  },
  {
    title: "Gaspacho",
    dish: "starter",
    difficulty: "easy",
    budget: 1,
    prep: 15,
    cook: 0,
    servings: 4,
    ingredients: `
*1 kg de tomates
*1 concombre
1 poivron
1 gousse d'ail
1 tranche de pain de mie
4 c. à soupe d'huile d'olive
2 c. à soupe de vinaigre de vin
sel à volonté`,
    steps: `
Coupe les légumes en morceaux.
Mixe-les avec l'ail, le pain, l'huile, le vinaigre et du sel jusqu'à obtenir une soupe lisse.
Laisse reposer 2 heures au réfrigérateur et sers bien frais.`,
  },
  {
    title: "Tian provençal",
    dish: "side",
    difficulty: "easy",
    budget: 1,
    prep: 20,
    cook: 50,
    servings: 4,
    ingredients: `
*2 courgettes
*4 tomates
*1 aubergine
1 oignon
2 gousses d'ail
thym (2 brins)
3 c. à soupe d'huile d'olive
sel à volonté
poivre à volonté`,
    steps: `
Préchauffe le four à 180 °C.
Fais fondre l'oignon émincé et l'ail dans 1 c. à soupe d'huile et étale-les au fond d'un plat.
Coupe les légumes en rondelles fines et range-les en les alternant, bien serrés, debout dans le plat.
Arrose du reste d'huile, parsème de thym, sale et poivre.
Enfourne 50 min.`,
  },
  {
    title: "Tarte fine à la tomate et à la moutarde",
    dish: "main",
    difficulty: "easy",
    budget: 1,
    prep: 15,
    cook: 30,
    servings: 6,
    ingredients: `
1 pâte brisée
*5 tomates
2 c. à soupe de moutarde
100 g de comté (râpé)
1 c. à café d'herbes de Provence
1 c. à soupe d'huile d'olive
sel à volonté
poivre à volonté`,
    steps: `
Préchauffe le four à 200 °C et étale la pâte dans un moule.
Badigeonne le fond de moutarde et parsème de comté.
Couvre de tomates en rondelles, légèrement chevauchées.
Arrose d'huile, ajoute les herbes, sale et poivre.
Enfourne 30 min.`,
  },
  {
    title: "Risotto aux asperges et au citron",
    dish: "main",
    difficulty: "medium",
    budget: 2,
    prep: 15,
    cook: 25,
    servings: 4,
    ingredients: `
300 g de riz arborio
*1 botte d'asperges
2 échalotes
10 cl de vin blanc
1 l de bouillon de légumes
60 g de parmesan (râpé)
30 g de beurre
1 citron
1 c. à soupe d'huile d'olive
sel à volonté
poivre à volonté`,
    steps: `
Coupe la base dure des asperges, garde les pointes et coupe les tiges en tronçons.
Fais chauffer le bouillon. Fais suer les échalotes dans l'huile, ajoute le riz et remue 2 min.
Déglace au vin blanc, puis ajoute le bouillon louche par louche en remuant.
À mi-cuisson, ajoute les tronçons d'asperges, puis les pointes 5 min avant la fin, soit 18 min en tout.
Hors du feu, ajoute le beurre, le parmesan et le zeste du citron.`,
  },
  {
    title: "Poulet basquaise",
    dish: "main",
    difficulty: "easy",
    budget: 2,
    prep: 20,
    cook: 50,
    servings: 4,
    ingredients: `
4 cuisses de poulet
*3 poivrons
*4 tomates
2 oignons
3 gousses d'ail
10 cl de vin blanc
1 c. à café de piment d'Espelette
thym (2 brins)
laurier (1 feuille)
2 c. à soupe d'huile d'olive
sel à volonté`,
    steps: `
Fais dorer les cuisses de poulet dans l'huile 10 min, puis réserve-les.
Fais revenir les oignons et les poivrons en lanières 10 min dans la même cocotte.
Ajoute l'ail, les tomates en morceaux, le vin, le thym, le laurier et le piment. Sale.
Remets le poulet, couvre et laisse mijoter 35 min.`,
  },
  {
    title: "Salade niçoise",
    dish: "main",
    difficulty: "easy",
    budget: 2,
    prep: 25,
    cook: 10,
    servings: 4,
    ingredients: `
*4 tomates
4 œufs
200 g de thon au naturel (en boîte)
*200 g de haricots verts
80 g d'olives noires
8 anchois
1 oignon rouge
1 laitue
4 c. à soupe d'huile d'olive
1 c. à soupe de vinaigre de vin
sel à volonté
poivre à volonté`,
    steps: `
Fais cuire les œufs 9 min dans l'eau bouillante, puis refroidis-les et écale-les.
Fais cuire les haricots verts 8 min dans l'eau salée et plonge-les dans l'eau froide.
Dispose la salade, les tomates en quartiers, les haricots, le thon, les œufs, les olives, les anchois et l'oignon émincé.
Arrose de vinaigrette au moment de servir.`,
  },
  {
    title: "Clafoutis aux cerises",
    dish: "dessert",
    difficulty: "easy",
    budget: 2,
    prep: 15,
    cook: 40,
    servings: 6,
    tip: "On garde les noyaux : ils donnent au clafoutis son petit goût d'amande.",
    ingredients: `
*500 g de cerises
3 œufs
80 g de farine
80 g de sucre
40 cl de lait
20 g de beurre
1 sachet de sucre vanillé`,
    steps: `
Préchauffe le four à 180 °C et beurre un plat.
Fouette les œufs avec le sucre et le sucre vanillé, ajoute la farine puis le lait.
Répartis les cerises dans le plat et verse la pâte.
Enfourne 40 min et sers tiède.`,
  },
  {
    title: "Mousse au chocolat",
    dish: "dessert",
    difficulty: "easy",
    budget: 1,
    prep: 20,
    cook: 0,
    servings: 6,
    ingredients: `
200 g de chocolat noir
6 œufs
30 g de sucre
1 pincée de sel`,
    steps: `
Fais fondre le chocolat au bain-marie et laisse-le tiédir.
Sépare les blancs des jaunes. Incorpore les jaunes un à un au chocolat.
Monte les blancs en neige avec le sel, en ajoutant le sucre quand ils commencent à mousser.
Incorpore délicatement les blancs au chocolat, en soulevant la masse.
Laisse prendre au moins 3 heures au réfrigérateur.`,
  },
  {
    title: "Tarte Tatin",
    dish: "dessert",
    difficulty: "medium",
    budget: 1,
    prep: 25,
    cook: 45,
    servings: 6,
    ingredients: `
*8 pommes
150 g de sucre
80 g de beurre demi-sel
1 pâte brisée`,
    steps: `
Préchauffe le four à 190 °C.
Dans un moule allant sur le feu, fais fondre le sucre jusqu'à obtenir un caramel blond, puis ajoute le beurre.
Range les pommes épluchées et coupées en quartiers bien serrées sur le caramel, et laisse cuire 10 min sur le feu.
Couvre avec la pâte en rentrant les bords à l'intérieur du moule.
Enfourne 35 min, laisse tiédir 5 min puis retourne la tarte sur un plat.`,
  },
  {
    title: "Crumble pommes-poires à la cannelle",
    dish: "dessert",
    difficulty: "easy",
    budget: 1,
    prep: 20,
    cook: 35,
    servings: 6,
    ingredients: `
*4 pommes
*3 poires
150 g de farine
100 g de beurre (froid)
100 g de cassonade
50 g de poudre d'amande
1 c. à café de cannelle`,
    steps: `
Préchauffe le four à 180 °C.
Coupe les fruits en dés et répartis-les dans un plat avec la cannelle.
Sable du bout des doigts la farine, la poudre d'amande, la cassonade et le beurre en dés, jusqu'à obtenir de grosses miettes.
Parsème sur les fruits et enfourne 35 min.`,
  },
  {
    title: "Fondant au chocolat",
    dish: "dessert",
    difficulty: "easy",
    budget: 2,
    prep: 15,
    cook: 22,
    servings: 8,
    ingredients: `
200 g de chocolat noir
150 g de beurre
4 œufs
120 g de sucre
50 g de farine`,
    steps: `
Préchauffe le four à 180 °C.
Fais fondre le chocolat avec le beurre.
Fouette les œufs avec le sucre, ajoute le chocolat puis la farine.
Verse dans un moule beurré et enfourne 22 min : le centre doit rester tremblotant.`,
  },
  {
    title: "Gâteau au yaourt",
    dish: "dessert",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 35,
    servings: 8,
    tip: "Le pot de yaourt peut servir de mesure : 2 pots de sucre, 3 de farine, un demi d'huile.",
    ingredients: `
1 yaourt nature
200 g de sucre
180 g de farine
3 œufs
8 cl d'huile de tournesol
1 sachet de levure chimique
1 citron (zeste)`,
    steps: `
Préchauffe le four à 180 °C.
Vide le yaourt dans un saladier et garde le pot pour mesurer.
Ajoute le sucre, les œufs, puis la farine, la levure, l'huile et le zeste du citron.
Verse dans un moule beurré et enfourne 35 min.`,
  },
  {
    title: "Riz au lait à la vanille",
    dish: "dessert",
    difficulty: "easy",
    budget: 1,
    prep: 5,
    cook: 45,
    servings: 6,
    ingredients: `
150 g de riz rond
1 l de lait
80 g de sucre
1 gousse de vanille`,
    steps: `
Rince le riz et fais-le blanchir 2 min dans l'eau bouillante, puis égoutte-le.
Porte le lait à ébullition avec la vanille fendue et grattée.
Ajoute le riz et laisse cuire 40 min à feu très doux en remuant souvent.
Ajoute le sucre en fin de cuisson et laisse refroidir.`,
  },
  {
    title: "Cookies aux pépites de chocolat",
    dish: "snack",
    difficulty: "easy",
    budget: 1,
    prep: 15,
    cook: 10,
    servings: 12,
    tip: "Sors-les du four quand le centre semble encore pas assez cuit : ils durcissent en refroidissant.",
    ingredients: `
200 g de farine
120 g de beurre (mou)
100 g de cassonade
50 g de sucre
1 œuf
150 g de pépites de chocolat
½ c. à café de levure chimique
1 pincée de sel`,
    steps: `
Préchauffe le four à 180 °C.
Mélange le beurre mou avec la cassonade et le sucre, puis ajoute l'œuf.
Ajoute la farine, la levure et le sel, puis les pépites.
Forme des boules et dépose-les espacées sur une plaque.
Enfourne 10 min.`,
  },
  {
    title: "Pain perdu à la cannelle",
    dish: "breakfast",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 10,
    servings: 4,
    tip: "Le pain rassis de la veille est parfait : il boit le lait sans se défaire.",
    ingredients: `
8 tranches de pain de mie (rassis)
2 œufs
25 cl de lait
2 c. à soupe de sucre
1 c. à café de cannelle
30 g de beurre`,
    steps: `
Bats les œufs avec le lait, le sucre et la cannelle dans une assiette creuse.
Trempe rapidement chaque tranche des deux côtés.
Fais-les dorer dans le beurre mousseux 2 min de chaque côté.`,
  },
  {
    title: "Pancakes moelleux",
    dish: "breakfast",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 15,
    servings: 4,
    ingredients: `
250 g de farine
30 cl de lait
2 œufs
2 c. à soupe de sucre
1 sachet de levure chimique
30 g de beurre (fondu)
1 pincée de sel`,
    steps: `
Mélange la farine, la levure, le sucre et le sel.
Ajoute les œufs, puis le lait petit à petit et le beurre fondu. La pâte doit être épaisse.
Verse une petite louche dans une poêle chaude légèrement beurrée.
Retourne quand des bulles apparaissent à la surface, après environ 2 min, et laisse cuire 1 min de l'autre côté.`,
  },
  {
    title: "Granola maison aux noisettes",
    dish: "breakfast",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 25,
    servings: 8,
    ingredients: `
300 g de flocons d'avoine
80 g de noisettes
80 g d'amandes
4 c. à soupe de miel
4 c. à soupe d'huile de tournesol
80 g de raisins secs
1 c. à café de cannelle`,
    steps: `
Préchauffe le four à 160 °C.
Mélange les flocons, les fruits secs concassés et la cannelle.
Ajoute le miel et l'huile tiédis et mélange bien.
Étale sur une plaque et enfourne 25 min en remuant toutes les 10 minutes.
Ajoute les raisins secs une fois refroidi et conserve dans un bocal.`,
  },
  {
    title: "Houmous",
    dish: "snack",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 0,
    servings: 6,
    ingredients: `
400 g de pois chiches (cuits)
2 c. à soupe de tahini
1 citron
1 gousse d'ail
½ c. à café de cumin
4 c. à soupe d'huile d'olive
3 c. à soupe d'eau
sel à volonté`,
    steps: `
Égoutte les pois chiches en gardant un peu de leur liquide.
Mixe-les avec le tahini, le jus du citron, l'ail, le cumin et le sel.
Ajoute l'huile et l'eau petit à petit jusqu'à obtenir une texture bien lisse.
Sers avec un filet d'huile d'olive et une pincée de paprika.`,
  },
  {
    title: "Chocolat chaud épais",
    dish: "drink",
    difficulty: "easy",
    budget: 1,
    prep: 5,
    cook: 10,
    servings: 2,
    ingredients: `
50 cl de lait
80 g de chocolat noir
1 c. à soupe de cacao en poudre
1 c. à soupe de sucre
1 pincée de cannelle`,
    steps: `
Fais chauffer le lait avec le cacao, le sucre et la cannelle en fouettant.
Ajoute le chocolat haché hors du feu et fouette jusqu'à ce qu'il soit fondu.
Remets sur feu doux 3 min en fouettant : il épaissit en frémissant.`,
  },
  {
    title: "Smoothie banane, mangue et orange",
    dish: "drink",
    difficulty: "easy",
    budget: 1,
    prep: 10,
    cook: 0,
    servings: 2,
    ingredients: `
1 banane
1 mangue
*2 oranges (pressées)
20 cl de lait d'amande`,
    steps: `
Épluche la banane et la mangue et coupe-les en morceaux.
Mixe avec le jus des oranges et le lait d'amande jusqu'à ce que ce soit bien lisse.
Sers aussitôt, bien frais.`,
  },
];
