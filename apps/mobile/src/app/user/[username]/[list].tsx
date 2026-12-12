import { type Person } from "@feuillete/shared";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { type FollowState, PersonRow } from "@/components/PersonRow";
import { Screen } from "@/components/Screen";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { openProfile, PagedList } from "@/features/profile/parts";
import { type FollowList, useFollowList } from "@/features/profile/queries";
import { goBack } from "@/features/recipe/parts";
import { api, errorMessage } from "@/lib/api";
import { useSession } from "@/lib/auth-client";

const TITLES: Record<FollowList, string> = { followers: "Abonnés", following: "Abonnements" };

/**
 * Abonnés et abonnements d'un profil (docs/SPEC.md, écran 17), le mien compris : chaque personne ouvre son
 * profil et se suit d'un geste. L'adresse ne porte que le @pseudo et le nom de la liste.
 */
export default function FollowListScreen() {
  const params = useLocalSearchParams<{ username: string; list: string }>();
  const username = params.username ?? "";
  const list: FollowList = params.list === "following" ? "following" : "followers";
  const query = useFollowList(username, list);
  const toast = useToast();
  const { data: session } = useSession();
  const [follows, setFollows] = useState<Record<string, FollowState>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function toggleFollow(person: Person) {
    if (!person.username) return;
    const current = follows[person.id] ?? person.following;
    setBusy(person.id);
    try {
      if (current === "none") {
        const { status } = await api.follow(person.username);
        setFollows((f) => ({ ...f, [person.id]: status }));
        if (status === "pending") toast.show({ message: "Demande envoyée", detail: `${person.name} doit l'accepter.` });
      } else {
        await api.unfollow(person.username);
        setFollows((f) => ({ ...f, [person.id]: "none" }));
      }
    } catch (e) {
      toast.show({ message: errorMessage(e), variant: "error" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen list section="decouvrir" header={<TopBar title={TITLES[list]} onLeft={goBack} />}>
      <PagedList<Person>
        testID="follow-list"
        query={query}
        keyOf={(p) => p.id}
        renderItem={(p) => (
          <PersonRow
            person={p}
            following={follows[p.id] ?? p.following}
            busy={busy === p.id}
            onPress={() => openProfile(p.username)}
            // Pas de bouton pour moi-même (je peux apparaître dans les abonnés de quelqu'un).
            onToggleFollow={p.id === session?.user.id ? undefined : () => void toggleFollow(p)}
          />
        )}
        empty={
          list === "followers"
            ? { title: "Pas encore d'abonnés", note: "partage le carnet avec tes proches" }
            : { title: "Aucun abonnement", note: "trouve des carnets dans la recherche" }
        }
      />
    </Screen>
  );
}
