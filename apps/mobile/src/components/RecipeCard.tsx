import { DIFFICULTY_LABELS, type RecipeCard as RecipeCardData } from "@feuillete/shared";
import { type ReactNode } from "react";
import { View } from "react-native";

import { formatDuration, formatRating, plural, spokenDuration } from "@/lib/format";
import { useTheme } from "@/theme";

import { Avatar } from "./Avatar";
import { Card } from "./Card";
import { Tag } from "./Chip";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import { RecipePhoto } from "./Photo";
import { Text } from "./Text";

type Props = {
  recipe: RecipeCardData;
  /**
   * - large : accueil, recherche (photo, auteur, temps, note) ;
   * - list : résultats du frigo, carnets (vignette + étiquette) ;
   * - mini : carrousels (deux par ligne).
   */
  variant?: "large" | "list" | "mini";
  onPress?: () => void;
  /** Je l'ai déjà tamponnée : le tampon est posé sur la photo (grande carte). */
  stamped?: boolean;
  /** Étiquette de la variante ligne (« Tu as tout », « Il manque : pâte à pain »). */
  badge?: ReactNode;
  /** Ce que dit le lecteur d'écran de l'étiquette (« il manque : pâte à pain »), ajouté à la fin du libellé. */
  badgeLabel?: string;
};

/** Ce que dit le lecteur d'écran d'une carte : tout l'essentiel en une phrase. */
function describe(r: RecipeCardData, stamped?: boolean): string {
  const parts = [r.title, `par ${r.author.name}`, spokenDuration(r.totalMinutes), DIFFICULTY_LABELS[r.difficulty]];
  if (r.ratingAvg != null) parts.push(`note ${formatRating(r.ratingAvg)} sur 5`);
  if (r.stampersCount) parts.push(plural(r.stampersCount, "personne l'a faite", "personnes l'ont faite"));
  if (r.seasonal) parts.push("de saison");
  if (stamped) parts.push("tu l'as tamponnée");
  return parts.join(", ");
}

/** Statut visible par l'auteur seul : brouillon, masquée par la modération. */
function StatusTags({ recipe }: { recipe: RecipeCardData }) {
  if (recipe.status !== "draft" && !recipe.hidden) return null;
  return (
    <View className="flex-row gap-1.5">
      {recipe.status === "draft" ? <Tag label="Brouillon" /> : null}
      {recipe.hidden ? <Tag label="Masquée" variant="warning" /> : null}
    </View>
  );
}

function Meta({ recipe, withAuthor }: { recipe: RecipeCardData; withAuthor?: boolean }) {
  const { colors } = useTheme();
  return (
    <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-1">
      {withAuthor ? (
        <>
          <Avatar user={recipe.author} size={22} />
          <Text variant="bodySmall" numberOfLines={1} className="max-w-[45%]">
            {recipe.author.name}
          </Text>
          <Text variant="bodySmall" tone="soft">
            ·
          </Text>
        </>
      ) : null}
      <Icon name="clock" size={13} color={colors.ink} />
      <Text variant="bodySmall">{formatDuration(recipe.totalMinutes)}</Text>
      {recipe.ratingAvg != null ? (
        <>
          <Text variant="bodySmall" tone="soft">
            ·
          </Text>
          <Icon name="star" size={13} filled color={colors.tomato} />
          <Text variant="bodySmall">{formatRating(recipe.ratingAvg)}</Text>
        </>
      ) : null}
    </View>
  );
}

/** Carte recette, en trois variantes. Elle prend le type RecipeCard de l'API tel quel. */
export function RecipeCard({ recipe, variant = "large", onPress, stamped, badge, badgeLabel }: Props) {
  const label = badgeLabel ? `${describe(recipe, stamped)}, ${badgeLabel}` : describe(recipe, stamped);
  const { colors } = useTheme();

  if (variant === "list") {
    return (
      <Card onPress={onPress} accessibilityLabel={label} className="flex-row items-center gap-2.5 p-2">
        <RecipePhoto uri={recipe.cover} height={62} width={62} rounded />
        <View className="flex-1 gap-1.5">
          <Text variant="cardTitle" className="text-[15px] leading-[19px]" numberOfLines={2}>
            {recipe.title}
          </Text>
          {badge ?? <Meta recipe={recipe} />}
          <StatusTags recipe={recipe} />
        </View>
      </Card>
    );
  }

  if (variant === "mini") {
    return (
      <Card onPress={onPress} accessibilityLabel={label} className="overflow-hidden">
        <RecipePhoto uri={recipe.cover} height={92} />
        <View className="gap-1 border-t-[1.5px] border-ink px-2.5 py-2">
          {/* Deux lignes réservées : toutes les cartes d'un carrousel gardent la même hauteur. */}
          <Text variant="cardTitle" className="min-h-[36px] text-[14px] leading-[18px]" numberOfLines={2}>
            {recipe.title}
          </Text>
          <View className="flex-row items-center gap-1">
            <Icon name="clock" size={12} color={colors.ink} />
            <Text variant="caption">{formatDuration(recipe.totalMinutes)}</Text>
          </View>
        </View>
      </Card>
    );
  }

  return (
    <Card onPress={onPress} accessibilityLabel={label} className="overflow-hidden">
      {/* z-10 : le tampon déborde de la photo sur le texte. */}
      <View className="z-10">
        <RecipePhoto uri={recipe.cover} height={170} />
        {stamped ? (
          <View className="absolute -bottom-7 right-2.5">
            <Mark size={70} variant="stamp" label={null} />
          </View>
        ) : null}
      </View>
      <View className="gap-1.5 border-t-[1.5px] border-ink px-3.5 pb-3.5 pt-3">
        {recipe.seasonal ? <Tag label="De saison" variant="seasonal" icon="leaf" /> : null}
        <Text variant="cardTitle" numberOfLines={2} className={stamped ? "pr-14" : ""}>
          {recipe.title}
        </Text>
        <Meta recipe={recipe} withAuthor />
        <StatusTags recipe={recipe} />
      </View>
    </Card>
  );
}
