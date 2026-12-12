import { type FeedItem } from "@feuillete/shared";
import { View } from "react-native";

import { relativeTime } from "@/lib/format";

import { Avatar } from "./Avatar";
import { Card } from "./Card";
import { TapedPhoto } from "./Photo";
import { Rating } from "./Selection";
import { Text } from "./Text";

type Props = { item: FeedItem; onPress?: () => void; now?: Date };

/**
 * Carte du fil « Amis » : qui a fait (tamponné) ou publié quelle recette, avec la photo scotchée et l'avis.
 * Toute la carte ouvre la recette.
 */
export function FeedCard({ item, onPress, now }: Props) {
  const verb = item.type === "stamp" ? "a fait" : "a publié";
  const when = relativeTime(item.at, now);
  const photo = item.type === "stamp" ? (item.stamp.photo ?? item.recipe.cover) : item.recipe.cover;
  const comment = item.type === "stamp" ? item.stamp.comment : null;
  const rating = item.type === "stamp" ? item.stamp.rating : null;
  const label = [`${item.user.name} ${verb} ${item.recipe.title}`, when, comment ? `« ${comment} »` : null].filter(Boolean).join(", ");

  return (
    <Card onPress={onPress} accessibilityLabel={label} className="gap-3 p-3.5">
      <View className="flex-row items-center gap-2.5">
        <Avatar user={item.user} size={36} />
        <View className="flex-1">
          <Text variant="bodySmall">
            <Text variant="bodySmall" className="font-semibold">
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
