import { LIMITS, type StampInput } from "@feuillete/shared";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { TextArea } from "@/components/Field";
import { TapedPhoto } from "@/components/Photo";
import { Screen } from "@/components/Screen";
import { Checkbox, Rating } from "@/components/Selection";
import { Skeleton, SkeletonGroup } from "@/components/Skeleton";
import { StampImpact } from "@/components/Stamp";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { goBack, RecipeLoadError } from "@/features/recipe/parts";
import { useRecipe, useStamp } from "@/features/recipe/queries";
import { ApiError, errorMessage, isOfflineError, serverFieldError } from "@/lib/api";
import { plural } from "@/lib/format";

/**
 * « Je l'ai fait » (docs/SPEC.md, écran 22) : une note de 1 à 5, un commentaire, une astuce, et le choix de
 * prévenir l'auteur. On peut recommencer : le compteur « fait n fois » augmente, la dernière note compte.
 * Coup de tampon à la validation. La photo facultative arrive avec l'envoi de photos (lot 4, Création).
 */
export default function StampScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = useRecipe(id);
  const stamp = useStamp(recipe.data);
  const toast = useToast();
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [tip, setTip] = useState("");
  const [notifyAuthor, setNotifyAuthor] = useState(true);

  const data = recipe.data;
  const header = <TopBar title="Je l'ai fait !" left="close" onLeft={goBack} />;

  if (!data) {
    return (
      <Screen section="recettes" header={header}>
        {recipe.isError ? (
          <RecipeLoadError error={recipe.error} onRetry={() => void recipe.refetch()} />
        ) : (
          <SkeletonGroup label="Chargement">
            <Skeleton height={200} />
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  const authorFirstName = data.author.name.split(" ")[0] ?? data.author.name;

  if (stamp.isSuccess) {
    const { stampCount, coffeeStain } = stamp.data;
    return (
      <Screen section="recettes" header={header} footer={<Button label="Revenir à la recette" onPress={goBack} />}>
        <View className="items-center gap-4 pt-10">
          <StampImpact size={140} label="Recette tamponnée" />
          <Text variant="note">{stampCount > 1 ? `fait ${plural(stampCount, "fois", "fois")} !` : "première fois !"}</Text>
          <Text variant="title" className="text-center" accessibilityRole="header" accessibilityLiveRegion="polite">
            Recette tamponnée
          </Text>
          <Text tone="soft" className="text-center">
            {coffeeStain
              ? "Une vraie recette de la maison : la tache de café apparaît sur ta fiche."
              : stamp.variables.notifyAuthor
                ? `On prévient ${authorFirstName}.`
                : "C'est noté dans tes tamponnées."}
          </Text>
        </View>
      </Screen>
    );
  }

  // Erreur générale (pas de réseau, recette plus tamponnable…) ; les erreurs d'un champ vont sous ce champ.
  const commentError = serverFieldError(stamp.error, "comment");
  const tipError = serverFieldError(stamp.error, "tip");
  const generalError =
    stamp.isError && !commentError && !tipError
      ? isOfflineError(stamp.error)
        ? "Pas de réseau : ton tampon n'est pas parti, réessaie dans un instant."
        : stamp.error instanceof ApiError && stamp.error.code === "VALIDATION_ERROR"
          ? "Vérifie ta note et ton commentaire."
          : errorMessage(stamp.error)
      : null;

  function submit() {
    const input: StampInput = {
      rating,
      comment: comment.trim() || null,
      tip: tip.trim() || null,
      notifyAuthor,
    };
    stamp.mutate(input, {
      onSuccess: () => toast.show({ message: "Recette tamponnée !", variant: "success" }),
    });
  }

  if (data.viewer.isAuthor || data.status !== "published") {
    return (
      <Screen section="recettes" header={header}>
        <Text>
          {data.viewer.isAuthor
            ? "C'est ta recette : seuls les autres peuvent la tamponner."
            : "Cette recette n'est pas encore publiée : elle ne peut pas être tamponnée."}
        </Text>
        <Button label="Revenir à la recette" variant="secondary" onPress={goBack} />
      </Screen>
    );
  }

  return (
    <Screen
      section="recettes"
      header={header}
      footer={
        <View className="gap-2">
          {generalError ? (
            <Text variant="bodySmall" tone="tomato" accessibilityRole="alert">
              {generalError}
            </Text>
          ) : null}
          <Button label="Tamponner" onPress={submit} loading={stamp.isPending} />
        </View>
      }
    >
      <TapedPhoto uri={data.cover} height={180} rotate={-2} />
      <View>
        <Text variant="bodySmall" tone="soft">
          Ta version de
        </Text>
        <Text variant="cardTitle">{data.title}</Text>
        {data.viewer.stampCount > 0 ? (
          <Text variant="bodySmall" tone="soft">
            Déjà faite {plural(data.viewer.stampCount, "fois", "fois")} : ta nouvelle note remplacera la précédente.
          </Text>
        ) : null}
      </View>
      <View className="gap-1">
        <Text variant="label">Ta note</Text>
        <Rating value={rating} onChange={setRating} />
      </View>
      <TextArea
        label="Ton avis (facultatif)"
        placeholder="Trop bonne ! J'ai mis un peu moins de sucre…"
        value={comment}
        onChangeText={setComment}
        maxLength={LIMITS.commentMax}
        error={commentError}
      />
      <TextArea
        label="Ton astuce (facultatif)"
        placeholder="Une pincée de fleur de sel à la fin"
        value={tip}
        onChangeText={setTip}
        maxLength={LIMITS.tipMax}
        error={tipError}
      />
      <Checkbox checked={notifyAuthor} onChange={setNotifyAuthor} label={`Prévenir ${authorFirstName} que je l'ai faite`} />
    </Screen>
  );
}
