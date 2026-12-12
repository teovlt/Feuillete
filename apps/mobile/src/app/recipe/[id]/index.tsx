import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Button, IconButton, StampButton } from "@/components/Button";
import { Stepper } from "@/components/Field";
import { RecipePhoto } from "@/components/Photo";
import { ListRow } from "@/components/Rows";
import { Screen } from "@/components/Screen";
import { Skeleton, SkeletonGroup } from "@/components/Skeleton";
import { StampImpact } from "@/components/Stamp";
import { StepRow } from "@/components/StepRow";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { formatServings, scaleIngredients, SERVINGS_MAX, SERVINGS_MIN } from "@/features/recipe/ingredients";
import { AuthorRow, goBack, IngredientList, RecipeFacts, RecipeLoadError, StampReview, StatusBanner } from "@/features/recipe/parts";
import { useFollowAuthor, useRecipe, useRecipeStamps, useToggleSave } from "@/features/recipe/queries";
import { MoreSheet, NotebookSheet, ReportSheet, shareRecipe, ShoppingSheet } from "@/features/recipe/sheets";
import { errorMessage, isOfflineError } from "@/lib/api";
import { plural } from "@/lib/format";

type SheetName = "more" | "notebooks" | "report" | "shopping" | null;

/**
 * Fiche recette (docs/SPEC.md, écran 18) : photo, titre, auteur et abonnement, temps, difficulté, budget,
 * régimes, saison, allergènes ; portions qui recalculent les quantités ; ingrédients par groupe ; étapes ;
 * « Je l'ai fait », enregistrer et ranger dans un carnet, ajouter aux courses, commentaires, partage et
 * signalement. Un seul bouton principal : « Lancer le mode cuisine ».
 */
export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = useRecipe(id);
  const data = recipe.data;
  const toast = useToast();
  const [servings, setServings] = useState<number | null>(null);
  const [sheet, setSheet] = useState<SheetName>(null);
  const save = useToggleSave(data);
  const follow = useFollowAuthor(data);
  const stamps = useRecipeStamps(id ?? "", Boolean(data && data.status === "published"));

  const header = (
    <View className="min-h-14 flex-row items-center gap-2 py-1">
      <IconButton icon="back" label="Retour" onPress={goBack} />
      <View className="flex-1" />
      {data ? (
        <>
          <IconButton
            icon="bookmark"
            label={data.viewer.saved ? "Retirer de mes favoris" : "Enregistrer dans mes favoris"}
            active={data.viewer.saved}
            onPress={() =>
              save.mutate(!data.viewer.saved, {
                onSuccess: (_ok, saved) =>
                  saved
                    ? toast.show({
                        message: "Enregistrée dans ton carnet",
                        variant: "success",
                        actionLabel: "Ranger",
                        onAction: () => setSheet("notebooks"),
                      })
                    : undefined,
                onError: (e) => toast.show({ message: errorMessage(e), variant: isOfflineError(e) ? "offline" : "error" }),
              })
            }
            onLongPress={() => setSheet("notebooks")}
          />
          <IconButton icon="share" label="Partager" onPress={() => void shareRecipe(data)} />
          <IconButton icon="more" label="Plus d'options" onPress={() => setSheet("more")} />
        </>
      ) : null}
    </View>
  );

  if (!data) {
    return (
      <Screen section="recettes" header={header}>
        {recipe.isError ? (
          <RecipeLoadError error={recipe.error} onRetry={() => void recipe.refetch()} />
        ) : (
          <SkeletonGroup label="Chargement de la recette">
            <Skeleton height={220} radius={4} />
            <Skeleton height={30} width="80%" />
            <Skeleton height={18} width="50%" />
            <Skeleton height={120} />
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  const current = servings ?? data.servings;
  const ingredients = scaleIngredients(data.ingredients, data.servings, current);
  const canStamp = !data.viewer.isAuthor && data.status === "published";
  const stamped = data.viewer.stampCount > 0;
  const openCooking = () => router.push({ pathname: "/recipe/[id]/cook", params: { id: data.id, servings: String(current) } });

  return (
    <Screen
      section="recettes"
      coffeeStain={data.viewer.coffeeStain}
      header={header}
      footer={
        <Button
          label="Lancer le mode cuisine"
          icon="play"
          onPress={openCooking}
          disabled={data.steps.length === 0}
          accessibilityHint="Une étape par écran, en grand, avec les minuteurs"
        />
      }
    >
      {recipe.isError && isOfflineError(recipe.error) ? (
        <Text variant="bodySmall" tone="soft" accessibilityRole="alert">
          Hors ligne : tu vois la dernière version chargée.
        </Text>
      ) : null}
      <StatusBanner recipe={data} />

      <View>
        <RecipePhoto uri={data.cover} height={220} rounded label={data.cover ? `Photo : ${data.title}` : undefined} />
        {stamped ? (
          <View className="absolute -bottom-8 right-1">
            <StampImpact size={84} animate={false} label={`Tamponnée : tu l'as faite ${plural(data.viewer.stampCount, "fois", "fois")}`} />
          </View>
        ) : null}
      </View>

      <View className="gap-3">
        <Text variant="title" accessibilityRole="header" className="pr-16">
          {data.title}
        </Text>
        <AuthorRow
          recipe={data}
          followBusy={follow.isPending}
          onToggleFollow={() =>
            follow.mutate(data.viewer.followingAuthor === "none", {
              onSuccess: (status) => {
                if (status === "pending") toast.show({ message: "Demande envoyée", detail: `${data.author.name} doit l'accepter.` });
              },
              onError: (e) => toast.show({ message: errorMessage(e), variant: "error" }),
            })
          }
        />
      </View>

      <RecipeFacts recipe={data} />

      {canStamp ? (
        <View className="flex-row items-center gap-3">
          <StampButton
            count={data.stampersCount}
            stamped={stamped}
            onPress={() => router.push({ pathname: "/recipe/[id]/stamp", params: { id: data.id } })}
          />
          <Text variant="bodySmall" tone={stamped ? "tomato" : "soft"} className="flex-1">
            {stamped ? `Tu l'as faite ${plural(data.viewer.stampCount, "fois", "fois")}. Encore ?` : "Tu l'as faite ? Tamponne-la."}
          </Text>
        </View>
      ) : null}

      <View className="gap-2">
        <View className="flex-row items-center justify-between gap-3">
          <Text variant="cardTitle" accessibilityRole="header">
            Ingrédients
          </Text>
          <Stepper label="Portions" value={current} onChange={setServings} min={SERVINGS_MIN} max={SERVINGS_MAX} format={formatServings} />
        </View>
        <IngredientList ingredients={ingredients} />
        <Button label="Ajouter aux courses" variant="secondary" icon="basket" onPress={() => setSheet("shopping")} className="mt-2" />
      </View>

      {data.tip ? (
        <Text variant="note" className="-rotate-2" accessibilityLabel={`Astuce de l'auteur : ${data.tip}`}>
          → {data.tip}
        </Text>
      ) : null}

      <View className="gap-1">
        <Text variant="cardTitle" accessibilityRole="header">
          Étapes
        </Text>
        {data.steps.map((s, i) => (
          <StepRow key={s.id} step={s} index={i + 1} total={data.steps.length} staticTimer />
        ))}
      </View>

      {stamps.data?.items.length ? (
        <View className="gap-1">
          <Text variant="cardTitle" accessibilityRole="header">
            Ils l&apos;ont faite
          </Text>
          {stamps.data.items.map((s) => (
            <StampReview key={s.id} stamp={s} />
          ))}
        </View>
      ) : null}

      {data.status === "published" ? (
        <ListRow
          icon="chat"
          label={data.commentCount ? `Commentaires (${data.commentCount})` : "Commentaires"}
          value={data.commentCount ? undefined : "Sois le premier"}
          onPress={() => router.push({ pathname: "/recipe/[id]/comments", params: { id: data.id } })}
          last
        />
      ) : null}

      <MoreSheet
        recipe={data}
        visible={sheet === "more"}
        onClose={() => setSheet(null)}
        onNotebooks={() => setSheet("notebooks")}
        onReport={() => setSheet("report")}
      />
      <NotebookSheet recipe={data} visible={sheet === "notebooks"} onClose={() => setSheet(null)} />
      <ReportSheet target={{ targetType: "recipe", targetId: data.id }} visible={sheet === "report"} onClose={() => setSheet(null)} />
      <ShoppingSheet recipe={data} servings={current} visible={sheet === "shopping"} onClose={() => setSheet(null)} />
    </Screen>
  );
}
