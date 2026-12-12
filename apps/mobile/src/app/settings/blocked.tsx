import { type Person } from "@feuillete/shared";
import { FlatList, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { listContentStyle, Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { ListSkeleton, LoadError } from "@/features/discover/parts";
import { useBlocks, useBlockUser } from "@/features/profile/queries";
import { goBack } from "@/features/recipe/parts";
import { errorMessage } from "@/lib/api";

/**
 * Utilisateurs bloqués (docs/SPEC.md, écran 35). Leur profil m'est introuvable (et le mien pour eux) : on ne
 * l'ouvre pas d'ici, on peut seulement débloquer.
 */
export default function BlockedUsers() {
  const blocks = useBlocks();
  const unblock = useBlockUser();
  const toast = useToast();

  function onUnblock(person: Person) {
    if (!person.username) return;
    unblock.mutate(
      { username: person.username, block: false },
      {
        onSuccess: () =>
          toast.show({ message: `${person.name} est débloqué·e`, detail: "Vos abonnements ne sont pas rétablis.", variant: "success" }),
        onError: (e) => toast.show({ message: errorMessage(e), variant: "error" }),
      },
    );
  }

  return (
    <Screen list section="carnet" header={<TopBar title="Utilisateurs bloqués" onLeft={goBack} />}>
      <FlatList<Person>
        testID="blocked-users"
        data={blocks.data?.items ?? []}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <View className="min-h-16 flex-row items-center gap-3 border-b border-ink/15 py-2">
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
            <Button
              label="Débloquer"
              accessibilityLabel={`Débloquer ${item.name}`}
              variant="secondary"
              size="sm"
              loading={unblock.isPending && unblock.variables?.username === item.username}
              onPress={() => onUnblock(item)}
            />
          </View>
        )}
        ListEmptyComponent={
          blocks.isPending ? (
            <ListSkeleton count={2} variant="list" />
          ) : blocks.isError ? (
            <LoadError error={blocks.error} onRetry={() => void blocks.refetch()} />
          ) : (
            <EmptyState title="Personne n'est bloqué" note="tu peux bloquer depuis le ⋯ d'un profil" />
          )
        }
        contentContainerStyle={{ ...listContentStyle, gap: 0 }}
      />
    </Screen>
  );
}
