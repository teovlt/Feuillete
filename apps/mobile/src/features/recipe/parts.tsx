import {
  ALLERGEN_LABELS,
  type Allergen,
  DIET_LABELS,
  type Diet,
  DIFFICULTY_LABELS,
  DISH_TYPE_LABELS,
  type RecipeDetail,
  type Stamp,
} from "@feuillete/shared";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { Tag } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { Icon, type IconName } from "@/components/Icon";
import { IngredientRow } from "@/components/Rows";
import { Rating } from "@/components/Selection";
import { Text } from "@/components/Text";
import { openProfile } from "@/features/profile/parts";
import { ApiError, isOfflineError } from "@/lib/api";
import {
  BUDGET_LABELS,
  formatBudget,
  formatDuration,
  formatRating,
  formatSeason,
  plural,
  relativeTime,
  spokenDuration,
} from "@/lib/format";
import { useTheme } from "@/theme";

import { groupIngredients, type Ingredient } from "./ingredients";

/** Revient à l'écran précédent, ou à l'accueil si la fiche a été ouverte par un lien. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

function Fact({ icon, label, spoken }: { icon?: IconName; label: string; spoken?: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={spoken ?? label}
      className="min-h-8 flex-row items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-card px-3"
    >
      {icon ? <Icon name={icon} size={14} color={colors.ink} /> : null}
      <Text variant="bodySmall" className="font-medium">
        {label}
      </Text>
    </View>
  );
}

/** Temps, difficulté, budget, type de plat ; puis régimes, saison et allergènes. */
export function RecipeFacts({ recipe }: { recipe: RecipeDetail }) {
  const season = formatSeason(recipe.seasonMonths);
  const detail = [
    recipe.prepMinutes ? `préparation ${formatDuration(recipe.prepMinutes)}` : null,
    recipe.cookMinutes ? `cuisson ${formatDuration(recipe.cookMinutes)}` : null,
  ].filter(Boolean);
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        <Fact icon="clock" label={formatDuration(recipe.totalMinutes)} spoken={`Temps total : ${spokenDuration(recipe.totalMinutes)}`} />
        <Fact label={DIFFICULTY_LABELS[recipe.difficulty]} spoken={`Difficulté : ${DIFFICULTY_LABELS[recipe.difficulty]}`} />
        <Fact label={formatBudget(recipe.budget)} spoken={`Budget : ${BUDGET_LABELS[recipe.budget] ?? formatBudget(recipe.budget)}`} />
        <Fact label={DISH_TYPE_LABELS[recipe.dishType]} />
      </View>
      {detail.length ? (
        <Text variant="bodySmall" tone="soft">
          {detail.join(" · ")}
        </Text>
      ) : null}
      {recipe.diets.length || recipe.seasonal || season ? (
        <View className="flex-row flex-wrap items-center gap-2">
          {recipe.seasonal ? <Tag label="De saison" variant="seasonal" icon="leaf" /> : null}
          {recipe.diets.map((d) => (
            <Tag key={d} label={DIET_LABELS[d as Diet] ?? d} variant="success" />
          ))}
          {season ? (
            <Text variant="bodySmall" tone="soft">
              Saison : {season}
            </Text>
          ) : null}
        </View>
      ) : null}
      {recipe.allergens.length ? (
        <Text variant="bodySmall">
          <Text variant="bodySmall" className="font-semibold">
            Allergènes :{" "}
          </Text>
          {recipe.allergens.map((a) => ALLERGEN_LABELS[a as Allergen] ?? a).join(", ")}
        </Text>
      ) : null}
    </View>
  );
}

const FOLLOW_LABEL = { none: "Suivre", pending: "Demandé", accepted: "Abonné" } as const;

/** L'auteur, ce que la recette a « prouvé » (tampons, note), et le bouton d'abonnement. */
export function AuthorRow({
  recipe,
  onToggleFollow,
  followBusy,
}: {
  recipe: RecipeDetail;
  onToggleFollow: () => void;
  followBusy: boolean;
}) {
  const { author, viewer } = recipe;
  const following = viewer.followingAuthor;
  const canFollow = !viewer.isAuthor && Boolean(author.username);
  const cooked = recipe.stampersCount
    ? plural(recipe.stampersCount, "personne l'a faite", "personnes l'ont faite")
    : "Personne ne l'a encore faite";
  // L'auteur ouvre son profil (lot 5) ; ma propre recette ouvre l'onglet Profil.
  const openAuthor = () => (viewer.isAuthor ? router.navigate("/profile") : openProfile(author.username));
  return (
    <View className="flex-row items-center gap-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={viewer.isAuthor ? "Voir mon profil" : `Voir le profil de ${author.name}`}
        onPress={openAuthor}
        disabled={!viewer.isAuthor && !author.username}
        hitSlop={4}
        className="rounded-full"
      >
        <Avatar user={author} size={40} />
      </Pressable>
      <View className="flex-1">
        <Text
          variant="bodySmall"
          numberOfLines={1}
          onPress={openAuthor}
          accessibilityRole="link"
          accessibilityLabel={viewer.isAuthor ? "par toi" : `par ${author.name}, voir son profil`}
        >
          par{" "}
          <Text variant="bodySmall" className="font-semibold">
            {viewer.isAuthor ? "toi" : author.name}
          </Text>
        </Text>
        <View className="flex-row flex-wrap items-center gap-x-2">
          <Text variant="bodySmall" tone="soft">
            {cooked}
          </Text>
          {recipe.ratingAvg !== null ? (
            <View className="flex-row items-center gap-1">
              <Rating value={recipe.ratingAvg} size={12} />
              <Text variant="caption" tone="soft">
                {formatRating(recipe.ratingAvg)} ({recipe.ratingCount})
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      {canFollow ? (
        <Button
          label={FOLLOW_LABEL[following]}
          accessibilityLabel={
            following === "none" ? `Suivre ${author.name}` : `${FOLLOW_LABEL[following]} à ${author.name}, appuie pour annuler`
          }
          variant={following === "none" ? "secondary" : "ghost"}
          icon={following === "accepted" ? "check" : undefined}
          size="sm"
          loading={followBusy}
          onPress={onToggleFollow}
        />
      ) : null}
    </View>
  );
}

/** Ingrédients par groupe (« Pour la pâte »), quantités déjà ajustées aux portions choisies. */
export function IngredientList({ ingredients }: { ingredients: Ingredient[] }) {
  return (
    <View className="gap-3">
      {groupIngredients(ingredients).map((g) => (
        <View key={g.label ?? "_"}>
          {g.label ? (
            <Text variant="label" tone="soft" accessibilityRole="header" className="pb-1">
              {g.label}
            </Text>
          ) : null}
          {g.items.map((i) => (
            <IngredientRow key={i.id} ingredient={i} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** Bandeau d'état : brouillon, ou recette masquée par la modération (seul l'auteur la voit encore). */
export function StatusBanner({ recipe }: { recipe: RecipeDetail }) {
  const { colors } = useTheme();
  const message = recipe.hidden
    ? "Cette recette est masquée après des signalements, le temps qu'on vérifie. Toi seul la vois."
    : recipe.status === "draft"
      ? "Brouillon : toi seul le vois. Publie-le pour qu'on puisse le tamponner."
      : null;
  if (!message) return null;
  return (
    <View accessibilityRole="alert" className="flex-row items-start gap-2.5 rounded-card border-[1.5px] border-tomato bg-card p-3">
      <Icon name={recipe.hidden ? "eyeoff" : "edit"} size={18} color={colors.tomato} />
      <Text variant="bodySmall" className="flex-1">
        {message}
      </Text>
    </View>
  );
}

/** Un « Je l'ai fait » d'une autre personne : qui, quand, sa note et son mot. */
export function StampReview({ stamp, now }: { stamp: Stamp; now?: Date }) {
  return (
    <View className="flex-row gap-3 border-b-[1.5px] border-dashed border-grid py-2.5">
      <Avatar user={stamp.user} size={32} />
      <View className="flex-1 gap-0.5">
        <View className="flex-row flex-wrap items-center gap-x-2">
          <Text variant="bodySmall" className="font-semibold">
            {stamp.user.name}
          </Text>
          <Text variant="caption" tone="soft">
            {relativeTime(stamp.createdAt, now)}
          </Text>
        </View>
        {stamp.rating !== null ? <Rating value={stamp.rating} size={12} /> : null}
        {stamp.comment ? <Text variant="bodySmall">{stamp.comment}</Text> : null}
        {stamp.tip ? (
          <Text variant="bodySmall" tone="soft">
            Astuce : {stamp.tip}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** La fiche n'a pas pu être chargée : hors ligne, introuvable ou privée (le serveur ne dit pas laquelle), ou erreur. */
export function RecipeLoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (isOfflineError(error)) {
    return (
      <EmptyState
        kind="offline"
        title="Pas de réseau"
        note="la recette s'affichera dès que tu seras connecté"
        actionLabel="Réessayer"
        onAction={onRetry}
      />
    );
  }
  // 404 : la recette n'existe plus, ou elle est privée / réservée aux abonnés. 400 : lien abîmé.
  if (error instanceof ApiError && (error.status === 404 || error.status === 400 || error.status === 403)) {
    return (
      <EmptyState
        kind="search"
        title="Recette introuvable"
        note="elle a peut-être été supprimée, ou elle est privée"
        actionLabel="Revenir"
        onAction={goBack}
      />
    );
  }
  return (
    <EmptyState
      kind="error"
      title="Impossible d'ouvrir la recette"
      note="un petit souci de notre côté"
      actionLabel="Réessayer"
      onAction={onRetry}
    />
  );
}
