import { type UserSummary } from "@feuillete/shared";
import { FlatList, Pressable, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { listContentStyle, Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { ListSkeleton, LoadError } from "@/features/discover/parts";
import { openProfile } from "@/features/profile/parts";
import { useAnswerFollowRequest, useFollowRequests } from "@/features/profile/queries";
import { goBack } from "@/features/recipe/parts";
import { errorMessage } from "@/lib/api";

/**
 * Demandes d'abonnement à mon compte privé (docs/SPEC.md §4 « Social ») : accepter ou refuser. Ouvert depuis
 * mon profil et les réglages ; le lot 7 pourra y renvoyer depuis la notification « demande d'abonnement ».
 */
export default function FollowRequests() {
  const requests = useFollowRequests();
  const answer = useAnswerFollowRequest();
  const toast = useToast();

  function reply(user: UserSummary, accept: boolean) {
    answer.mutate(
      { id: user.id, accept },
      {
        onSuccess: () => toast.show({ message: accept ? `${user.name} te suit maintenant` : "Demande refusée", variant: "success" }),
        onError: (e) => toast.show({ message: errorMessage(e), variant: "error" }),
      },
    );
  }

  return (
    <Screen list section="carnet" header={<TopBar title="Demandes d'abonnement" onLeft={goBack} />}>
      <FlatList<UserSummary>
        testID="follow-requests"
        data={requests.data?.items ?? []}
        keyExtractor={(u) => u.id}
        renderItem={({ item }) => {
          const busy = answer.isPending && answer.variables?.id === item.id;
          return (
            <View className="gap-2 border-b border-ink/15 py-3">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.name}${item.username ? `, @${item.username}` : ""}, voir le profil`}
                onPress={() => openProfile(item.username)}
                className="min-h-12 flex-row items-center gap-3"
              >
                <Avatar user={item} size={44} />
                <View className="flex-1">
                  <Text variant="subtitle" numberOfLines={1}>
                    {item.name}
                  </Text>
                  {item.username ? (
                    <Text variant="bodySmall" tone="soft">
                      @{item.username}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Button
                    label="Accepter"
                    accessibilityLabel={`Accepter ${item.name}`}
                    size="sm"
                    icon="check"
                    disabled={busy}
                    onPress={() => reply(item, true)}
                  />
                </View>
                <View className="flex-1">
                  <Button
                    label="Refuser"
                    accessibilityLabel={`Refuser ${item.name}`}
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onPress={() => reply(item, false)}
                  />
                </View>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          requests.isPending ? (
            <ListSkeleton count={2} variant="list" />
          ) : requests.isError ? (
            <LoadError error={requests.error} onRetry={() => void requests.refetch()} />
          ) : (
            <EmptyState title="Aucune demande en attente" note="les nouvelles demandes arriveront ici" />
          )
        }
        contentContainerStyle={{ ...listContentStyle, gap: 0 }}
      />
    </Screen>
  );
}
