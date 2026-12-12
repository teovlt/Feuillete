import { type Notebook } from "@feuillete/shared";
import { useState } from "react";

import { Button } from "@/components/Button";
import { TextField } from "@/components/Field";
import { BottomSheet } from "@/components/Sheet";
import { useCreateNotebook } from "@/features/recipe/queries";
import { errorMessage, isOfflineError, serverFieldError } from "@/lib/api";

import { useRenameNotebook } from "./queries";

/** Message d'une erreur sur le nom du carnet : celui du champ s'il y en a un, sinon hors ligne ou serveur. */
function nameError(error: unknown) {
  if (isOfflineError(error)) return "Pas de réseau : réessaie dans un instant.";
  return serverFieldError(error, "name") ?? errorMessage(error);
}

/** Feuille avec un seul champ « Nom du carnet » (création ou renommage). */
function NameSheet({
  visible,
  onClose,
  title,
  submitLabel,
  initial,
  loading,
  onSubmit,
  error,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  submitLabel: string;
  initial: string;
  loading: boolean;
  onSubmit: (name: string) => void;
  error?: string;
}) {
  const [name, setName] = useState(initial);
  const [localError, setLocalError] = useState<string | undefined>();
  // Le champ repart du nom courant à chaque ouverture.
  const [openedWith, setOpenedWith] = useState<string | null>(null);
  if (visible && openedWith !== initial) {
    setOpenedWith(initial);
    setName(initial);
    setLocalError(undefined);
  }
  if (!visible && openedWith !== null) setOpenedWith(null);

  function submit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setLocalError("Donne un nom à ton carnet.");
      return;
    }
    setLocalError(undefined);
    onSubmit(trimmed);
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={<Button label={submitLabel} onPress={submit} loading={loading} />}
    >
      <TextField
        label="Nom du carnet"
        placeholder="Soirs de semaine"
        value={name}
        onChangeText={setName}
        error={localError ?? error}
        maxLength={60}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={submit}
      />
    </BottomSheet>
  );
}

export function NewNotebookSheet({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated?: (notebook: Notebook) => void;
}) {
  const create = useCreateNotebook();
  return (
    <NameSheet
      visible={visible}
      onClose={() => {
        create.reset();
        onClose();
      }}
      title="Nouveau carnet"
      submitLabel="Créer le carnet"
      initial=""
      loading={create.isPending}
      error={create.isError ? nameError(create.error) : undefined}
      onSubmit={(name) =>
        create.mutate(name, {
          onSuccess: (notebook) => {
            create.reset();
            onClose();
            onCreated?.(notebook);
          },
        })
      }
    />
  );
}

export function RenameNotebookSheet({
  notebook,
  visible,
  onClose,
}: {
  notebook: Pick<Notebook, "id" | "name">;
  visible: boolean;
  onClose: () => void;
}) {
  const rename = useRenameNotebook();
  return (
    <NameSheet
      visible={visible}
      onClose={() => {
        rename.reset();
        onClose();
      }}
      title="Renommer le carnet"
      submitLabel="Enregistrer"
      initial={notebook.name}
      loading={rename.isPending}
      error={rename.isError ? nameError(rename.error) : undefined}
      onSubmit={(name) =>
        rename.mutate(
          { id: notebook.id, name },
          {
            onSuccess: () => {
              rename.reset();
              onClose();
            },
          },
        )
      }
    />
  );
}
