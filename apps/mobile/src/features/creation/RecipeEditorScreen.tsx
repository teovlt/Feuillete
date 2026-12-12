import { router } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { BackHandler, Platform, ScrollView, View } from "react-native";

import { Button } from "@/components/Button";
import { Loader } from "@/components/Loader";
import { Screen } from "@/components/Screen";
import { Dialog } from "@/components/Sheet";
import { StampImpact } from "@/components/Stamp";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { TopBar } from "@/components/TopBar";
import { LoadError } from "@/features/discover/parts";
import { ApiError } from "@/lib/api";
import { useTheme } from "@/theme";

import { type FieldErrors, stepOfField, type WizardStep } from "./form";
import { InfoStep } from "./InfoStep";
import { IngredientsStep } from "./IngredientsStep";
import { SaveStatus, WizardProgress } from "./parts";
import { PreviewStep } from "./PreviewStep";
import { StepsStep } from "./StepsStep";
import { useRecipeEditor } from "./useRecipeEditor";

/** Délai du coup de tampon avant d'ouvrir la fiche publiée (DA §9 : 320 ms, plus le temps de le voir). */
export const CELEBRATION_MS = 900;

/** Ouvre l'écran de modification d'une recette ou d'un brouillon. Seul l'identifiant passe dans l'adresse. */
export function openRecipeEditor(id: string) {
  router.push({ pathname: "/recipe-editor/[id]", params: { id } });
}

function close() {
  if (router.canGoBack()) router.back();
  else router.replace("/create");
}

const errorSteps = (errors: FieldErrors): WizardStep[] => [
  ...new Set(
    Object.keys(errors)
      .filter((k) => k !== "form")
      .map(stepOfField),
  ),
];

/**
 * Créer ou modifier une recette en 3 étapes (infos → ingrédients → étapes) puis l'aperçu (parcours P4).
 * Tout est gardé sur le téléphone à chaque modification, et le brouillon est synchronisé avec le serveur.
 */
export function RecipeEditorScreen({ id, mode }: { id: string; mode: "new" | "existing" }) {
  const editor = useRecipeEditor(id, mode);
  const toast = useToast();
  const { colors } = useTheme();
  const [step, setStep] = useState<WizardStep>(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { form, errors } = editor;

  const go = (next: WizardStep) => {
    setStep(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  // Bouton retour d'Android : l'écran précédent du parcours d'abord, puis fermer (le brouillon est déjà gardé).
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step > 0 && !celebrating) {
        setStep((s) => (s - 1) as WizardStep);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [step, celebrating]);

  const title =
    mode === "new" || form?.status === "new" ? "Nouvelle recette" : form?.status === "draft" ? "Mon brouillon" : "Modifier la recette";
  const header = (
    <View className="gap-1 pb-2">
      <TopBar title={title} left="close" onLeft={close} />
      {form ? (
        <>
          <WizardProgress step={step} onSelect={go} withErrors={errorSteps(errors)} />
          <SaveStatus sync={editor.sync} savedLocally={editor.localSavedAt !== null} published={form.status === "published"} />
        </>
      ) : null}
    </View>
  );

  if (editor.loadError) {
    const forbidden = editor.loadError instanceof ApiError && (editor.loadError.status === 403 || editor.loadError.status === 404);
    return (
      <Screen section="carnet" header={header}>
        {forbidden ? (
          <LoadError
            error={editor.loadError}
            title={editor.loadError instanceof ApiError ? editor.loadError.message : undefined}
            onRetry={close}
          />
        ) : (
          <LoadError error={editor.loadError} title="Impossible d'ouvrir la recette" onRetry={editor.retryLoad} />
        )}
      </Screen>
    );
  }

  if (!form) {
    return (
      <Screen section="carnet" header={header}>
        <View className="items-center py-12">
          <Loader label="Ouverture de la recette" />
        </View>
      </Screen>
    );
  }

  const published = form.status === "published";

  const submit = async () => {
    const result = await editor.submit();
    if (result.ok) {
      if (published) {
        toast.show({ variant: "info", message: "Modifications enregistrées" });
        router.replace({ pathname: "/recipe/[id]", params: { id: result.detail.id } });
        return;
      }
      // Coup de tampon (DA §9), puis la fiche publiée.
      setCelebrating(true);
      setTimeout(() => {
        toast.show({ variant: "success", message: "Recette publiée", detail: "Elle est dans ton carnet." });
        router.replace({ pathname: "/recipe/[id]", params: { id: result.detail.id } });
      }, CELEBRATION_MS);
      return;
    }
    if (result.offline) {
      toast.show({
        variant: "offline",
        message: "Pas de réseau",
        detail: published
          ? "Tes modifications sont gardées sur ton téléphone : réessaie plus tard."
          : "Ta recette reste en brouillon sur ton téléphone : réessaie plus tard.",
      });
      return;
    }
    if (result.general) toast.show({ variant: "error", message: result.general });
    if (result.step !== null) go(result.step);
  };

  const remove = async () => {
    const result = await editor.remove();
    setConfirmDelete(false);
    if (!result.ok) {
      toast.show({ variant: "error", message: result.message });
      return;
    }
    toast.show({ variant: "info", message: form.status === "published" ? "Recette supprimée" : "Brouillon supprimé" });
    router.replace("/create");
  };

  const footer = (
    <View className="flex-row gap-3">
      {step > 0 ? <Button label="Retour" variant="secondary" onPress={() => go((step - 1) as WizardStep)} className="flex-1" /> : null}
      {step < 3 ? (
        <Button label={step === 2 ? "Aperçu" : "Suivant"} onPress={() => go((step + 1) as WizardStep)} className="flex-[2]" />
      ) : (
        <Button
          label={published ? "Enregistrer" : "Publier"}
          icon={published ? "check" : undefined}
          onPress={() => void submit()}
          loading={editor.submitting === "publish"}
          disabled={celebrating}
          className="flex-[2]"
        />
      )}
    </View>
  );

  return (
    <Screen section="carnet" header={header} footer={footer} scroll={false}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerClassName="gap-5 pb-8">
        {editor.restored ? (
          <View className="gap-1 rounded-card border-[1.5px] border-dashed border-ink bg-card p-3">
            <Text variant="bodySmall">
              {form.status === "published"
                ? "Tu reprends les modifications gardées sur ce téléphone (pas encore en ligne)."
                : "Brouillon repris là où tu l'avais laissé."}
            </Text>
            {form.status === "published" ? (
              <Button label="Revenir à la version en ligne" variant="ghost" size="sm" onPress={() => void editor.discardLocal()} />
            ) : null}
          </View>
        ) : null}
        {step === 0 ? <InfoStep form={form} errors={errors} editor={editor} /> : null}
        {step === 1 ? <IngredientsStep form={form} errors={errors} editor={editor} /> : null}
        {step === 2 ? <StepsStep form={form} errors={errors} editor={editor} /> : null}
        {step === 3 ? <PreviewStep form={form} errors={errors} onDelete={() => setConfirmDelete(true)} /> : null}
      </ScrollView>

      <Dialog
        visible={confirmDelete}
        title={form.status === "published" ? "Supprimer cette recette ?" : "Supprimer ce brouillon ?"}
        message={
          form.status === "published"
            ? "Elle disparaîtra de ton carnet et de celui des autres, avec ses tampons et ses commentaires. C'est définitif."
            : "Il sera effacé de ton carnet et de ce téléphone. C'est définitif."
        }
        confirmLabel="Supprimer"
        destructive
        loading={editor.submitting === "delete"}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />

      {celebrating ? (
        <View
          className="absolute inset-0 items-center justify-center gap-4"
          style={{ backgroundColor: colors.scrim }}
          accessibilityViewIsModal
          accessibilityLiveRegion="assertive"
        >
          <StampImpact size={140} label="Recette publiée" />
          <Text variant="title" tone="paper">
            Publiée !
          </Text>
        </View>
      ) : null}
    </Screen>
  );
}
