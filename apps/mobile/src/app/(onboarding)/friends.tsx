import { type Person } from "@feuillete/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";

import { EmptyState } from "@/components/EmptyState";
import { SearchField } from "@/components/Field";
import { type FollowState, PersonRow } from "@/components/PersonRow";
import { Skeleton, SkeletonGroup } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { OnboardingStep, useOnboarding } from "@/features/access/onboarding";
import { FormError } from "@/features/access/parts";
import { ApiError, api } from "@/lib/api";
import { useSetMe } from "@/lib/me";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

/**
 * Onboarding 3/3 : suivre des proches (recherche par nom ou @pseudo) et quelques carnets suggérés.
 * « Terminer » enregistre les goûts : le routeur ouvre alors l'accueil.
 */
export default function Friends() {
  const { choices } = useOnboarding();
  const setMe = useSetMe();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const q = useDebouncedValue(query.trim(), 300);
  const [follows, setFollows] = useState<Record<string, FollowState>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const searching = q.length >= 2;
  const suggested = useQuery({ queryKey: ["users", "suggested"], queryFn: api.suggestedUsers, enabled: !searching });
  const results = useQuery({ queryKey: ["users", "search", q], queryFn: () => api.searchUsers(q), enabled: searching });
  const list = searching ? results : suggested;
  const people: Person[] = list.data?.items ?? [];

  async function toggleFollow(person: Person) {
    if (!person.username) return;
    const current = follows[person.id] ?? person.following;
    setBusy(person.id);
    try {
      if (current === "none") {
        const { status } = await api.follow(person.username);
        setFollows((f) => ({ ...f, [person.id]: status }));
      } else {
        await api.unfollow(person.username);
        setFollows((f) => ({ ...f, [person.id]: "none" }));
      }
    } catch (e) {
      toast.show({ message: e instanceof ApiError ? e.message : "Une erreur est survenue.", variant: "error" });
    } finally {
      setBusy(null);
    }
  }

  async function finish() {
    setFormError(null);
    setFinishing(true);
    try {
      const me = await api.completeOnboarding(choices);
      setMe(me);
      toast.show({ message: "Ton carnet est prêt", variant: "success" });
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : "Une erreur est survenue.");
      setFinishing(false);
    }
  }

  const followedCount = Object.values(follows).filter((s) => s !== "none").length;

  return (
    <OnboardingStep
      step={3}
      note="c'est plus sympa à plusieurs"
      title="Suis tes proches"
      intro="Leurs recettes et ce qu'ils cuisinent arriveront dans ton fil."
      next={{ label: followedCount ? "Terminer" : "Terminer sans suivre personne", onPress: finish, loading: finishing }}
    >
      <SearchField value={query} onChangeText={setQuery} placeholder="Nom ou @pseudo" />
      <FormError message={formError} />
      <View>
        <Text variant="label" className="mb-1">
          {searching ? "Résultats" : "Des carnets à découvrir"}
        </Text>
        {list.isPending ? (
          <SkeletonGroup>
            {[0, 1, 2].map((i) => (
              <View key={i} className="flex-row items-center gap-3 py-3">
                <Skeleton width={44} height={44} radius={22} />
                <View className="flex-1 gap-2">
                  <Skeleton width="60%" height={14} />
                  <Skeleton width="35%" height={12} />
                </View>
              </View>
            ))}
          </SkeletonGroup>
        ) : list.isError ? (
          <EmptyState kind="offline" title="Impossible de charger la liste" actionLabel="Réessayer" onAction={() => void list.refetch()} />
        ) : people.length === 0 ? (
          <EmptyState
            kind={searching ? "search" : "empty"}
            title={searching ? "Personne à ce nom" : "Pas encore de suggestions"}
            note={searching ? "vérifie l'orthographe du @pseudo" : "invite tes proches à créer leur carnet"}
          />
        ) : (
          people.map((p) => (
            <PersonRow
              key={p.id}
              person={p}
              following={follows[p.id] ?? p.following}
              busy={busy === p.id}
              onToggleFollow={() => void toggleFollow(p)}
            />
          ))
        )}
      </View>
    </OnboardingStep>
  );
}
