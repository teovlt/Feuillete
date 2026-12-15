/**
 * État du formulaire de création (écrans 25 à 28, parcours P4) et règles pures : saisie libre des ingrédients
 * analysée en direct, minuteurs détectés dans les étapes, préparation de l'envoi, erreurs rattachées aux champs.
 * Rien ici ne parle au réseau ni au stockage : tout se teste sans écran.
 */
import {
  type Budget,
  detectTimer,
  type Diet,
  type Difficulty,
  type DishType,
  formatAmount,
  LIMITS,
  parseIngredientLine,
  type ParsedIngredientLine,
  type RecipeCreateInput,
  type RecipeDetail,
  recipeInputSchema,
  UNIT_LABELS,
  type Visibility,
} from "@feuillete/shared";
import { type z } from "zod";

import { ApiError } from "@/lib/api";

/* ───────────── Types ───────────── */

export type PhotoState = {
  /** Identifiant local (une photo peut être en cours d'envoi, sans clé serveur). */
  id: string;
  /** Aperçu local (fichier du téléphone) ; null pour une photo déjà en ligne. */
  uri: string | null;
  /** Clé renvoyée par POST /v1/uploads, une fois l'envoi fini. */
  key: string | null;
  url: string | null;
  status: "uploading" | "done" | "error";
  /** Avancement de l'envoi, de 0 à 1. */
  progress: number;
  error: string | null;
};

export type IngredientEntry =
  /** Titre de groupe (« pour la pâte ») : s'applique aux lignes qui suivent. */
  | { kind: "group"; id: string; label: string }
  | {
      kind: "line";
      id: string;
      /** Ce que la personne a tapé : « 200 g de farine ». La quantité, l'unité et le nom en sont tirés. */
      text: string;
      /** Ingrédient du référentiel choisi dans les suggestions, tant que le nom tapé n'a pas changé. */
      ingredientId: string | null;
      linkedName: string | null;
      /** Ingrédient principal : décide si la recette est « de saison ». */
      isMain: boolean;
    };
export type IngredientLineEntry = Extract<IngredientEntry, { kind: "line" }>;

/** auto : minuteur tiré du texte (« 10 min ») ; manual : durée choisie ; off : pas de minuteur. */
export type TimerMode = "auto" | "manual" | "off";

export type StepEntry = { id: string; text: string; timer: TimerMode; timerSeconds: number | null; photo: PhotoState | null };

export type RecipeStatus = "new" | "draft" | "published";

export type RecipeForm = {
  /** Identifiant de la recette : choisi par l'app pour une nouvelle recette (création idempotente). */
  id: string;
  /** new : pas encore sur le serveur ; draft : brouillon synchronisé ; published : recette publiée. */
  status: RecipeStatus;
  title: string;
  /** Saisis en texte (champ numérique) : vide tant que rien n'est tapé. */
  prepMinutes: string;
  cookMinutes: string;
  servings: number;
  difficulty: Difficulty;
  budget: Budget;
  dishType: DishType;
  diets: Diet[];
  visibility: Visibility;
  tip: string;
  photos: PhotoState[];
  ingredients: IngredientEntry[];
  steps: StepEntry[];
};

/* ───────────── Création ───────────── */

/** Identifiant UUID v4 : celui du système s'il existe, sinon tiré au hasard (il sert d'identifiant, pas de secret). */
export function newId(): string {
  const native = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID;
  if (native) return native.call((globalThis as { crypto?: unknown }).crypto);
  const hex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16));
  hex[12] = "4";
  hex[16] = ((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16);
  const h = hex.join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const emptyLine = (text = ""): IngredientLineEntry => ({
  kind: "line",
  id: newId(),
  text,
  ingredientId: null,
  linkedName: null,
  isMain: false,
});
export const emptyStep = (text = ""): StepEntry => ({ id: newId(), text, timer: "auto", timerSeconds: null, photo: null });

/** Nouvelle recette : réglages courants préremplis, une ligne d'ingrédient et une étape vides. */
export function newRecipeForm(id = newId()): RecipeForm {
  return {
    id,
    status: "new",
    title: "",
    prepMinutes: "",
    cookMinutes: "",
    servings: 4,
    difficulty: "easy",
    budget: 1,
    dishType: "main",
    diets: [],
    visibility: "public",
    tip: "",
    photos: [],
    ingredients: [emptyLine()],
    steps: [emptyStep()],
  };
}

/** Rien n'a été saisi : inutile de garder un brouillon. */
export function isBlank(form: RecipeForm): boolean {
  return (
    form.status === "new" &&
    !form.title.trim() &&
    !form.prepMinutes &&
    !form.cookMinutes &&
    !form.tip.trim() &&
    form.photos.length === 0 &&
    form.ingredients.every((e) => (e.kind === "line" ? !e.text.trim() : !e.label.trim())) &&
    form.steps.every((s) => !s.text.trim() && !s.photo)
  );
}

/* ───────────── Ingrédients ───────────── */

/** Remet une ligne structurée en texte, sous une forme que parseIngredientLine relit à l'identique. */
export function lineText(line: Pick<ParsedIngredientLine, "quantity" | "unit" | "name" | "note">): string {
  const note = line.note ? ` (${line.note})` : "";
  if (line.unit === "to_taste") return `${line.name} à volonté${note}`;
  const amount = line.quantity === null ? (line.unit ? UNIT_LABELS[line.unit].one : "") : formatAmount(line);
  return `${amount ? `${amount} ` : ""}${line.name}${note}`;
}

export type LineAnalysis = { parsed: ParsedIngredientLine; problem: string | null };

/** Analyse en direct d'une ligne : quantité, unité, ingrédient, précision, et ce qui l'empêche d'être retenue. */
export function analyseLine(text: string): LineAnalysis {
  const parsed = parseIngredientLine(text);
  let problem: string | null = null;
  if (!text.trim()) problem = null;
  else if (!parsed.name) problem = "Il manque l'ingrédient : « 200 g de farine ».";
  else if (parsed.name.length > 80) problem = "Nom trop long (80 caractères maximum).";
  else if (parsed.quantity !== null && parsed.quantity > 100000) problem = "Quantité trop grande.";
  else if (parsed.note && parsed.note.length > 120) problem = "Précision trop longue (120 caractères maximum).";
  return { parsed, problem };
}

/** L'ingrédient choisi dans les suggestions vaut tant que le nom tapé est le sien. */
export function linkedIngredientId(entry: IngredientLineEntry, parsed: ParsedIngredientLine): string | null {
  if (!entry.ingredientId || !entry.linkedName) return null;
  return entry.linkedName.toLowerCase() === parsed.name.toLowerCase() ? entry.ingredientId : null;
}

/** Choisir une suggestion du référentiel : le nom de la ligne devient le sien, quantité et unité restent. */
export function applySuggestion(entry: IngredientLineEntry, suggestion: { id: string; name: string }): IngredientLineEntry {
  const parsed = parseIngredientLine(entry.text);
  const name = suggestion.name.toLowerCase();
  return { ...entry, text: lineText({ ...parsed, name }), ingredientId: suggestion.id, linkedName: name };
}

/**
 * Saisie rapide (texte collé, une ligne par ingrédient) : « Pour la pâte : » ou une ligne qui finit par « : »
 * devient un titre de groupe ; les puces (« - », « • ») et les lignes vides sont ignorées.
 */
export function splitPastedLines(text: string): IngredientEntry[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-•*·]|\d+[.)])\s+/, "").trim())
    .filter(Boolean)
    .map((l): IngredientEntry => {
      if (/:$/.test(l) || /^pour (?:la|le|les|l['’])\s/i.test(l)) {
        return { kind: "group", id: newId(), label: l.replace(/\s*:$/, "") };
      }
      return emptyLine(l);
    });
}

/* ───────────── Étapes ───────────── */

/** Minuteur retenu pour une étape (en secondes), selon le mode choisi. */
export function stepTimer(step: Pick<StepEntry, "text" | "timer" | "timerSeconds">): number | null {
  if (step.timer === "off") return null;
  if (step.timer === "manual") return step.timerSeconds;
  return detectTimer(step.text);
}

/** Déplace un élément d'une liste (réordonner les étapes). */
export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

/* ───────────── Depuis le serveur ───────────── */

const serverPhoto = (key: string, url: string | null): PhotoState => ({
  id: newId(),
  uri: null,
  key,
  url,
  status: "done",
  progress: 1,
  error: null,
});

/** Fiche du serveur → formulaire (modifier une recette ou reprendre un brouillon d'un autre téléphone). */
export function formFromDetail(detail: RecipeDetail): RecipeForm {
  const ingredients: IngredientEntry[] = [];
  let group: string | null = null;
  for (const line of detail.ingredients) {
    // Un titre vide remet les lignes suivantes hors groupe.
    if (line.group !== group) ingredients.push({ kind: "group", id: newId(), label: line.group ?? "" });
    group = line.group;
    ingredients.push({
      kind: "line",
      id: newId(),
      text: lineText(line),
      ingredientId: line.ingredientId,
      linkedName: line.ingredientId ? line.name.toLowerCase() : null,
      isMain: line.isMain,
    });
  }
  return {
    id: detail.id,
    status: detail.status,
    title: detail.title,
    prepMinutes: String(detail.prepMinutes),
    cookMinutes: String(detail.cookMinutes),
    servings: detail.servings,
    difficulty: detail.difficulty,
    budget: Math.min(3, Math.max(1, detail.budget)) as Budget,
    dishType: detail.dishType,
    diets: detail.diets as Diet[],
    visibility: detail.visibility,
    tip: detail.tip ?? "",
    photos: detail.photos.map((p) => serverPhoto(p.key, p.url)),
    ingredients: ingredients.length ? ingredients : [emptyLine()],
    steps: detail.steps.length
      ? detail.steps.map((s) => {
          const detected = detectTimer(s.text);
          const timer: TimerMode = s.timerSeconds === detected ? "auto" : s.timerSeconds ? "manual" : "off";
          return {
            id: newId(),
            text: s.text,
            timer,
            timerSeconds: s.timerSeconds,
            photo: s.photoKey ? serverPhoto(s.photoKey, s.photo) : null,
          };
        })
      : [emptyStep()],
  };
}

/* ───────────── Vers le serveur ───────────── */

const minutes = (value: string) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(1440, Math.max(0, n)) : 0;
};

export type Payload = {
  body: Omit<RecipeCreateInput, "id">;
  /** Identifiant local de chaque ligne et de chaque étape envoyée, dans l'ordre : pour rattacher les erreurs. */
  lineIds: string[];
  stepIds: string[];
};

/**
 * Corps envoyé à l'API. Pour un brouillon, les lignes qui ne passeraient pas la validation (ingrédient manquant,
 * étape vide) et les photos pas encore envoyées sont laissées de côté : l'enregistrement continu ne bloque jamais.
 */
export function toPayload(form: RecipeForm): Payload {
  const lineIds: string[] = [];
  const stepIds: string[] = [];
  const ingredients: Payload["body"]["ingredients"] = [];
  let group: string | null = null;
  for (const entry of form.ingredients) {
    if (entry.kind === "group") {
      group = entry.label.trim().slice(0, 60) || null;
      continue;
    }
    if (!entry.text.trim()) continue;
    const { parsed, problem } = analyseLine(entry.text);
    if (problem) continue;
    lineIds.push(entry.id);
    ingredients.push({
      ingredientId: linkedIngredientId(entry, parsed),
      name: parsed.name,
      quantity: parsed.quantity,
      unit: parsed.unit,
      note: parsed.note,
      group,
      isMain: entry.isMain,
    });
  }
  const steps: Payload["body"]["steps"] = [];
  for (const step of form.steps) {
    if (!step.text.trim()) continue;
    stepIds.push(step.id);
    steps.push({
      text: step.text.trim(),
      timerSeconds: stepTimer(step),
      photoKey: step.photo?.status === "done" ? step.photo.key : null,
    });
  }
  return {
    body: {
      title: form.title.trim(),
      prepMinutes: minutes(form.prepMinutes),
      cookMinutes: minutes(form.cookMinutes),
      servings: form.servings,
      difficulty: form.difficulty,
      budget: form.budget,
      dishType: form.dishType,
      diets: form.diets,
      visibility: form.visibility,
      tip: form.tip.trim() || null,
      photos: form.photos.filter((p) => p.status === "done" && p.key).map((p) => p.key!),
      ingredients,
      steps,
    },
    lineIds,
    stepIds,
  };
}

/* ───────────── Erreurs par champ ───────────── */

/**
 * Clés des erreurs : un champ (« title », « prepMinutes », « photos », « ingredients », « steps », « tip »…),
 * ou une ligne précise (« ingredients.<id local> », « steps.<id local> »).
 */
export type FieldErrors = Record<string, string>;

/** Les 4 écrans du parcours : Infos, Ingrédients, Étapes, Aperçu. */
export const WIZARD_STEPS = ["Infos", "Ingrédients", "Étapes", "Aperçu"] as const;
export type WizardStep = 0 | 1 | 2 | 3;

/** Écran qui porte un champ. */
export function stepOfField(key: string): WizardStep {
  if (key.startsWith("ingredients")) return 1;
  if (key.startsWith("steps") || key === "tip") return 2;
  return 0;
}

/** Premier écran qui a une erreur, dans l'ordre du parcours. */
export function firstErrorStep(errors: FieldErrors): WizardStep | null {
  const steps = Object.keys(errors).map(stepOfField);
  return steps.length ? (Math.min(...steps) as WizardStep) : null;
}

/** Messages de Zod sans texte métier (longueurs, nombres) : en français, au tutoiement. */
function frenchIssue(issue: z.core.$ZodIssue): string {
  if (issue.code === "too_big") return "C'est trop long.";
  if (issue.code === "too_small") return "C'est trop court.";
  if (issue.code === "invalid_type") return "Valeur manquante.";
  return "Valeur invalide.";
}

/** Rattache un chemin de l'API (« ingredients », 2, « name ») à la clé du champ dans le formulaire. */
function keyOfPath(path: (string | number)[], payload: Payload): string {
  const [head, index] = path;
  if ((head === "ingredients" || head === "steps") && index !== undefined) {
    const ids = head === "ingredients" ? payload.lineIds : payload.stepIds;
    const id = ids[Number(index)];
    if (id) return `${head}.${id}`;
  }
  return String(head ?? "form");
}

function addError(errors: FieldErrors, key: string, message: string) {
  if (errors[key] === undefined) errors[key] = message;
}

/** Ce qui empêche de publier, champ par champ (règles de l'API, plus une photo du plat et les envois en cours). */
export function validateForPublish(form: RecipeForm): FieldErrors {
  const errors: FieldErrors = {};
  const payload = toPayload(form);

  for (const entry of form.ingredients) {
    if (entry.kind !== "line") continue;
    const { problem } = analyseLine(entry.text);
    if (problem) addError(errors, `ingredients.${entry.id}`, problem);
  }
  const allPhotos = [...form.photos, ...form.steps.flatMap((s) => (s.photo ? [s.photo] : []))];
  // Une photo du plat au moins : sans elle, la carte n'affiche qu'une assiette vide dans les fils.
  if (form.photos.length === 0) addError(errors, "photos", "Ajoute au moins une photo du plat.");
  else if (allPhotos.some((p) => p.status === "uploading")) addError(errors, "photos", "Attends la fin de l'envoi des photos.");
  else if (allPhotos.some((p) => p.status === "error"))
    addError(errors, "photos", "Une photo n'a pas pu être envoyée : réessaie ou retire-la.");
  if (payload.body.prepMinutes + payload.body.cookMinutes === 0)
    addError(errors, "prepMinutes", "Indique le temps de préparation ou de cuisson.");

  const result = recipeInputSchema.safeParse(payload.body);
  if (!result.success) {
    for (const issue of result.error.issues) {
      const custom = issue.message && !/^(Too|Invalid|Expected)/.test(issue.message);
      addError(errors, keyOfPath(issue.path as (string | number)[], payload), custom ? issue.message : frenchIssue(issue));
    }
  }
  return errors;
}

export type ServerErrors = { fields: FieldErrors; general: string | null };

/**
 * Erreur de l'API → message sous le bon champ. RECIPE_INCOMPLETE et VALIDATION_ERROR donnent le chemin du champ
 * fautif ; les autres codes connus visent un champ ; le reste est un message général.
 */
export function serverErrors(error: unknown, payload: Payload): ServerErrors {
  if (!(error instanceof ApiError)) return { fields: {}, general: "Une erreur est survenue." };
  const fields: FieldErrors = {};
  if (error.code === "RECIPE_INCOMPLETE" && Array.isArray(error.details)) {
    for (const d of error.details as { path?: unknown; message?: unknown }[]) {
      if (Array.isArray(d.path) && typeof d.message === "string") addError(fields, keyOfPath(d.path as string[], payload), d.message);
    }
  } else if (error.code === "VALIDATION_ERROR" && Array.isArray(error.details)) {
    for (const d of error.details as { instancePath?: unknown; message?: unknown }[]) {
      if (typeof d.instancePath !== "string") continue;
      const path = d.instancePath.split("/").filter(Boolean);
      const message = typeof d.message === "string" && !/^(Too|Invalid|Expected)/.test(d.message) ? d.message : "Valeur invalide.";
      addError(fields, keyOfPath(path, payload), message);
    }
  } else if (error.code === "INVALID_PHOTO") {
    fields.photos = error.message;
  } else if (error.code === "UNKNOWN_INGREDIENT") {
    fields.ingredients = error.message;
  }
  if (Object.keys(fields).length) return { fields, general: null };
  if (error.code === "RECIPE_INCOMPLETE") return { fields: { form: error.message }, general: error.message };
  return { fields: {}, general: error.message };
}

/** Limites rappelées sous les champs. */
export const FORM_LIMITS = LIMITS;

/* ───────────── Photos ───────────── */

/** Applique un changement à une photo, qu'elle soit en couverture ou sur une étape. */
export function updatePhoto(form: RecipeForm, photoId: string, change: (p: PhotoState) => PhotoState | null): RecipeForm {
  return {
    ...form,
    photos: form.photos.flatMap((p) => (p.id === photoId ? (change(p) ?? []) : [p])),
    steps: form.steps.map((s) => (s.photo?.id === photoId ? { ...s, photo: change(s.photo) } : s)),
  };
}

export function findPhoto(form: RecipeForm, photoId: string): PhotoState | null {
  return form.photos.find((p) => p.id === photoId) ?? form.steps.find((s) => s.photo?.id === photoId)?.photo ?? null;
}

/** Brouillon relu après une fermeture de l'app : un envoi de photo interrompu doit être relancé. */
export function restoreForm(form: RecipeForm): RecipeForm {
  const interrupted = (p: PhotoState): PhotoState =>
    p.status === "uploading" ? { ...p, status: "error", progress: 0, error: "Envoi interrompu : réessaie." } : p;
  return {
    ...form,
    photos: form.photos.map(interrupted),
    steps: form.steps.map((s) => (s.photo ? { ...s, photo: interrupted(s.photo) } : s)),
  };
}
