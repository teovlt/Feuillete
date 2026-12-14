import { type RecipeDetail } from "@feuillete/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import { dropOffline } from "@/features/recipe/offline";
import { ApiError, isOfflineError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";

import { creationApi } from "./api";
import { deleteDraft, loadDraft, saveDraft } from "./draft-store";
import {
  type FieldErrors,
  findPhoto,
  firstErrorStep,
  formFromDetail,
  isBlank,
  newId,
  newRecipeForm,
  type PhotoState,
  type RecipeForm,
  restoreForm,
  serverErrors,
  toPayload,
  updatePhoto,
  validateForPublish,
  type WizardStep,
} from "./form";
import { type PickedPhoto, preparePhoto } from "./media";
import { type UploadFile, uploadPhoto } from "./upload";

/** Délais : enregistrement sur le téléphone presque tout de suite, synchronisation du brouillon un peu après. */
export const LOCAL_SAVE_MS = 400;
export const SERVER_SYNC_MS = 1500;
export const OFFLINE_RETRY_MS = 15_000;

export type SyncState =
  | { kind: "idle" }
  | { kind: "saving" }
  /** Brouillon à jour sur le serveur. */
  | { kind: "synced" }
  /** Pas de réseau : gardé sur le téléphone, nouvel essai plus tard. */
  | { kind: "offline" }
  | { kind: "error"; message: string };

export type SubmitResult =
  { ok: true; detail: RecipeDetail } | { ok: false; step: WizardStep | null; general: string | null; offline?: boolean };

type EditorState = {
  form: RecipeForm;
  /** Modifié dans cette session (ou repris d'un brouillon) : à enregistrer. */
  touched: boolean;
  /** Repris d'un brouillon gardé sur le téléphone. */
  restored: boolean;
  /** Corps envoyé au serveur lors de la dernière synchronisation réussie (JSON). */
  synced: string | null;
};

export const draftKeys = {
  all: (userId: string | null) => ["drafts", userId] as const,
  list: (userId: string | null) => ["drafts", userId, "list"] as const,
  one: (userId: string | null, id: string) => ["drafts", userId, "one", id] as const,
};

/**
 * Tout l'état de l'écran Créer / Modifier : formulaire, brouillon gardé sur le téléphone à chaque modification,
 * brouillon synchronisé avec le serveur (création idempotente), envoi des photos, publication, enregistrement et
 * suppression. Une recette déjà publiée n'est jamais modifiée en ligne tant qu'on n'a pas appuyé sur « Enregistrer ».
 */
export function useRecipeEditor(id: string, mode: "new" | "existing") {
  const { data: session } = useSession();
  const userId = session?.user.id ?? null;
  const queryClient = useQueryClient();

  const local = useQuery({
    queryKey: draftKeys.one(userId, id),
    queryFn: () => loadDraft(userId!, id),
    enabled: userId !== null,
    staleTime: Infinity,
    gcTime: 0,
  });
  const remote = useQuery({
    queryKey: ["recipes", userId, "editor", id],
    queryFn: () => creationApi.recipe(id),
    enabled: mode === "existing" && local.isSuccess && local.data === null,
    staleTime: 0,
    gcTime: 0,
  });

  const [state, setState] = useState<EditorState | null>(null);

  // Premier rendu utile : brouillon du téléphone d'abord (il a les dernières modifications), sinon le serveur.
  if (state === null && local.isSuccess) {
    if (local.data) {
      setState({ form: restoreForm(local.data.form), touched: true, restored: true, synced: local.data.syncedPayload });
    } else if (mode === "new") {
      setState({ form: newRecipeForm(id), touched: false, restored: false, synced: null });
    } else if (remote.data && remote.data.viewer.isAuthor) {
      const form = formFromDetail(remote.data);
      const synced = form.status === "draft" ? JSON.stringify(toPayload(form).body) : null;
      setState({ form, touched: false, restored: false, synced });
    }
  }

  const form = state?.form ?? null;
  const latest = useRef(state);
  const closed = useRef(false);
  useEffect(() => {
    latest.current = state;
  }, [state]);

  /* ───── Brouillon sur le téléphone ───── */

  const [localSavedAt, setLocalSavedAt] = useState<number | null>(null);
  const persist = useCallback(async () => {
    const current = latest.current;
    if (!userId || !current?.touched || closed.current) return;
    try {
      if (isBlank(current.form)) await deleteDraft(userId, current.form.id);
      else await saveDraft(userId, { form: current.form, syncedPayload: current.synced });
      setLocalSavedAt(Date.now());
      void queryClient.invalidateQueries({ queryKey: draftKeys.list(userId) });
    } catch {
      // Stockage plein ou indisponible : la synchronisation avec le serveur reste le filet.
    }
  }, [userId, queryClient]);

  useEffect(() => {
    if (!state?.touched) return;
    const t = setTimeout(() => void persist(), LOCAL_SAVE_MS);
    return () => clearTimeout(t);
  }, [state, persist]);

  // L'app passe en arrière-plan ou l'écran se ferme : on enregistre sans attendre.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") void persist();
    });
    return () => {
      sub.remove();
      void persist();
    };
  }, [persist]);

  /* ───── Brouillon sur le serveur ───── */

  const payload = useMemo(() => (form ? toPayload(form) : null), [form]);
  const payloadJson = payload ? JSON.stringify(payload.body) : null;
  const [sync, setSync] = useState<SyncState>({ kind: "idle" });
  const [syncTick, setSyncTick] = useState(0);
  const busy = useRef(false);

  const runSync = useCallback(async () => {
    const current = latest.current;
    if (!current || busy.current || closed.current) return;
    const { body } = toPayload(current.form);
    const json = JSON.stringify(body);
    if (current.form.status === "published" || !body.title || json === current.synced) return;
    busy.current = true;
    setSync({ kind: "saving" });
    try {
      if (current.form.status === "new") await creationApi.create({ ...body, id: current.form.id });
      else await creationApi.update(current.form.id, body);
      const next = (s: EditorState | null) =>
        s ? { ...s, synced: json, form: s.form.status === "new" ? { ...s.form, status: "draft" as const } : s.form } : s;
      latest.current = next(latest.current);
      setState(next);
      setSync({ kind: "synced" });
      void persist();
      void queryClient.invalidateQueries({ queryKey: ["recipes", userId, "mine"] });
    } catch (error) {
      if (isOfflineError(error)) {
        setSync({ kind: "offline" });
        setTimeout(() => setSyncTick((n) => n + 1), OFFLINE_RETRY_MS);
      } else {
        setSync({ kind: "error", message: error instanceof ApiError ? error.message : "Synchronisation impossible." });
      }
    } finally {
      busy.current = false;
      // Des modifications ont pu arriver pendant l'envoi.
      setSyncTick((n) => n + 1);
    }
  }, [persist, queryClient, userId]);

  useEffect(() => {
    if (!state?.touched || !payloadJson || state.form.status === "published" || payloadJson === state.synced) return;
    if (!payload?.body.title) return;
    const t = setTimeout(() => void runSync(), SERVER_SYNC_MS);
    return () => clearTimeout(t);
  }, [payload, payloadJson, state?.touched, state?.form.status, state?.synced, syncTick, runSync]);

  /* ───── Modifications ───── */

  const [showErrors, setShowErrors] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState<FieldErrors>({});

  const edit = useCallback((change: (form: RecipeForm) => RecipeForm) => {
    setServerFieldErrors((e) => (Object.keys(e).length ? {} : e));
    setState((s) => (s ? { ...s, touched: true, form: change(s.form) } : s));
  }, []);

  // Après une première tentative de publication, les erreurs suivent la saisie en direct.
  const errors = useMemo<FieldErrors>(
    () => (form && showErrors ? { ...validateForPublish(form), ...serverFieldErrors } : serverFieldErrors),
    [form, showErrors, serverFieldErrors],
  );

  /* ───── Photos ───── */

  const uploads = useRef(new Map<string, { abort: () => void; file?: UploadFile }>());

  const startUpload = useCallback(
    async (photoId: string, picked: PickedPhoto) => {
      const patch = (change: Partial<PhotoState>) => edit((f) => updatePhoto(f, photoId, (p) => ({ ...p, ...change })));
      patch({ status: "uploading", progress: 0, error: null });
      try {
        const file = uploads.current.get(photoId)?.file ?? (await preparePhoto(picked));
        const task = uploadPhoto(file, (progress) => patch({ progress }));
        uploads.current.set(photoId, { abort: task.abort, file });
        const result = await task.promise;
        patch({ status: "done", key: result.key, url: result.url, progress: 1 });
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code === "ABORTED") return;
        patch({ status: "error", progress: 0, error: error instanceof Error ? error.message : "Envoi impossible." });
      }
    },
    [edit],
  );

  /** Ajoute une photo (couverture si `stepId` est absent) et l'envoie aussitôt. */
  const addPhoto = useCallback(
    (picked: PickedPhoto, stepId?: string) => {
      const photo: PhotoState = { id: newId(), uri: picked.uri, key: null, url: null, status: "uploading", progress: 0, error: null };
      edit((f) =>
        stepId ? { ...f, steps: f.steps.map((s) => (s.id === stepId ? { ...s, photo } : s)) } : { ...f, photos: [...f.photos, photo] },
      );
      void startUpload(photo.id, picked);
    },
    [edit, startUpload],
  );

  const retryPhoto = useCallback(
    (photoId: string) => {
      const photo = latest.current ? findPhoto(latest.current.form, photoId) : null;
      if (photo?.uri) void startUpload(photoId, { uri: photo.uri, width: 0, height: 0 });
    },
    [startUpload],
  );

  const removePhoto = useCallback(
    (photoId: string) => {
      uploads.current.get(photoId)?.abort();
      uploads.current.delete(photoId);
      edit((f) => updatePhoto(f, photoId, () => null));
    },
    [edit],
  );

  /* ───── Publier, enregistrer, supprimer ───── */

  const [submitting, setSubmitting] = useState<"publish" | "delete" | null>(null);

  const finish = useCallback(async () => {
    closed.current = true;
    if (userId) await deleteDraft(userId, id).catch(() => undefined);
    // Les requêtes de cet écran ne sont pas relancées : il se ferme, et les relire le ferait repasser en chargement.
    const notThisEditor = (q: { queryKey: readonly unknown[] }) => q.queryKey[2] !== "editor" && q.queryKey[2] !== "one";
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: draftKeys.all(userId), predicate: notThisEditor }),
      queryClient.invalidateQueries({ queryKey: ["recipes"], predicate: notThisEditor }),
      queryClient.invalidateQueries({ queryKey: ["feed"] }),
      queryClient.invalidateQueries({ queryKey: ["me"] }),
    ]);
  }, [id, queryClient, userId]);

  /** Publier un brouillon, ou enregistrer les modifications d'une recette publiée. */
  const submit = useCallback(async (): Promise<SubmitResult> => {
    const current = latest.current;
    if (!current) return { ok: false, step: null, general: null };
    setShowErrors(true);
    const local = validateForPublish(current.form);
    if (Object.keys(local).length) return { ok: false, step: firstErrorStep(local), general: null };

    const p = toPayload(current.form);
    setSubmitting("publish");
    busy.current = true;
    try {
      let detail: RecipeDetail;
      if (current.form.status === "new") {
        await creationApi.create({ ...p.body, id: current.form.id });
        setState((s) => (s ? { ...s, form: { ...s.form, status: "draft" } } : s));
        detail = await creationApi.publish(current.form.id);
      } else if (current.form.status === "draft") {
        await creationApi.update(current.form.id, p.body);
        detail = await creationApi.publish(current.form.id);
      } else {
        detail = await creationApi.update(current.form.id, p.body);
      }
      await finish();
      return { ok: true, detail };
    } catch (error) {
      if (isOfflineError(error)) return { ok: false, step: null, general: null, offline: true };
      const mapped = serverErrors(error, p);
      setServerFieldErrors(mapped.fields);
      return { ok: false, step: firstErrorStep(mapped.fields), general: mapped.general };
    } finally {
      busy.current = false;
      setSubmitting(null);
    }
  }, [finish]);

  /** Supprimer la recette (ou jeter un brouillon jamais envoyé). */
  const remove = useCallback(async (): Promise<{ ok: true } | { ok: false; message: string }> => {
    const current = latest.current;
    if (!current) return { ok: false, message: "Rien à supprimer." };
    setSubmitting("delete");
    try {
      for (const task of uploads.current.values()) task.abort();
      // Un brouillon jamais synchronisé n'existe que sur le téléphone ; sinon on le supprime en ligne.
      if (current.form.status !== "new") await creationApi.remove(current.form.id);
      // La fiche supprimée ne doit pas être relue (404) par l'écran recette encore monté sous l'éditeur.
      const recipeId = current.form.id;
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] === "recipes" && q.queryKey.includes(recipeId) });
      if (userId) void dropOffline(userId, recipeId);
      await finish();
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message: isOfflineError(error)
          ? "Pas de réseau : réessaie quand tu seras connecté."
          : error instanceof ApiError
            ? error.message
            : "Suppression impossible.",
      };
    } finally {
      setSubmitting(null);
    }
  }, [finish, queryClient, userId]);

  /** Oublier les modifications gardées sur le téléphone et repartir de la version en ligne. */
  const discardLocal = useCallback(async () => {
    if (userId) await deleteDraft(userId, id);
    setShowErrors(false);
    setServerFieldErrors({});
    setState(null);
    await queryClient.resetQueries({ queryKey: draftKeys.one(userId, id) });
  }, [id, queryClient, userId]);

  /* ───── Chargement ───── */

  const notAuthor = remote.data !== undefined && !remote.data.viewer.isAuthor;
  const loadError = remote.isError
    ? remote.error
    : notAuthor
      ? new ApiError(403, "FORBIDDEN", "Seul l'auteur peut modifier cette recette.")
      : null;

  return {
    form,
    restored: state?.restored ?? false,
    loading: state === null && !loadError,
    loadError,
    retryLoad: () => void remote.refetch(),
    edit,
    errors,
    sync,
    localSavedAt,
    addPhoto,
    retryPhoto,
    removePhoto,
    submit,
    remove,
    discardLocal,
    submitting,
  };
}

export type RecipeEditorApi = ReturnType<typeof useRecipeEditor>;
