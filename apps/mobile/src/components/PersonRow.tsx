import { type Person } from "@feuillete/shared";
import { Pressable, View } from "react-native";

import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { Text } from "./Text";

export type FollowState = Person["following"];

const FOLLOW_LABEL: Record<FollowState, string> = { none: "Suivre", pending: "Demandé", accepted: "Abonné" };

/**
 * Personne dans une liste (amis à suivre, recherche, abonnés) : avatar, nom, @pseudo, bio, et le bouton
 * d'abonnement (Suivre → Abonné, ou Demandé pour un compte privé).
 */
export function PersonRow({
  person,
  following = person.following,
  onToggleFollow,
  onPress,
  busy,
}: {
  person: Person;
  following?: FollowState;
  onToggleFollow?: () => void;
  onPress?: () => void;
  busy?: boolean;
}) {
  const handle = person.username ? `@${person.username}` : null;
  const followed = following !== "none";
  return (
    <View className="min-h-16 flex-row items-center gap-3 border-b border-ink/15 py-2">
      <Pressable
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={[person.name, handle, person.bio].filter(Boolean).join(", ")}
        onPress={onPress}
        disabled={!onPress}
        className="min-h-12 flex-1 flex-row items-center gap-3"
      >
        <Avatar user={person} size={44} />
        <View className="flex-1">
          <Text variant="subtitle" numberOfLines={1}>
            {person.name}
          </Text>
          {handle ? (
            <Text variant="bodySmall" tone="soft" numberOfLines={1}>
              {handle}
            </Text>
          ) : null}
          {person.bio ? (
            <Text variant="bodySmall" numberOfLines={1}>
              {person.bio}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {onToggleFollow ? (
        <Button
          label={FOLLOW_LABEL[following]}
          accessibilityLabel={followed ? `${FOLLOW_LABEL[following]} à ${person.name}, appuie pour annuler` : `Suivre ${person.name}`}
          variant={followed ? "ghost" : "secondary"}
          icon={following === "accepted" ? "check" : undefined}
          size="sm"
          loading={busy}
          onPress={onToggleFollow}
        />
      ) : null}
    </View>
  );
}
