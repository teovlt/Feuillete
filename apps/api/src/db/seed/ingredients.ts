import { type Aisle, type Allergen } from "@feuillete/shared";

/**
 * Référentiel d'ingrédients : nom | pluriel | rayon | mois de saison | allergènes | viande.
 * Mois : « 9-4 » = de septembre à avril (le calendrier boucle), vide = toute l'année.
 * La saison suit le calendrier des fruits et légumes de France métropolitaine.
 * « viande » marque ce qui empêche une recette d'être végétarienne sans être au rayon boucherie (bouillon de bœuf, gélatine).
 */
const TABLE = `
abricot|abricots|produce|6-8||
ail||produce|||
aneth||produce|5-9||
artichaut|artichauts|produce|5-9||
asperge|asperges|produce|4-6||
aubergine|aubergines|produce|6-9||
avocat|avocats|produce|||
banane|bananes|produce|||
basilic||produce|5-9||
betterave|betteraves|produce|7-3||
blette|blettes|produce|6-11||
brocoli|brocolis|produce|6-11||
butternut|butternuts|produce|9-2||
carotte|carottes|produce|||
céleri-rave||produce|9-3|celery|
céleri branche||produce|6-11|celery|
cerise|cerises|produce|5-7||
champignon|champignons|produce|||
champignon de Paris|champignons de Paris|produce|||
chou blanc||produce|9-3||
chou rouge||produce|9-3||
chou-fleur|choux-fleurs|produce|9-4||
chou kale||produce|10-3||
chou de Bruxelles|choux de Bruxelles|produce|10-2||
ciboulette||produce|3-10||
citron|citrons|produce|11-4||
citron vert|citrons verts|produce|||
clémentine|clémentines|produce|11-2||
concombre|concombres|produce|5-9||
coriandre||produce|||
courge|courges|produce|9-2||
courgette|courgettes|produce|6-9||
échalote|échalotes|produce|||
endive|endives|produce|10-4||
épinard|épinards|produce|3-5,9-11||
fenouil||produce|6-11||
figue|figues|produce|8-10||
fraise|fraises|produce|5-7||
framboise|framboises|produce|6-9||
gingembre||produce|||
haricot vert|haricots verts|produce|6-9||
kiwi|kiwis|produce|11-4||
laitue|laitues|produce|4-10||
mâche||produce|10-3||
mangue|mangues|produce|||
melon|melons|produce|6-9||
menthe||produce|5-9||
myrtille|myrtilles|produce|7-9||
navet|navets|produce|10-3||
nectarine|nectarines|produce|6-9||
oignon|oignons|produce|||
oignon rouge|oignons rouges|produce|||
orange|oranges|produce|12-4||
pamplemousse|pamplemousses|produce|12-4||
panais||produce|10-3||
patate douce|patates douces|produce|||
pêche|pêches|produce|6-9||
persil||produce|||
petits pois||produce|5-7||
poire|poires|produce|8-2||
poireau|poireaux|produce|9-4||
poivron|poivrons|produce|6-10||
pomme|pommes|produce|8-4||
pomme de terre|pommes de terre|produce|||
potimarron|potimarrons|produce|9-2||
potiron|potirons|produce|9-1||
prune|prunes|produce|7-9||
radis||produce|4-7||
raisin|raisins|produce|8-10||
rhubarbe||produce|4-6||
romarin||produce|||
roquette||produce|4-10||
thym||produce|||
tomate|tomates|produce|6-9||
tomate cerise|tomates cerises|produce|6-9||
topinambour|topinambours|produce|10-3||
agneau||butcher|||
blanc de poulet|blancs de poulet|butcher|||
bœuf||butcher|||
bœuf haché||butcher|||
chorizo||butcher|||
cuisse de poulet|cuisses de poulet|butcher|||
échine de porc||butcher|||
jambon||butcher|||
lardons||butcher|||
magret de canard|magrets de canard|butcher|||
poulet|poulets|butcher|||
saucisse|saucisses|butcher|||
veau||butcher|||
anchois||fishmonger||fish|
cabillaud||fishmonger||fish|
crevette|crevettes|fishmonger||crustaceans|
moule|moules|fishmonger||molluscs|
saumon||fishmonger||fish|
saumon fumé||fishmonger||fish|
thon||fishmonger||fish|
beurre||dairy||milk|
beurre demi-sel||dairy||milk|
comté||dairy||milk|
crème fraîche||dairy||milk|
crème liquide||dairy||milk|
feta||dairy||milk|
fromage blanc||dairy||milk|
fromage de chèvre||dairy||milk|
gruyère râpé||dairy||milk|
lait||dairy||milk|
mascarpone||dairy||milk|
mozzarella||dairy||milk|
œuf|œufs|dairy||eggs|
parmesan||dairy||milk|
pâte brisée|pâtes brisées|dairy||gluten,milk|
pâte feuilletée|pâtes feuilletées|dairy||gluten,milk|
reblochon||dairy||milk|
ricotta||dairy||milk|
roquefort||dairy||milk|
tofu||dairy||soy|
yaourt nature|yaourts nature|dairy||milk|
anchois à l'huile||savory_grocery||fish|
bouillon de bœuf||savory_grocery||celery|viande
bouillon de légumes||savory_grocery||celery|
bouillon de volaille||savory_grocery||celery|viande
câpres||savory_grocery|||
chapelure||savory_grocery||gluten|
concentré de tomate||savory_grocery|||
coulis de tomate||savory_grocery|||
cumin||savory_grocery|||
curcuma||savory_grocery|||
curry||savory_grocery|||
graines de courge||savory_grocery|||
graines de sésame||savory_grocery||sesame|
haricots rouges||savory_grocery|||
herbes de Provence||savory_grocery|||
huile||savory_grocery|||
huile d'olive||savory_grocery|||
huile de tournesol||savory_grocery|||
lait de coco||savory_grocery|||
lasagnes||savory_grocery||gluten|
laurier||savory_grocery|||
lentilles corail||savory_grocery|||
lentilles vertes||savory_grocery|||
maïs||savory_grocery|||
moutarde||savory_grocery||mustard|
muscade||savory_grocery|||
noix de cajou||savory_grocery||nuts|
nouilles de riz||savory_grocery|||
olives noires||savory_grocery|||
paprika||savory_grocery|||
pâtes||savory_grocery||gluten|
piment d'Espelette||savory_grocery|||
pignons de pin||savory_grocery|||
pois chiches||savory_grocery|||
poivre||savory_grocery|||
quinoa||savory_grocery|||
riz||savory_grocery|||
riz arborio||savory_grocery|||
riz rond||savory_grocery|||
sauce soja||savory_grocery||soy,gluten|
sel||savory_grocery|||
semoule||savory_grocery||gluten|
spaghetti||savory_grocery||gluten|
tahini||savory_grocery||sesame|
thon au naturel||savory_grocery||fish|
tomates pelées||savory_grocery|||
vinaigre balsamique||savory_grocery||sulphites|
vinaigre de vin||savory_grocery||sulphites|
amande|amandes|sweet_grocery||nuts|
cacao en poudre||sweet_grocery|||
cannelle||sweet_grocery|||
cassonade||sweet_grocery|||
chocolat au lait||sweet_grocery||milk|
chocolat noir||sweet_grocery|||
extrait de vanille||sweet_grocery|||
farine||sweet_grocery||gluten|
fécule de maïs||sweet_grocery|||
flocons d'avoine||sweet_grocery||gluten|
gélatine||sweet_grocery|||viande
levure boulangère||sweet_grocery|||
levure chimique||sweet_grocery|||
miel||sweet_grocery|||
noisette|noisettes|sweet_grocery||nuts|
noix||sweet_grocery||nuts|
noix de coco râpée||sweet_grocery|||
pépites de chocolat||sweet_grocery||milk|
poudre d'amande||sweet_grocery||nuts|
raisins secs||sweet_grocery|||
sirop d'érable||sweet_grocery|||
sucre||sweet_grocery|||
sucre glace||sweet_grocery|||
sucre roux||sweet_grocery|||
sucre vanillé||sweet_grocery|||
vanille||sweet_grocery|||
baguette|baguettes|bakery||gluten|
pain de campagne||bakery||gluten|
pain de mie||bakery||gluten|
tortilla|tortillas|bakery||gluten|
glace à la vanille||frozen||milk,eggs|
bière||drinks||gluten|
cidre||drinks||sulphites|
eau||drinks|||
lait d'amande||drinks||nuts|
vin blanc||drinks||sulphites|
vin rouge||drinks||sulphites|
`;

export type SeedIngredient = {
  name: string;
  plural: string | null;
  aisle: Aisle;
  seasonMonths: number[];
  allergens: Allergen[];
  meat: boolean;
};

export function parseMonths(spec: string): number[] {
  if (!spec) return [];
  const months = new Set<number>();
  for (const part of spec.split(",")) {
    const [a, b] = part.split("-").map(Number);
    if (!a) continue;
    const end = b ?? a;
    for (let m = a; ; m = (m % 12) + 1) {
      months.add(m);
      if (m === end) break;
    }
  }
  return [...months].sort((x, y) => x - y);
}

export const INGREDIENTS: SeedIngredient[] = TABLE.trim()
  .split("\n")
  .map((line) => {
    const [name, plural, aisle, months, allergens, meat] = line.split("|");
    return {
      name: name!,
      plural: plural || null,
      aisle: aisle as Aisle,
      seasonMonths: parseMonths(months ?? ""),
      allergens: (allergens ? allergens.split(",") : []) as Allergen[],
      meat: meat === "viande",
    };
  });
