import { type FeedItem } from "@feuillete/shared";
import { Pressable, View } from "react-native";

import { relativeTime } from "@/lib/format";

import { Avatar } from "./Avatar";
import { Card } from "./Card";
import { TapedPhoto } from "./Photo";
import { Rating } from "./Selection";
import { Text } from "./Text";

type Props = {
  item: FeedItem;
  onPress?: () => void;
  /** Ouvre le profil de la personne (avatar et nom ; action « Voir le profil » pour le lecteur d'écran). */
  onUserPress?: () => void;
  now?: Date;
};

/**
 * Carte du fil « Amis » : qui a fait (tamponné) ou publié quelle recette, avec la photo scotchée et l'avis.
 * Toute la carte ouvre la recette ; l'avatar et le nom ouvrent le profil si `onUserPress` est donné.
 */
export function FeedCard({ item, onPress, onUserPress, now }: Props) {
  const verb = item.type === "stamp" ? "a fait" : "a publié";
  const when = relativeTime(item.at, now);
  const photo = item.type === "stamp" ? (item.stamp.photo ?? item.recipe.cover) : item.recipe.cover;
  const comment = item.type === "stamp" ? item.stamp.comment : null;
  const rating = item.type === "stamp" ? item.stamp.rating : null;
  const label = [`${item.user.name} ${verb} ${item.recipe.title}`, when, comment ? `« ${comment} »` : null].filter(Boolean).join(", ");

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityActions={onUserPress ? [{ name: "profile", label: `Voir le profil de ${item.user.name}` }] : undefined}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "profile") onUserPress?.();
      }}
      className="gap-3 p-3.5"
    >
      <View className="flex-row items-center gap-2.5">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Profil de ${item.user.name}`}
          onPress={onUserPress}
          disabled={!onUserPress}
          hitSlop={6}
          testID="feed-card-user"
        >
          <Avatar user={item.user} size={36} />
        </Pressable>
        <View className="flex-1">
          <Text variant="bodySmall">
            <Text variant="bodySmall" className="font-semibold" onPress={onUserPress} suppressHighlighting>
              {item.user.name}
            </Text>
            {` ${verb} `}
            <Text variant="bodySmall" className="font-semibold">
              {item.recipe.title}
            </Text>
          </Text>
          <Text variant="caption" tone="soft">
            {when}
          </Text>
        </View>
      </View>
      <TapedPhoto uri={photo} height={150} rotate={-1.5} />
      {rating != null ? <Rating value={rating} size={16} /> : null}
      {comment ? (
        <Text variant="note" tone="ink" className="text-[21px]">
          « {comment} »
        </Text>
      ) : null}
    </Card>
  );
}
