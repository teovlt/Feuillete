import { useKeepAwake } from "expo-keep-awake";
import { router, useFocusEffect, useLocalSearchParams, usePreventRemove } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, PanResponder, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button, IconButton } from "@/components/Button";
import { NotebookPage } from "@/components/NotebookPage";
import { RecipePhoto } from "@/components/Photo";
import { Screen } from "@/components/Screen";
import { Dialog } from "@/components/Sheet";
import { Skeleton, SkeletonGroup } from "@/components/Skeleton";
import { StepProgress } from "@/components/Tabs";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { StepIngredients, TimerCard, TimerStrip } from "@/features/recipe/cooking";
import { ingredientsForStep, parseServings, scaleIngredients } from "@/features/recipe/ingredients";
import { goBack, RecipeLoadError } from "@/features/recipe/parts";
import { useRecipe } from "@/features/recipe/queries";
import { type CookingTimer, useCookingTimers } from "@/features/recipe/timers";
import { useMe } from "@/lib/me";
import { shouldExplainNotifications } from "@/lib/notifications";
import { texture } from "@/theme";

/** Balayage horizontal minimal pour changer d'étape (une main sale suffit). */
const SWIPE_DISTANCE = 60;

/**
 * Mode cuisine (docs/SPEC.md, écrans 20 et 21, parcours P3) : une étape par écran en gros texte, l'écran reste
 * allumé, les ingrédients de l'étape sont rappelés, les minuteurs détectés dans les étapes se lancent d'un geste
 * (plusieurs à la fois, notification de fin si l'app passe en arrière-plan). Quitter demande confirmation ;
 * à la fin, « Bravo ! Tu l'as faite ? » propose de tamponner.
 */
export default function CookingMode() {
  // Sans l'option, quitter avant que le verrou soit actif (ou là où il est refusé, sur le web) lève une erreur non gérée.
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const { id, servings: servingsParam } = useLocalSearchParams<{ id: string; servings?: string }>();
  const recipe = useRecipe(id);
  const data = recipe.data;

  if (!data) {
    return (
      <Screen section="recettes" header={<TopBar title="Mode cuisine" left="close" onLeft={goBack} />}>
        {recipe.isError ? (
          <RecipeLoadError error={recipe.error} onRetry={() => void recipe.refetch()} />
        ) : (
          <SkeletonGroup label="Chargement de la recette">
            <Skeleton height={34} width="60%" />
            <Skeleton height={140} />
          </SkeletonGroup>
        )}
      </Screen>
    );
  }
  return <Cooking recipe={data} servings={parseServings(servingsParam, data.servings)} />;
}

function Cooking({ recipe, servings }: { recipe: NonNullable<ReturnType<typeof useRecipe>["data"]>; servings: number }) {
  const toast = useToast();
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  // Navigation demandée une fois la confirmation de sortie levée (après le rendu qui la lève).
  const [leaving, setLeaving] = useState<"back" | "stamp" | null>(null);
  const total = recipe.steps.length;
  const step = recipe.steps[Math.min(index, total - 1)];
  const ingredients = scaleIngredients(recipe.ingredients, recipe.servings, servings);

  // Écran d'explication des notifications au premier minuteur (docs/SPEC.md P1), une seule fois.
  const explaining = useRef(false);
  const onStart = useCallback(() => {
    void shouldExplainNotifications().then((explain) => {
      if (!explain) return;
      explaining.current = true;
      router.push({ pathname: "/notifications-permission", params: { reason: "timer" } });
    });
  }, []);
  const onDone = useCallback(
    (t: CookingTimer) => {
      AccessibilityInfo.announceForAccessibility(`${t.label} : c'est prêt !`);
      toast.show({ message: `${t.label} : c'est prêt !`, variant: "success" });
    },
    [toast],
  );
  // Réglage « Minuteurs » coupé : pas de notification de fin (l'écran prévient quand même, app ouverte).
  const me = useMe();
  const timers = useCookingTimers({
    recipeTitle: recipe.title,
    onStart,
    onDone,
    notify: me.data?.preferences.notificationPrefs.timer !== false,
  });

  // Retour de l'écran d'explication : si la permission vient d'être donnée, on programme les notifications.
  const reschedule = useRef(timers.rescheduleRunning);
  useEffect(() => {
    reschedule.current = timers.rescheduleRunning;
  }, [timers.rescheduleRunning]);
  useFocusEffect(
    useCallback(() => {
      if (!explaining.current) return;
      explaining.current = false;
      reschedule.current();
    }, []),
  );

  const activeTimers = Object.values(timers.timers).filter((t) => t.status !== "done");
  const needsConfirm = !leaving && (activeTimers.length > 0 || (!finished && index > 0));
  usePreventRemove(needsConfirm, () => setConfirmExit(true));
  useEffect(() => {
    if (leaving === "back") goBack();
    else if (leaving === "stamp") router.replace({ pathname: "/recipe/[id]/stamp", params: { id: recipe.id } });
  }, [leaving, recipe.id]);

  const go = useCallback(
    (to: number) => {
      if (to >= total) {
        setFinished(true);
        return;
      }
      setFinished(false);
      setIndex(Math.max(0, to));
    },
    [total],
  );

  // Balayage gauche : étape suivante ; droite : précédente. Recréé à chaque étape (il garde l'index courant).
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_e, g) => {
          if (g.dx <= -SWIPE_DISTANCE) go(index + 1);
          else if (g.dx >= SWIPE_DISTANCE && index > 0) go(index - 1);
        },
      }),
    [index, go],
  );

  const exit = () => (needsConfirm ? setConfirmExit(true) : goBack());
  const otherTimers = Object.values(timers.timers).filter((t) => t.stepId !== step?.id);
  const canStamp = !recipe.viewer.isAuthor && recipe.status === "published";

  const dialog = (
    <Dialog
      visible={confirmExit}
      title="Quitter le mode cuisine ?"
      message={activeTimers.length ? "Tes minuteurs en cours seront arrêtés." : "Tu reprendras depuis la fiche."}
      confirmLabel="Quitter"
      cancelLabel="Continuer à cuisiner"
      onConfirm={() => {
        setConfirmExit(false);
        timers.cancelAll();
        setLeaving("back");
      }}
      onCancel={() => setConfirmExit(false)}
    />
  );

  if (finished || !step) {
    return (
      <Screen
        section="recettes"
        header={<TopBar title="" left="close" onLeft={exit} />}
        footer={
          <View className="gap-2">
            {canStamp ? (
              <Button
                label="Je l'ai fait !"
                onPress={() => {
                  timers.cancelAll();
                  setLeaving("stamp");
                }}
              />
            ) : null}
            <Button label="Revoir les étapes" variant="secondary" onPress={() => go(total - 1)} disabled={!total} />
            <Button label="Revenir à la recette" variant="ghost" onPress={exit} />
          </View>
        }
      >
        <TimerStrip timers={otherTimers} onOpen={(stepId) => go(recipe.steps.findIndex((s) => s.id === stepId))} />
        <View className="items-center gap-3 pt-12">
          <Text variant="note">Bravo !</Text>
          <Text variant="title" accessibilityRole="header" className="text-center">
            {canStamp ? "Tu l'as faite ?" : "C'est prêt !"}
          </Text>
          <Text tone="soft" className="text-center">
            {canStamp
              ? "Tamponne-la : c'est ce qui compte, pas les likes. Ajoute une note et une astuce si tu veux."
              : recipe.viewer.isAuthor
                ? "C'est ta recette : bon appétit !"
                : "Bon appétit !"}
          </Text>
        </View>
        {dialog}
      </Screen>
    );
  }

  const stepIngredients = ingredientsForStep(step, ingredients);
  const label = `Étape ${index + 1}`;
  const last = index === total - 1;

  return (
    <NotebookPage section="recettes">
      <SafeAreaView className="flex-1" edges={["top", "left", "right", "bottom"]}>
        <View className="gap-3 pb-2 pr-6" style={{ paddingLeft: texture.contentInset }}>
          <View className="min-h-14 flex-row items-center justify-between">
            <IconButton icon="close" label="Quitter le mode cuisine" onPress={exit} />
            <Text variant="subtitle" accessibilityRole="header">
              Étape {index + 1} sur {total}
            </Text>
            <View className="w-12" />
          </View>
          <StepProgress current={index + 1} total={total} />
          <TimerStrip timers={otherTimers} onOpen={(stepId) => go(recipe.steps.findIndex((s) => s.id === stepId))} />
        </View>

        <ScrollView
          {...pan.panHandlers}
          testID="cooking-step"
          contentContainerClassName="flex-grow gap-5 pb-6 pr-6 pt-2"
          contentContainerStyle={{ paddingLeft: texture.contentInset }}
        >
          <Text variant="cookingStep" accessibilityLiveRegion="polite">
            {step.text}
          </Text>
          {step.photo ? <RecipePhoto uri={step.photo} height={180} rounded /> : null}
          {step.timerSeconds ? (
            <TimerCard stepId={step.id} seconds={step.timerSeconds} label={label} timer={timers.timers[step.id]} controls={timers} />
          ) : null}
          <StepIngredients ingredients={stepIngredients} />
        </ScrollView>

        <View className="gap-1.5 border-t-[1.5px] border-ink bg-card px-5 pb-3 pt-3">
          <View className="flex-row gap-2.5">
            <Button label="Précédent" variant="secondary" onPress={() => go(index - 1)} disabled={index === 0} className="flex-1" />
            <Button label={last ? "Terminer" : "Suivant"} onPress={() => go(index + 1)} className="flex-1" />
          </View>
          <Text variant="caption" tone="soft" className="text-center">
            L&apos;écran reste allumé · balaie pour changer d&apos;étape
          </Text>
        </View>
      </SafeAreaView>
      {dialog}
    </NotebookPage>
  );
}
