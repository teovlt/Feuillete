import { AISLE_LABELS, formatAmount, LIMITS, type ParsedLine } from "@feuillete/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Button } from "@/components/Button";
import { TextArea, TextField } from "@/components/Field";
import { Icon } from "@/components/Icon";
import { Text } from "@/components/Text";
import { useIngredientSuggestions } from "@/features/discover/queries";
import { isOfflineError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { useTheme } from "@/theme";

import { creationApi } from "./api";
import {
  analyseLine,
  applySuggestion,
  emptyLine,
  type FieldErrors,
  type IngredientEntry,
  type IngredientLineEntry,
  linkedIngredientId,
  newId,
  type RecipeForm,
  splitPastedLines,
} from "./form";
import { FieldError, SectionLabel, SmallIconButton } from "./parts";
import { type RecipeEditorApi } from "./useRecipeEditor";

/**
 * Rattache les lignes saisies au référentiel (POST /v1/ingredients/parse), une fois la frappe calmée.
 * Hors ligne, les lignes restent analysées sur le téléphone, sans le verdict « reconnu ».
 */
function useRecognition(texts: string[]) {
  const { data: session } = useSession();
  const userId = session?.user.id ?? null;
  const settled = useDebouncedValue(texts, 600);
  const lines = [...new Set(settled.map((t) => t.trim()).filter((t) => t && analyseLine(t).parsed.name))].slice(0, LIMITS.ingredientsMax);
  const query = useQuery({
    queryKey: ["ingredients", userId, "parse", [...lines].sort()],
    queryFn: () => creationApi.parseLines(lines),
    enabled: userId !== null && lines.length > 0,
    staleTime: 10 * 60_000,
    placeholderData: (previous) => previous,
  });
  const byInput = new Map<string, ParsedLine>((query.data?.items ?? []).map((l) => [l.input, l]));
  return { byInput, offline: query.isError && isOfflineError(query.error) };
}

/** Verdict d'une ligne : reconnue dans le référentiel, nouvelle (rangée en Divers), ou pas encore vérifiée. */
function LineStatus({ entry, recognized, offline }: { entry: IngredientLineEntry; recognized: ParsedLine | undefined; offline: boolean }) {
  const { colors } = useTheme();
  const { parsed, problem } = analyseLine(entry.text);
  if (!entry.text.trim() || problem) return null;
  const linked = linkedIngredientId(entry, parsed) !== null || Boolean(recognized?.ingredientId);
  const amount = formatAmount(parsed);
  const summary = [amount || "sans quantité", parsed.name, parsed.note].filter(Boolean).join(" · ");
  let verdict: { text: string; tone: "basil" | "tomato" | "soft"; icon: "check" | "alert" | "wifioff" | null };
  if (linked) verdict = { text: `Reconnu · ${AISLE_LABELS[recognized?.aisle ?? "misc"]}`, tone: "basil", icon: "check" };
  else if (recognized)
    verdict = { text: "Pas dans le référentiel : rangé en Divers, proposé à la modération", tone: "tomato", icon: "alert" };
  else if (offline) verdict = { text: "Hors ligne : vérifié au retour du réseau", tone: "soft", icon: "wifioff" };
  else verdict = { text: "", tone: "soft", icon: null };
  return (
    <View accessible accessibilityLabel={`Compris : ${summary}. ${verdict.text}`} className="gap-0.5 pl-1">
      <Text variant="bodySmall">
        <Text variant="bodySmall" className="font-semibold">
          {amount || "—"}
        </Text>
        {`  ${parsed.name}`}
        {parsed.note ? <Text variant="bodySmall" tone="soft">{`, ${parsed.note}`}</Text> : null}
      </Text>
      {verdict.text ? (
        <View className="flex-row items-center gap-1">
          {verdict.icon ? (
            <Icon
              name={verdict.icon}
              size={13}
              color={verdict.tone === "basil" ? colors.basil : verdict.tone === "tomato" ? colors.tomato : colors.inkSoft}
            />
          ) : null}
          <Text variant="caption" tone={verdict.tone} className="flex-1 font-semibold">
            {verdict.text}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Puce de suggestion : même dessin qu'une Chip, mais c'est une action (un bouton), pas un choix coché. */
function SuggestionChip({ name, onPress }: { name: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityHint="Remplace l'ingrédient de la ligne"
      onPress={onPress}
      className="min-h-12 justify-center"
    >
      {({ pressed }) => (
        <View
          className={`min-h-8 flex-row items-center gap-1.5 self-start rounded-full border-[1.5px] border-ink px-3 ${pressed ? "bg-mie" : "bg-card"}`}
        >
          <Icon name="plus" size={14} color={colors.ink} />
          <Text variant="bodySmall" className="font-medium" maxFontSizeMultiplier={1.6}>
            {name}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** Suggestions du référentiel pour la ligne en cours de saisie, si elle n'est pas déjà reconnue. */
function Suggestions({
  entry,
  recognized,
  onPick,
}: {
  entry: IngredientLineEntry;
  recognized: ParsedLine | undefined;
  onPick: (s: { id: string; name: string }) => void;
}) {
  const { parsed } = analyseLine(entry.text);
  const name = useDebouncedValue(parsed.name, 250);
  const suggestions = useIngredientSuggestions(name);
  // Déjà rattachée au référentiel (par une suggestion, ou reconnue par le serveur, pluriel compris) : rien à proposer.
  if (linkedIngredientId(entry, parsed) || recognized?.ingredientId) return null;
  const items = (suggestions.data?.items ?? []).filter((s) => s.name.toLowerCase() !== parsed.name.toLowerCase()).slice(0, 4);
  if (!items.length) return null;
  return (
    <View className="gap-0.5">
      <Text variant="caption" tone="soft">
        Tu voulais dire…
      </Text>
      <View accessibilityLabel="Suggestions d'ingrédients" className="flex-row flex-wrap gap-x-2">
        {items.map((s) => (
          <SuggestionChip key={s.id} name={s.name} onPress={() => onPick(s)} />
        ))}
      </View>
    </View>
  );
}

/**
 * Écran 26 · Ingrédients : saisie libre (« 200 g de farine ») analysée en direct en quantité, unité et
 * ingrédient, suggestions du référentiel, groupes (« pour la pâte »), ingrédients principaux (saison), et
 * saisie rapide de plusieurs lignes collées d'un coup.
 */
export function IngredientsStep({ form, errors, editor }: { form: RecipeForm; errors: FieldErrors; editor: RecipeEditorApi }) {
  const [focused, setFocused] = useState<string | null>(null);
  const [bulk, setBulk] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const lines = form.ingredients.filter((e): e is IngredientLineEntry => e.kind === "line");
  const recognition = useRecognition(lines.map((l) => l.text));
  const full = lines.length >= LIMITS.ingredientsMax;

  const setEntries = (change: (entries: IngredientEntry[]) => IngredientEntry[]) =>
    editor.edit((f) => ({ ...f, ingredients: change(f.ingredients) }));
  const patch = (id: string, change: (e: IngredientEntry) => IngredientEntry) =>
    setEntries((entries) => entries.map((e) => (e.id === id ? change(e) : e)));
  const remove = (id: string) =>
    setEntries((entries) => {
      const next = entries.filter((e) => e.id !== id);
      return next.some((e) => e.kind === "line") ? next : [...next, emptyLine()];
    });

  const addBulk = () => {
    const added = splitPastedLines(bulk);
    if (!added.length) return;
    // Les lignes vides laissées en attente sont remplacées par la saisie rapide.
    setEntries((entries) => [...entries.filter((e) => e.kind === "group" || e.text.trim()), ...added]);
    setBulk("");
    setBulkOpen(false);
  };

  const lineNumbers = new Map(lines.map((l, i) => [l.id, i + 1]));
  return (
    <View className="gap-4">
      <Text variant="note">tape comme tu parles : « 200 g de farine »</Text>
      <FieldError message={errors.ingredients} />

      <View className="gap-3">
        {form.ingredients.map((entry) => {
          if (entry.kind === "group") {
            return (
              <View key={entry.id} className="flex-row items-end gap-1 pt-2">
                <TextField
                  className="flex-1"
                  label="Groupe"
                  accessibilityLabel="Nom du groupe d'ingrédients"
                  value={entry.label}
                  onChangeText={(label) => patch(entry.id, (e) => ({ ...e, label }))}
                  placeholder="pour la pâte"
                  maxLength={60}
                  handwritten
                />
                <SmallIconButton icon="trash" label={`Retirer le groupe ${entry.label}`} onPress={() => remove(entry.id)} />
              </View>
            );
          }
          const n = lineNumbers.get(entry.id) ?? 0;
          const key = `ingredients.${entry.id}`;
          return (
            <View key={entry.id} className="gap-1.5">
              <View className="flex-row items-start gap-1">
                <TextField
                  className="flex-1"
                  accessibilityLabel={`Ingrédient ${n}`}
                  value={entry.text}
                  onChangeText={(text) => patch(entry.id, (e) => ({ ...e, text }))}
                  onFocus={() => setFocused(entry.id)}
                  placeholder={n === 1 ? "200 g de farine" : "2 œufs, sel à volonté…"}
                  autoCapitalize="none"
                  maxLength={200}
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => {
                    if (!full && entry.text.trim()) {
                      const next = emptyLine();
                      setEntries((entries) => {
                        const at = entries.findIndex((e) => e.id === entry.id);
                        return [...entries.slice(0, at + 1), next, ...entries.slice(at + 1)];
                      });
                      setFocused(next.id);
                    }
                  }}
                  autoFocus={focused === entry.id && !entry.text}
                  error={errors[key]}
                />
                <SmallIconButton
                  icon="star"
                  label={entry.isMain ? `Ingrédient ${n} principal, retirer` : `Marquer l'ingrédient ${n} comme principal`}
                  tone={entry.isMain ? "tomato" : "ink"}
                  onPress={() => patch(entry.id, (e) => (e.kind === "line" ? { ...e, isMain: !e.isMain } : e))}
                />
                <SmallIconButton icon="trash" label={`Retirer l'ingrédient ${n}`} onPress={() => remove(entry.id)} />
              </View>
              <LineStatus entry={entry} recognized={recognition.byInput.get(entry.text.trim())} offline={recognition.offline} />
              {focused === entry.id ? (
                <Suggestions
                  entry={entry}
                  recognized={recognition.byInput.get(entry.text.trim())}
                  onPick={(s) => patch(entry.id, (e) => (e.kind === "line" ? applySuggestion(e, s) : e))}
                />
              ) : null}
            </View>
          );
        })}
      </View>

      <Text variant="caption" tone="soft">
        ★ Ingrédient principal : sert à savoir si ta recette est de saison.
      </Text>

      <View className="flex-row flex-wrap gap-2">
        <Button
          label="Ajouter un ingrédient"
          icon="plus"
          variant="secondary"
          size="sm"
          disabled={full}
          onPress={() => {
            const next = emptyLine();
            setEntries((entries) => [...entries, next]);
            setFocused(next.id);
          }}
        />
        <Button
          label="Ajouter un groupe"
          variant="ghost"
          size="sm"
          onPress={() => setEntries((entries) => [...entries, { kind: "group", id: newId(), label: "" }])}
        />
      </View>
      {full ? (
        <Text variant="bodySmall" tone="soft">
          {LIMITS.ingredientsMax} ingrédients au maximum.
        </Text>
      ) : null}

      <View className="gap-2 border-t-[1.5px] border-dashed border-grid pt-4">
        <SectionLabel hint="Colle ta liste (une ligne par ingrédient) : on s'occupe du reste.">Saisie rapide</SectionLabel>
        {bulkOpen ? (
          <>
            <TextArea
              accessibilityLabel="Plusieurs ingrédients, un par ligne"
              value={bulk}
              onChangeText={setBulk}
              placeholder={"Pour la pâte :\n250 g de farine\n125 g de beurre\n1 pincée de sel"}
              autoCapitalize="none"
            />
            <Button label="Ajouter ces lignes" variant="secondary" size="sm" disabled={!bulk.trim()} onPress={addBulk} />
          </>
        ) : (
          <Button label="Coller plusieurs lignes" variant="ghost" size="sm" onPress={() => setBulkOpen(true)} />
        )}
      </View>
    </View>
  );
}
