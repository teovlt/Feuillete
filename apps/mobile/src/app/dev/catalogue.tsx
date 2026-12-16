import { router } from "expo-router";
import { type ReactNode, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Splash } from "@/components/Splash";

import {
  AisleHeader,
  Avatar,
  AvatarGroup,
  BottomSheet,
  BrandBar,
  Button,
  Card,
  Checkbox,
  Chip,
  CoffeeStain,
  Dialog,
  EmptyState,
  FeedCard,
  Icon,
  ICON_NAMES,
  IconButton,
  IngredientRow,
  ListRow,
  Loader,
  Mark,
  NotebookPage,
  NotificationRow,
  PasswordField,
  Radio,
  Rating,
  RecipeCard,
  RecipeCardSkeleton,
  ScreenHeader,
  SearchField,
  SegmentedControl,
  ShoppingItemRow,
  StampButton,
  StampImpact,
  StepProgress,
  StepRow,
  Stepper,
  Switch,
  TabBar,
  Tag,
  TapedPhoto,
  Text,
  TextArea,
  TextField,
  Toast,
  ToastProvider,
  TopBar,
  UnderlineTabs,
  UnreadDot,
  useToast,
} from "@/components";
import {
  camille,
  draft,
  feedItem,
  fixtureNow,
  flammekueche,
  gratin,
  hugo,
  ingredients,
  lea,
  malik,
  notifications,
  quiche,
  shoppingItems,
  steps,
  veloute,
  vinaigrette,
} from "@/dev/fixtures";
import { type FollowState, PersonRow } from "@/components/PersonRow";
import { type ColorScheme, contrastRatio, type Palette, type Section, SECTION_LABELS, SECTIONS, ThemeProvider, useTheme } from "@/theme";

type SchemeChoice = "light" | "dark";

/**
 * Catalogue du design system (phase 5) : chaque composant et ses états, en jour et en « Carnet de nuit ».
 * Réservé au dev : dev/_layout.tsx renvoie à l'accueil en production. Ouvre feuillete://dev/catalogue.
 */
export default function Catalogue() {
  const system = useTheme().scheme;
  const [scheme, setScheme] = useState<SchemeChoice>(system);
  return (
    <ThemeProvider scheme={scheme}>
      <ToastProvider bottomOffset={24}>
        <NotebookPage section="carnet">
          <SafeAreaView className="flex-1" edges={["top", "left", "right"]}>
            <View className="gap-3 pb-3 pl-[18px] pr-6">
              <TopBar title="Catalogue" onLeft={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
              <SegmentedControl<SchemeChoice>
                label="Schéma de couleurs"
                options={[
                  { key: "light", label: "Jour" },
                  { key: "dark", label: "Carnet de nuit" },
                ]}
                value={scheme}
                onChange={setScheme}
              />
            </View>
            <ScrollView contentContainerClassName="gap-8 pb-16 pl-[18px] pr-6 pt-2">
              <Foundations scheme={scheme} />
              <BrandSection />
              <ButtonsSection />
              <FieldsSection />
              <SelectorsSection />
              <AvatarsSection />
              <CardsSection />
              <NavigationSection />
              <ListsSection />
              <OverlaysSection />
              <EmptySection />
              <TextureSection />
            </ScrollView>
          </SafeAreaView>
        </NotebookPage>
      </ToastProvider>
    </ThemeProvider>
  );
}

function Block({ title, children, note }: { title: string; children: ReactNode; note?: string }) {
  return (
    <View className="gap-3">
      <Text variant="title">{title}</Text>
      {note ? (
        <Text variant="bodySmall" tone="soft">
          {note}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

function Sub({ children }: { children: ReactNode }) {
  return (
    <Text variant="label" tone="soft" className="mt-2">
      {children}
    </Text>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <View className="flex-row flex-wrap items-center gap-3">{children}</View>;
}

/* ───────── Fondations ───────── */

const TEXT_PAIRS: [string, keyof Palette, keyof Palette][] = [
  ["Encre sur papier", "ink", "paper"],
  ["Encre douce sur papier", "inkSoft", "paper"],
  ["Encre douce sur carte", "inkSoft", "card"],
  ["Tomate sur papier", "tomato", "paper"],
  ["Tomate sur carte", "tomato", "card"],
  ["Texte sur tomate", "onTomato", "tomato"],
  ["Texte sur basilic", "onBasil", "basil"],
  ["Basilic sur carte", "basil", "card"],
];

function Foundations({ scheme }: { scheme: ColorScheme }) {
  const { colors } = useTheme();
  const swatches = (Object.keys(colors) as (keyof Palette)[]).filter((k) => colors[k].startsWith("#"));
  return (
    <Block title="Fondations" note={`Jetons de docs/design/tokens.json, schéma ${scheme === "light" ? "jour" : "nuit"}.`}>
      <Sub>Couleurs</Sub>
      <View className="flex-row flex-wrap gap-2">
        {swatches.map((k) => (
          <View key={k} className="w-[30%] gap-1">
            <View className="h-10 rounded-control border-[1.5px] border-ink" style={{ backgroundColor: colors[k] }} />
            <Text variant="caption">{k}</Text>
            <Text variant="caption" tone="soft">
              {colors[k]}
            </Text>
          </View>
        ))}
      </View>
      <Sub>Contrastes du texte (AA : 4,5 et plus)</Sub>
      <Card flat className="px-3.5 py-1">
        {TEXT_PAIRS.map(([label, fg, bg], i) => {
          const ratio = contrastRatio(colors[fg], colors[bg]);
          return (
            <ListRow
              key={label}
              label={label}
              value={`${ratio.toFixed(1).replace(".", ",")} ${ratio >= 4.5 ? "✓" : "✗"}`}
              last={i === TEXT_PAIRS.length - 1}
            />
          );
        })}
      </Card>
      <Sub>Typographie</Sub>
      <View className="gap-2">
        <Text variant="display">On mange quoi ?</Text>
        <Text variant="title">Mes courses</Text>
        <Text variant="cardTitle">Gratin de Mamie</Text>
        <Text variant="cookingStep">Fais fondre les poireaux.</Text>
        <Text variant="subtitle">Ingrédients pour 4</Text>
        <Text variant="body">Fais fondre les poireaux dans le beurre.</Text>
        <Text variant="bodySmall">par Léa · 128 l&apos;ont fait</Text>
        <Text variant="label">Crèmerie</Text>
        <Text variant="caption">il y a 2 h</Text>
        <Text variant="note">Mamie en met plus !</Text>
      </View>
      <Sub>Icônes</Sub>
      <View className="flex-row flex-wrap gap-3">
        {ICON_NAMES.map((name) => (
          <View key={name} className="w-14 items-center gap-1">
            <Icon name={name} />
            <Text variant="caption" tone="soft" numberOfLines={1}>
              {name}
            </Text>
          </View>
        ))}
      </View>
    </Block>
  );
}

/* ───────── Marque et tampon ───────── */

function BrandSection() {
  const [replay, setReplay] = useState(0);
  return (
    <Block title="Le tampon" note="Variantes autorisées par la DA, coup de tampon (320 ms), chargement, tache de café.">
      <Row>
        <Mark size={56} />
        <Mark size={56} variant="stamp" label="Je l'ai fait" />
        <View className="rounded-control bg-tomato p-1">
          <Mark size={56} variant="white" />
        </View>
        <Mark size={56} variant="mono" />
        <Mark size={24} />
      </Row>
      <Row>
        <StampImpact key={replay} size={104} />
        <View className="flex-1 gap-3">
          <Button label="Rejouer le coup de tampon" variant="secondary" size="sm" onPress={() => setReplay((n) => n + 1)} />
          <Row>
            <Loader />
            <Loader size={48} />
            <View className="rounded-control bg-tomato p-2">
              <Loader size={20} color="#FFFFFF" />
            </View>
          </Row>
        </View>
      </Row>
      {/* Écran de chargement au lancement (tampon animé), en réduit. */}
      <View className="h-[300px] overflow-hidden rounded-card border border-ink/15">
        <Splash />
      </View>
      <Row>
        <CoffeeStain />
        <Text variant="bodySmall" tone="soft" className="flex-1">
          Tache de café : sur une recette faite 5 fois ou plus, jamais sous du texte important.
        </Text>
      </Row>
    </Block>
  );
}

/* ───────── Boutons ───────── */

function ButtonsSection() {
  const [count, setCount] = useState(128);
  const [stamped, setStamped] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  return (
    <Block title="Boutons" note="Un seul bouton principal par écran. Appuie : l'ombre disparaît et le bouton s'enfonce.">
      <Sub>Principal</Sub>
      <Button
        label="Tamponner"
        loading={loading}
        onPress={() => {
          setLoading(true);
          setTimeout(() => setLoading(false), 1500);
        }}
      />
      <Button label="Tamponner" disabled />
      <Button label="Tamponner" loading />
      <Button label="Je l'ai fait" leading={<Mark size={26} variant="white" label={null} />} />
      <Sub>Secondaire, discret, danger</Sub>
      <Button label="Enregistrer" variant="secondary" icon="bookmark" />
      <Button label="Enregistrer" variant="secondary" disabled />
      <Button label="Enregistrer" variant="secondary" loading />
      <Button label="Tout voir" variant="ghost" />
      <Button label="Supprimer" variant="danger" icon="trash" />
      <Row>
        <Button label="Petit" size="sm" />
        <Button label="Petit" size="sm" variant="secondary" />
      </Row>
      <Sub>Icônes</Sub>
      <Row>
        <IconButton icon="bookmark" label="Enregistrer" active={saved} onPress={() => setSaved((s) => !s)} />
        <IconButton icon="share" label="Partager" />
        <IconButton icon="bell" label="Notifications" badge={3} />
        <IconButton icon="more" label="Plus d'actions" variant="plain" />
        <IconButton icon="plus" label="Créer une recette" variant="ink" />
        <IconButton icon="heart" label="Coup de cœur" active />
        <IconButton icon="trash" label="Supprimer" disabled />
      </Row>
      <Sub>Tamponner</Sub>
      <Row>
        <StampButton
          count={count}
          stamped={stamped}
          onPress={() => {
            setStamped((s) => !s);
            setCount((c) => (stamped ? c - 1 : c + 1));
          }}
        />
        <StampButton count={129} stamped />
        <StampButton count={0} stamped={false} disabled />
      </Row>
    </Block>
  );
}

/* ───────── Champs ───────── */

function FieldsSection() {
  const [title, setTitle] = useState("Tarte aux pommes");
  const [search, setSearch] = useState("poireaux");
  const [tip, setTip] = useState("");
  const [servings, setServings] = useState(4);
  const [password, setPassword] = useState("feuillete");
  return (
    <Block title="Champs">
      <TextField label="Titre" value={title} onChangeText={setTitle} />
      <TextField label="Temps" value="90 heures" error="C'est long, tu voulais dire 90 minutes ?" />
      <TextField label="Ville" placeholder="facultatif" hint="Visible sur ton profil." />
      <TextField label="Pseudo" value="lea.cuisine" editable={false} />
      <PasswordField label="Mot de passe" value={password} onChangeText={setPassword} />
      <SearchField value={search} onChangeText={setSearch} />
      <TextArea label="Ton astuce" handwritten placeholder="une note dans la marge…" value={tip} onChangeText={setTip} maxLength={280} />
      <TextArea label="Ton avis" placeholder="Trop bonne ! J'ai mis un peu moins de sucre…" />
      <Sub>Compteur</Sub>
      <Stepper label="Portions" value={servings} onChange={setServings} min={1} max={12} format={(v) => `${v} pers.`} />
    </Block>
  );
}

/* ───────── Sélecteurs ───────── */

function SelectorsSection() {
  const [chips, setChips] = useState<Record<string, boolean>>({ vege: false, rapide: true, saison: false });
  const [fridge, setFridge] = useState(["Poireaux", "Lardons", "Crème"]);
  const [checks, setChecks] = useState({ a: false, b: true });
  const [visibility, setVisibility] = useState("public");
  const [notif, setNotif] = useState(true);
  const [night, setNight] = useState(false);
  const [rating, setRating] = useState<number | null>(4);
  const toggle = (k: string) => setChips((c) => ({ ...c, [k]: !c[k] }));
  return (
    <Block title="Sélecteurs">
      <Sub>Puces de filtre</Sub>
      <Row>
        <Chip label="Végé" selected={chips.vege} onPress={() => toggle("vege")} />
        <Chip label="Rapide" selected={chips.rapide} onPress={() => toggle("rapide")} />
        <Chip label="30 min" icon="clock" />
        <Chip label="De saison" icon="leaf" tone="basil" selected={chips.saison} onPress={() => toggle("saison")} />
        <Chip label="Indisponible" disabled />
      </Row>
      <Sub>Puces retirables (frigo)</Sub>
      <Row>
        {fridge.map((f) => (
          <Chip key={f} label={f} onRemove={() => setFridge((list) => list.filter((x) => x !== f))} />
        ))}
        {fridge.length === 0 ? (
          <Button label="Remettre" variant="ghost" size="sm" onPress={() => setFridge(["Poireaux", "Lardons", "Crème"])} />
        ) : null}
      </Row>
      <Sub>Étiquettes</Sub>
      <Row>
        <Tag label="Tu as tout" variant="success" />
        <Tag label="Il manque 1" variant="warning" />
        <Tag label="Nouveau" variant="new" />
        <Tag label="Végé" />
        <Tag label="De saison" variant="seasonal" icon="leaf" />
        <UnreadDot />
      </Row>
      <Sub>Cases, radios, interrupteurs</Sub>
      <Checkbox label="Prévenir Léa que je l'ai faite" checked={checks.a} onChange={(a) => setChecks((c) => ({ ...c, a }))} />
      <Checkbox label="Pour la pâte (en partie)" checked={false} indeterminate onChange={() => undefined} />
      <Checkbox label="Cochée" checked={checks.b} onChange={(b) => setChecks((c) => ({ ...c, b }))} />
      <Checkbox label="Désactivée" checked={false} disabled onChange={() => undefined} />
      {[
        ["public", "Publique"],
        ["followers", "Mes abonnés"],
        ["private", "Juste moi"],
      ].map(([k, label]) => (
        <Radio key={k} label={label!} selected={visibility === k} onSelect={() => setVisibility(k!)} />
      ))}
      <Card flat className="px-3.5 py-1">
        <ListRow label="Notifications" icon="bell" right={<Switch label="Notifications" value={notif} onValueChange={setNotif} />} />
        <ListRow label="Carnet de nuit" icon="moon" right={<Switch label="Carnet de nuit" value={night} onValueChange={setNight} />} />
        <ListRow
          label="Désactivé"
          icon="flag"
          right={<Switch label="Désactivé" value={false} disabled onValueChange={() => undefined} />}
          last
        />
      </Card>
      <Sub>Note</Sub>
      <Rating value={rating} onChange={setRating} />
      <Row>
        <Rating value={4.6} />
        <Rating value={null} />
      </Row>
    </Block>
  );
}

/* ───────── Avatars ───────── */

function AvatarsSection() {
  return (
    <Block title="Avatars">
      <Row>
        <Avatar user={lea} size={56} label="Léa Martin" />
        <Avatar user={hugo} size={40} />
        <Avatar user={camille} size={28} />
        <Avatar user={malik} size={44} cookedToday label="Malik a cuisiné aujourd'hui" />
        <AvatarGroup users={[hugo, camille, malik, lea, ...Array.from({ length: 8 }, (_, i) => ({ ...lea, id: `x${i}` }))]} />
      </Row>
    </Block>
  );
}

/* ───────── Cartes ───────── */

function CardsSection() {
  return (
    <Block title="Cartes recette" note="Elles prennent le type RecipeCard de l'API tel quel.">
      <Sub>Grande · accueil, recherche</Sub>
      <RecipeCard recipe={gratin} stamped onPress={() => undefined} />
      <Sub>Ligne · résultats du frigo, carnets</Sub>
      <RecipeCard recipe={quiche} variant="list" badge={<Tag label="Tu as tout" variant="success" />} onPress={() => undefined} />
      <RecipeCard
        recipe={flammekueche}
        variant="list"
        badge={<Tag label="Il manque : pâte à pain" variant="warning" />}
        onPress={() => undefined}
      />
      <RecipeCard recipe={draft} variant="list" onPress={() => undefined} />
      <Sub>Mini · carrousels</Sub>
      <View className="flex-row gap-3">
        <View className="flex-1">
          <RecipeCard recipe={veloute} variant="mini" onPress={() => undefined} />
        </View>
        <View className="flex-1">
          <RecipeCard recipe={vinaigrette} variant="mini" onPress={() => undefined} />
        </View>
      </View>
      <Sub>Chargement</Sub>
      <RecipeCardSkeleton />
      <RecipeCardSkeleton variant="large" />
      <Sub>Fil · amis</Sub>
      <FeedCard item={feedItem} now={fixtureNow} onPress={() => undefined} />
      <Sub>Photo scotchée</Sub>
      <View className="px-4">
        <TapedPhoto uri={null} height={160} rotate={2} />
      </View>
    </Block>
  );
}

/* ───────── Navigation ───────── */

function NavigationSection() {
  const [tab, setTab] = useState("home");
  const [profileTab, setProfileTab] = useState<"mine" | "stamped" | "saved">("mine");
  const [home, setHome] = useState<"foryou" | "friends">("foryou");
  return (
    <Block title="Navigation">
      <Sub>Barre du haut · la marque seule à gauche</Sub>
      <BrandBar right={<IconButton icon="bell" label="Notifications" badge={3} />} />
      <Sub>Barre du haut · retour, titre, action</Sub>
      <TopBar title="Mes courses" right={<IconButton icon="share" label="Partager la liste" />} />
      <TopBar title="Mode cuisine" left="close" />
      <Sub>En-tête de page</Sub>
      <ScreenHeader note="Bonsoir Léa," title="On mange quoi ce soir ?" />
      <Sub>Barre d&apos;onglets · point tomate sous l&apos;actif</Sub>
      <View className="overflow-hidden rounded-card border-[1.5px] border-ink">
        <TabBar
          active={tab}
          onSelect={setTab}
          items={[
            { key: "home", label: "Accueil", icon: "home" },
            { key: "search", label: "Rechercher", icon: "search" },
            { key: "create", label: "Créer", icon: "plus" },
            { key: "shopping", label: "Courses", icon: "list" },
            { key: "profile", label: "Profil", icon: "user" },
          ]}
        />
      </View>
      <Sub>Onglets soulignés</Sub>
      <UnderlineTabs
        label="Mon profil"
        value={profileTab}
        onChange={setProfileTab}
        options={[
          { key: "mine", label: "Mon carnet" },
          { key: "stamped", label: "Tamponnées" },
          { key: "saved", label: "Favoris" },
        ]}
      />
      <Sub>Sélecteur segmenté</Sub>
      <SegmentedControl
        label="Accueil"
        value={home}
        onChange={setHome}
        options={[
          { key: "foryou", label: "Pour toi" },
          { key: "friends", label: "Amis" },
        ]}
      />
      <Sub>Progression des étapes</Sub>
      <StepProgress current={3} total={6} />
    </Block>
  );
}

/* ───────── Listes ───────── */

function ListsSection() {
  const [items, setItems] = useState(shoppingItems);
  const [follows, setFollows] = useState<Record<string, FollowState>>({ [camille.id]: "accepted", [malik.id]: "pending" });
  const toggleFollow = (id: string) => setFollows((f) => ({ ...f, [id]: (f[id] ?? "none") === "none" ? "accepted" : "none" }));
  const aisles = [...new Set(items.map((i) => i.aisle))];
  return (
    <Block title="Listes">
      <Sub>Liste de courses</Sub>
      <Card className="px-3.5 py-2">
        {aisles.map((aisle) => (
          <View key={aisle}>
            <AisleHeader aisle={aisle} />
            {items
              .filter((i) => i.aisle === aisle)
              .map((item) => (
                <ShoppingItemRow
                  key={item.id}
                  item={item}
                  showSources
                  onToggle={(it, checked) => setItems((list) => list.map((x) => (x.id === it.id ? { ...x, checked } : x)))}
                />
              ))}
          </View>
        ))}
      </Card>
      <Sub>Ingrédients</Sub>
      <View>
        {ingredients.map((i) => (
          <IngredientRow key={i.id} ingredient={i} />
        ))}
      </View>
      <Sub>Étapes avec minuteur</Sub>
      <View>
        {steps.map((s, i) => (
          <StepRow key={s.id} step={s} index={i + 1} total={steps.length} />
        ))}
      </View>
      <Sub>Étape en mode cuisine</Sub>
      <StepRow step={steps[0]!} index={1} total={steps.length} variant="cooking" />
      <Sub>Notifications</Sub>
      <View className="gap-1">
        {notifications.map((n) => (
          <NotificationRow key={n.id} notification={n} now={fixtureNow} onPress={() => undefined} />
        ))}
        {notifications[0] ? (
          <NotificationRow
            notification={{
              ...notifications[0],
              text: "Léa Martin, Malik Tazi et Hugo Bernard ont tamponné ta recette Gratin de poireaux",
            }}
            actors={[lea, malik, hugo]}
            now={fixtureNow}
            onPress={() => undefined}
          />
        ) : null}
      </View>
      <Sub>Personnes à suivre</Sub>
      <View>
        {[hugo, camille, malik].map((u, i) => (
          <PersonRow
            key={u.id}
            person={{ ...u, bio: i === 0 ? "Étudiant, budget serré" : null, following: "none" }}
            following={follows[u.id] ?? "none"}
            onToggleFollow={() => toggleFollow(u.id)}
          />
        ))}
      </View>
      <Sub>Réglages</Sub>
      <Card flat className="px-3.5 py-1">
        <ListRow label="Carnet de nuit" icon="moon" value="Auto" onPress={() => undefined} />
        <ListRow label="Utilisateurs bloqués" icon="users" onPress={() => undefined} />
        <ListRow label="Supprimer mon compte" icon="trash" danger onPress={() => undefined} last />
      </Card>
    </Block>
  );
}

/* ───────── Feuilles, dialogues, toasts ───────── */

function OverlaysSection() {
  const toast = useToast();
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [servings, setServings] = useState(4);
  return (
    <Block title="Feuilles et messages">
      <Button label="Ouvrir la feuille « Ajouter aux courses »" variant="secondary" onPress={() => setSheet(true)} />
      <Button label="Ouvrir le dialogue de suppression" variant="danger" icon="trash" onPress={() => setDialog(true)} />
      <BottomSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title="Ajouter aux courses"
        footer={
          <Button
            label="Ajouter 4 ingrédients"
            onPress={() => {
              setSheet(false);
              toast.show({ message: "4 ingrédients ajoutés aux courses", variant: "info", actionLabel: "Annuler" });
            }}
          />
        }
      >
        <Stepper label="Portions" value={servings} onChange={setServings} format={(v) => `${v} pers.`} />
        {ingredients.map((i) => (
          <Checkbox key={i.id} label={i.name} checked onChange={() => undefined} />
        ))}
      </BottomSheet>
      <Dialog
        visible={dialog}
        title="Supprimer cette recette ?"
        message="Les tampons et les commentaires associés seront supprimés aussi. C'est définitif."
        confirmLabel="Supprimer"
        destructive
        onConfirm={() => setDialog(false)}
        onCancel={() => setDialog(false)}
      />
      <Sub>Déclencher un toast</Sub>
      <Row>
        <Button
          label="Succès"
          size="sm"
          variant="secondary"
          onPress={() => toast.show({ message: "Recette tamponnée !", detail: "Léa est prévenue.", variant: "success" })}
        />
        <Button label="Info" size="sm" variant="secondary" onPress={() => toast.show({ message: "Enregistrée dans ton carnet" })} />
        <Button
          label="Hors ligne"
          size="sm"
          variant="secondary"
          onPress={() =>
            toast.show({
              message: "Pas de réseau.",
              detail: "Tes recettes restent lisibles, on synchronise dès que ça revient.",
              variant: "offline",
            })
          }
        />
        <Button
          label="Erreur"
          size="sm"
          variant="secondary"
          onPress={() => toast.show({ message: "Oups, ça n'a pas marché.", variant: "error", actionLabel: "Réessayer" })}
        />
      </Row>
      <Sub>Aperçu des toasts</Sub>
      <Toast message="Recette tamponnée !" detail="Léa est prévenue." variant="success" />
      <Toast message="6 ingrédients ajoutés aux courses" actionLabel="Annuler" />
      <Toast message="Pas de réseau." detail="Tes recettes restent lisibles." variant="offline" onDismiss={() => undefined} />
    </Block>
  );
}

/* ───────── États vides ───────── */

function EmptySection() {
  return (
    <Block title="États vides">
      <Card>
        <EmptyState
          title="Ton carnet est vide"
          note="ta première recette t'attend"
          actionLabel="Ajouter une recette"
          onAction={() => undefined}
        />
      </Card>
      <Card>
        <EmptyState
          kind="search"
          title="Rien avec « citronnelle »"
          note="essaie un autre mot, ou demande à tes amis"
          actionLabel="Effacer la recherche"
          onAction={() => undefined}
        />
      </Card>
      <Card>
        <EmptyState
          kind="offline"
          title="Hors ligne"
          note="tes recettes enregistrées restent là"
          actionLabel="Réessayer"
          onAction={() => undefined}
        />
      </Card>
      <Card>
        <EmptyState kind="error" title="Oups, la page n'a pas chargé" actionLabel="Réessayer" onAction={() => undefined} />
      </Card>
    </Block>
  );
}

/* ───────── Texture ───────── */

function TextureSection() {
  const [section, setSection] = useState<Section>("recettes");
  return (
    <Block title="Fond carnet" note="Quadrillage 16 px, trous de reliure, marge tomate, intercalaires au bord droit, tache de café.">
      <SegmentedControl
        label="Section"
        value={section}
        onChange={setSection}
        options={SECTIONS.map((s) => ({ key: s, label: SECTION_LABELS[s] }))}
      />
      <View className="h-[300px] overflow-hidden rounded-card border-[1.5px] border-ink">
        <NotebookPage section={section} coffeeStain={section === "recettes"}>
          <View className="gap-3 pl-[18px] pr-6 pt-[140px]">
            <Text variant="note">→ Mamie en met toujours un peu plus !</Text>
          </View>
        </NotebookPage>
      </View>
    </Block>
  );
}
