import { formatAmount, isPantryStaple, type RecipeDetail, REPORT_REASONS, type ReportInput, type ReportReason } from "@feuillete/shared";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, Share, View } from "react-native";

import { Button } from "@/components/Button";
import { Stepper, TextArea, TextField } from "@/components/Field";
import { Loader } from "@/components/Loader";
import { ListRow } from "@/components/Rows";
import { Checkbox, Radio } from "@/components/Selection";
import { BottomSheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { useToast } from "@/components/Toast";
import { openRecipeEditor } from "@/features/creation/RecipeEditorScreen";
import { addRecipeToast, useAddRecipeToList } from "@/features/shopping/hooks";
import { errorMessage, isOfflineError } from "@/lib/api";
import { useMe } from "@/lib/me";

import { formatServings, scaleIngredients, SERVINGS_MAX, SERVINGS_MIN } from "./ingredients";
import { useCreateNotebook, useNotebooks, useReport, useToggleNotebook } from "./queries";

/* ───────────── Ajouter aux courses ───────────── */

/**
 * « Ajouter aux courses » (docs/SPEC.md, écran 24) : les portions, puis les ingrédients à cocher. Tout est coché
 * sauf les ingrédients de base de la personne (sel, huile… réglables), et on décoche ce qu'on a déjà.
 * Le serveur fusionne avec la liste existante.
 */
export function ShoppingSheet({
  recipe,
  servings: initialServings,
  visible,
  onClose,
}: {
  recipe: RecipeDetail;
  servings: number;
  visible: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  // Le hook de la liste de courses (lot 6) : ajout fusionné par le serveur, ou mis en file hors ligne.
  const add = useAddRecipeToList();
  const [servings, setServings] = useState(initialServings);
  const staples = useMe().data?.preferences.pantryStaples ?? [];
  // Ce que la personne a coché ou décoché à la main ; le reste suit la règle des ingrédients de base.
  const [picked, setPicked] = useState<Map<string, boolean>>(new Map());
  // Les portions de la fiche sont reprises à chaque ouverture.
  const [openedWith, setOpenedWith] = useState<number | null>(null);
  if (visible && openedWith !== initialServings) {
    setOpenedWith(initialServings);
    setServings(initialServings);
  }
  const lines = scaleIngredients(recipe.ingredients, recipe.servings, servings);
  const isChecked = (i: (typeof lines)[number]) => picked.get(i.id) ?? !isPantryStaple(i.name, staples);
  const selected = lines.filter(isChecked);

  const toggle = (i: (typeof lines)[number]) => setPicked((prev) => new Map(prev).set(i.id, !isChecked(i)));

  function submit() {
    add.mutate(
      {
        recipeId: recipe.id,
        servings,
        // Toujours la sélection exacte : un ingrédient de base recoché à la main doit être ajouté.
        ingredientIds: selected.map((i) => i.id),
      },
      {
        onSuccess: (outcome) => {
          onClose();
          setPicked(new Map());
          toast.show(
            outcome === "queued"
              ? addRecipeToast(outcome)
              : {
                  message: "Ajouté à tes courses",
                  detail: `${selected.length} ingrédient${selected.length > 1 ? "s" : ""} pour ${formatServings(servings)}`,
                  variant: "success",
                  actionLabel: "Voir",
                  onAction: () => router.navigate("/shopping"),
                },
          );
        },
      },
    );
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Ajouter aux courses"
      footer={
        <View className="gap-2">
          {add.isError ? (
            <Text variant="bodySmall" tone="tomato" accessibilityRole="alert">
              {isOfflineError(add.error) ? "Pas de réseau : réessaie dans un instant." : errorMessage(add.error)}
            </Text>
          ) : null}
          <Button
            label={selected.length ? `Ajouter ${selected.length} ingrédient${selected.length > 1 ? "s" : ""}` : "Aucun ingrédient coché"}
            icon="basket"
            onPress={submit}
            loading={add.isPending}
            disabled={selected.length === 0}
          />
        </View>
      }
    >
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="subtitle">Pour combien ?</Text>
        <Stepper label="Portions" value={servings} onChange={setServings} min={SERVINGS_MIN} max={SERVINGS_MAX} format={formatServings} />
      </View>
      <Text variant="bodySmall" tone="soft">
        Décoche ce que tu as déjà. Tes ingrédients de base sont décochés d'office.
      </Text>
      <ScrollView style={{ maxHeight: 320 }}>
        {lines.map((i) => {
          const amount = formatAmount(i);
          return <Checkbox key={i.id} checked={isChecked(i)} onChange={() => toggle(i)} label={amount ? `${amount} ${i.name}` : i.name} />;
        })}
      </ScrollView>
    </BottomSheet>
  );
}

/* ───────────── Ranger dans un carnet ───────────── */

/** Les carnets (« Soirs de semaine », « Noël ») : cocher range la recette, et on peut en créer un. */
export function NotebookSheet({ recipe, visible, onClose }: { recipe: RecipeDetail; visible: boolean; onClose: () => void }) {
  const toast = useToast();
  const notebooks = useNotebooks(visible);
  const toggle = useToggleNotebook(recipe);
  const create = useCreateNotebook();
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();

  function onToggle(notebookId: string, add: boolean) {
    toggle.mutate({ notebookId, add }, { onError: (e) => toast.show({ message: errorMessage(e), variant: "error" }) });
  }

  function onCreate() {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("Donne un nom à ton carnet.");
      return;
    }
    setNameError(undefined);
    create.mutate(trimmed, {
      onSuccess: (notebook) => {
        setName("");
        onToggle(notebook.id, true);
      },
      onError: (e) => setNameError(errorMessage(e)),
    });
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Ranger dans un carnet">
      {notebooks.isPending ? (
        <Loader label="Chargement de tes carnets" />
      ) : notebooks.isError ? (
        <View className="gap-2">
          <Text variant="bodySmall" tone="tomato">
            {isOfflineError(notebooks.error) ? "Pas de réseau." : errorMessage(notebooks.error)}
          </Text>
          <Button label="Réessayer" variant="secondary" size="sm" onPress={() => void notebooks.refetch()} />
        </View>
      ) : notebooks.data.items.length === 0 ? (
        <Text variant="bodySmall" tone="soft">
          Tu n&apos;as pas encore de carnet. Crée le premier ci-dessous.
        </Text>
      ) : (
        <ScrollView style={{ maxHeight: 280 }}>
          {notebooks.data.items.map((n) => {
            const inside = recipe.viewer.notebookIds.includes(n.id);
            return (
              <Checkbox
                key={n.id}
                checked={inside}
                onChange={() => onToggle(n.id, !inside)}
                label={`${n.name} (${n.recipeCount} recette${n.recipeCount > 1 ? "s" : ""})`}
                disabled={toggle.isPending}
              />
            );
          })}
        </ScrollView>
      )}
      <View className="gap-2">
        <TextField
          label="Nouveau carnet"
          placeholder="Soirs de semaine"
          value={name}
          onChangeText={setName}
          error={nameError}
          maxLength={60}
          returnKeyType="done"
          onSubmitEditing={onCreate}
        />
        <Button label="Créer et y ranger la recette" variant="secondary" icon="plus" onPress={onCreate} loading={create.isPending} />
      </View>
    </BottomSheet>
  );
}

/* ───────────── Signaler ───────────── */

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  spam: "Spam ou publicité",
  offensive: "Contenu choquant",
  harassment: "Harcèlement",
  copyright: "Droits d'auteur",
  other: "Autre chose",
};

const REPORT_TITLES: Record<ReportInput["targetType"], string> = {
  recipe: "Signaler la recette",
  comment: "Signaler le commentaire",
  stamp: "Signaler le tampon",
  user: "Signaler le profil",
};

/**
 * Signalement (recette, commentaire, profil) : un motif, une précision facultative. La réponse ne dit jamais qui a
 * signalé ni combien de fois (docs/SPEC.md §8) : on remercie, toujours de la même façon.
 */
export function ReportSheet({
  target,
  visible,
  onClose,
}: {
  target: Pick<ReportInput, "targetType" | "targetId"> | null;
  visible: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const report = useReport();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | undefined>();

  function close() {
    setReason(null);
    setDetails("");
    setError(undefined);
    report.reset();
    onClose();
  }

  function submit() {
    if (!target) return;
    if (!reason) {
      setError("Choisis un motif.");
      return;
    }
    setError(undefined);
    report.mutate(
      { ...target, reason, details: details.trim() || null },
      {
        onSuccess: () => {
          close();
          toast.show({ message: "Merci, on regarde", detail: "Ton signalement reste anonyme.", variant: "success" });
        },
      },
    );
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      title={REPORT_TITLES[target?.targetType ?? "recipe"]}
      footer={<Button label="Envoyer le signalement" icon="flag" onPress={submit} loading={report.isPending} />}
    >
      <View accessibilityRole="radiogroup" accessibilityLabel="Motif du signalement">
        {REPORT_REASONS.map((r) => (
          <Radio key={r} selected={reason === r} onSelect={() => setReason(r)} label={REPORT_REASON_LABELS[r]} />
        ))}
      </View>
      {error ? (
        <Text variant="bodySmall" tone="tomato" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <TextArea
        label="Précision (facultatif)"
        value={details}
        onChangeText={setDetails}
        maxLength={500}
        error={
          report.isError
            ? isOfflineError(report.error)
              ? "Pas de réseau : réessaie dans un instant."
              : errorMessage(report.error)
            : undefined
        }
      />
    </BottomSheet>
  );
}

/* ───────────── Partage et plus ───────────── */

/** Partage du lien de la recette (la page web s'ouvre dans l'app si elle est installée, avec un aperçu riche). */
export async function shareRecipe(recipe: Pick<RecipeDetail, "title" | "shareUrl">) {
  try {
    await Share.share({ title: recipe.title, message: `${recipe.title}, sur Feuilleté : ${recipe.shareUrl}`, url: recipe.shareUrl });
  } catch {
    // Feuille de partage fermée ou indisponible : rien à signaler.
  }
}

/** Le menu ⋯ de la fiche (docs/SPEC.md, écran 23) : partager, ranger dans un carnet, signaler. */
export function MoreSheet({
  recipe,
  visible,
  onClose,
  onNotebooks,
  onReport,
}: {
  recipe: RecipeDetail;
  visible: boolean;
  onClose: () => void;
  onNotebooks: () => void;
  onReport: () => void;
}) {
  const canReport = !recipe.viewer.isAuthor;
  return (
    <BottomSheet visible={visible} onClose={onClose} title={recipe.title}>
      {recipe.viewer.isAuthor ? (
        <ListRow
          icon="edit"
          label="Modifier la recette"
          onPress={() => {
            onClose();
            openRecipeEditor(recipe.id);
          }}
        />
      ) : null}
      <ListRow
        icon="share"
        label="Partager le lien"
        onPress={() => {
          onClose();
          void shareRecipe(recipe);
        }}
      />
      <ListRow
        icon="bookmark"
        label="Ranger dans un carnet"
        onPress={() => {
          onClose();
          onNotebooks();
        }}
        last={!canReport}
      />
      {canReport ? (
        <ListRow
          icon="flag"
          label="Signaler la recette"
          danger
          last
          onPress={() => {
            onClose();
            onReport();
          }}
        />
      ) : null}
    </BottomSheet>
  );
}
