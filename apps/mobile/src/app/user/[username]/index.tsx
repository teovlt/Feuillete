import { type MyStamped, type ProfileView, type RecipeCard as Card } from "@feuillete/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Share, View } from "react-native";

import { Button, IconButton } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { RecipeCard } from "@/components/RecipeCard";
import { ListRow } from "@/components/Rows";
import { listContentStyle, Screen } from "@/components/Screen";
import { BottomSheet, Dialog } from "@/components/Sheet";
import { UnderlineTabs } from "@/components/Tabs";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { Icon } from "@/components/Icon";
import { Card as Paper } from "@/components/Card";
import { useTheme } from "@/theme";
import { TopBar } from "@/components/TopBar";
import { ListSkeleton, LoadError, openRecipe } from "@/features/discover/parts";
import { PagedList, ProfileHeader } from "@/features/profile/parts";
import { useBlockUser, useFollowUser, useProfile, useUserRecipes, useUserStamps } from "@/features/profile/queries";
import { goBack } from "@/features/recipe/parts";
import { ReportSheet } from "@/features/recipe/sheets";
import { ApiError, errorMessage } from "@/lib/api";

type Tab = "recipes" | "stamps";
const TABS: { key: Tab; label: string }[] = [
  { key: "recipes", label: "Recettes" },
  { key: "stamps", label: "Tamponnées" },
];

const FOLLOW_LABEL = { none: "Suivre", pending: "Demande envoyée", accepted: "Abonné" } as const;

/**
 * Profil d'une autre personne (docs/SPEC.md, écran 16) : en-tête, S'abonner (ou demande pour un compte
 * privé), ses recettes et ce qu'elle a tamponné. Compte privé que je ne suis pas : l'en-tête seul.
 * ⋯ : partager le profil, signaler, bloquer. Mon propre @pseudo renvoie à l'onglet Profil.
 * Les carnets restent privés au MVP (carnets partagés en v1.1) : ils n'apparaissent pas ici.
 */
export default function UserProfile() {
  const { username = "" } = useLocalSearchParams<{ username: string }>();
  const profile = useProfile(username);
  const isMe = profile.data?.relationship.isMe ?? false;

  useEffect(() => {
    if (isMe) router.replace("/profile");
  }, [isMe]);

  const header = <TopBar title="Profil" onLeft={goBack} />;

  if (!profile.data || isMe) {
    const notFound = profile.error instanceof ApiError && profile.error.status === 404;
    return (
      <Screen section="decouvrir" header={header}>
        {profile.isError ? (
          notFound ? (
            <EmptyState
              kind="search"
              title="Ce carnet est introuvable"
              note="le @pseudo a peut-être changé"
              actionLabel="Retour"
              onAction={goBack}
            />
          ) : (
            <LoadError error={profile.error} onRetry={() => void profile.refetch()} />
          )
        ) : (
          <ListSkeleton count={2} variant="list" />
        )}
      </Screen>
    );
  }
  return <ProfileContent username={username} profile={profile.data} refetch={profile.refetch} />;
}

/** `username` : celui de l'adresse, qui sert aussi de clé au cache du profil et de ses listes. */
function ProfileContent({ username, profile, refetch }: { username: string; profile: ProfileView; refetch: () => Promise<unknown> }) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("recipes");
  const [sheet, setSheet] = useState<"more" | "report" | "block" | "unfollow" | null>(null);
  const recipes = useUserRecipes(username, profile.canSeeContent && tab === "recipes");
  const stamps = useUserStamps(username, profile.canSeeContent && tab === "stamps");
  const follow = useFollowUser();
  const block = useBlockUser();
  const following = profile.relationship.following;

  function toggleFollow(confirmed = false) {
    // Se désabonner d'un compte privé ferme son contenu : on demande confirmation.
    if (following === "accepted" && profile.isPrivate && !confirmed) {
      setSheet("unfollow");
      return;
    }
    follow.mutate(
      { username, follow: following === "none" },
      {
        onSuccess: (status) => {
          setSheet(null);
          if (status === "pending") toast.show({ message: "Demande envoyée", detail: `${profile.name} doit l'accepter.` });
        },
        onError: (e) => toast.show({ message: errorMessage(e), variant: "error" }),
      },
    );
  }

  function confirmBlock() {
    block.mutate(
      { username, block: true },
      {
        onSuccess: () => {
          setSheet(null);
          toast.show({ message: `${profile.name} est bloqué·e`, detail: "Vous ne verrez plus vos contenus.", variant: "success" });
          goBack();
        },
        onError: (e) => toast.show({ message: errorMessage(e), variant: "error" }),
      },
    );
  }

  async function share() {
    setSheet(null);
    try {
      await Share.share({ message: `Le carnet de ${profile.name} sur Feuilleté : ${profile.shareUrl}`, url: profile.shareUrl });
    } catch {
      // Feuille de partage fermée : rien à signaler.
    }
  }

  const followed = following !== "none";
  const head = (
    <View className="gap-5 pb-1">
      <ProfileHeader
        user={profile}
        bio={profile.bio}
        city={profile.city}
        isPrivate={profile.isPrivate}
        counts={profile.counts}
        onOpenList={
          profile.canSeeContent ? (list) => router.push({ pathname: "/user/[username]/[list]", params: { username, list } }) : undefined
        }
        actions={
          <View className="gap-2">
            {profile.relationship.followsMe ? (
              <Text variant="bodySmall" tone="soft">
                Te suit
              </Text>
            ) : null}
            <Button
              label={FOLLOW_LABEL[following]}
              accessibilityLabel={followed ? `${FOLLOW_LABEL[following]}, appuie pour annuler` : `Suivre ${profile.name}`}
              variant={followed ? "secondary" : "primary"}
              icon={following === "accepted" ? "check" : following === "none" ? "plus" : undefined}
              loading={follow.isPending}
              onPress={() => toggleFollow()}
            />
          </View>
        }
      />
      {profile.canSeeContent ? <UnderlineTabs label={`Carnet de ${profile.name}`} options={TABS} value={tab} onChange={setTab} /> : null}
    </View>
  );

  return (
    <Screen
      list
      section="decouvrir"
      header={
        <TopBar
          title={profile.username ? `@${profile.username}` : "Profil"}
          onLeft={goBack}
          right={<IconButton icon="more" label="Plus d'options" onPress={() => setSheet("more")} />}
        />
      }
    >
      {!profile.canSeeContent ? (
        <PrivateContent head={head} name={profile.name} pending={following === "pending"} />
      ) : tab === "recipes" ? (
        <PagedList<Card>
          testID="user-recipes"
          query={recipes}
          header={head}
          keyOf={(r) => r.id}
          renderItem={(r) => <RecipeCard recipe={r} variant="list" onPress={() => openRecipe(r.id)} />}
          onRefresh={refetch}
          empty={{ title: "Pas encore de recette", note: `${profile.name} n'a rien publié pour l'instant` }}
        />
      ) : (
        <PagedList<MyStamped>
          testID="user-stamps"
          query={stamps}
          header={head}
          keyOf={(s) => s.recipe.id}
          renderItem={(s) => <RecipeCard recipe={s.recipe} variant="list" stamped onPress={() => openRecipe(s.recipe.id)} />}
          onRefresh={refetch}
          empty={{ title: "Rien de tamponné", note: "ses « Je l'ai fait » apparaîtront ici" }}
        />
      )}

      <BottomSheet visible={sheet === "more"} onClose={() => setSheet(null)} title={profile.name}>
        <ListRow icon="share" label="Partager le profil" onPress={() => void share()} />
        <ListRow icon="flag" label="Signaler le profil" onPress={() => setSheet("report")} />
        <ListRow icon="close" label="Bloquer" danger last onPress={() => setSheet("block")} />
      </BottomSheet>
      <ReportSheet target={{ targetType: "user", targetId: profile.id }} visible={sheet === "report"} onClose={() => setSheet(null)} />
      <Dialog
        visible={sheet === "block"}
        title={`Bloquer ${profile.name} ?`}
        message="Vous ne verrez plus vos recettes, tampons et commentaires, dans les deux sens, et vos abonnements mutuels seront retirés. Tu pourras débloquer depuis les réglages."
        confirmLabel="Bloquer"
        destructive
        loading={block.isPending}
        onConfirm={confirmBlock}
        onCancel={() => setSheet(null)}
      />
      <Dialog
        visible={sheet === "unfollow"}
        title={`Te désabonner de ${profile.name} ?`}
        message="Son compte est privé : pour revoir ses recettes, il faudra refaire une demande."
        confirmLabel="Me désabonner"
        loading={follow.isPending}
        onConfirm={() => toggleFollow(true)}
        onCancel={() => setSheet(null)}
      />
    </Screen>
  );
}

/** Compte privé que je ne suis pas (ou pas encore) : l'en-tête, puis l'explication. */
function PrivateContent({ head, name, pending }: { head: React.ReactElement; name: string; pending: boolean }) {
  const { colors } = useTheme();
  return (
    <ScrollView contentContainerStyle={listContentStyle} testID="private-profile">
      {head}
      <Paper flat>
        <View className="items-center gap-2 p-5">
          <Icon name="lock" size={32} color={colors.ink} />
          <Text variant="subtitle" accessibilityRole="header">
            Ce carnet est privé
          </Text>
          <Text tone="soft" className="text-center">
            {pending
              ? `Ta demande est envoyée : tu verras les recettes de ${name} dès qu'elle l'aura acceptée.`
              : `Abonne-toi pour voir les recettes et les tampons de ${name}. Ta demande devra être acceptée.`}
          </Text>
        </View>
      </Paper>
    </ScrollView>
  );
}
