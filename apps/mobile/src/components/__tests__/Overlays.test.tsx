import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { BottomSheet, Dialog } from "../Sheet";
import { ToastProvider, useToast } from "../Toast";

describe("feuilles et dialogues", () => {
  it("la feuille du bas se ferme par la croix ou le voile", async () => {
    const onClose = jest.fn();
    await render(
      <BottomSheet visible onClose={onClose} title="Ajouter aux courses">
        <Text>Contenu</Text>
      </BottomSheet>,
    );
    expect(screen.getByRole("header", { name: "Ajouter aux courses" })).toBeOnTheScreen();
    // Le lecteur d'écran ne voit que la croix : la feuille est modale (le voile est masqué à l'accessibilité).
    expect(screen.getAllByRole("button", { name: "Fermer" })).toHaveLength(1);
    const close = screen.getAllByRole("button", { name: "Fermer", includeHiddenElements: true });
    expect(close).toHaveLength(2);
    await fireEvent.press(close[0]!);
    await fireEvent.press(close[1]!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("la feuille fermée n'affiche rien", async () => {
    await render(
      <BottomSheet visible={false} onClose={() => undefined} title="Filtres">
        <Text>Contenu</Text>
      </BottomSheet>,
    );
    expect(screen.queryByText("Contenu")).toBeNull();
  });

  it("le dialogue confirme ou annule", async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await render(
      <Dialog visible title="Supprimer cette recette ?" confirmLabel="Supprimer" destructive onConfirm={onConfirm} onCancel={onCancel} />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer" }));
    await fireEvent.press(screen.getByRole("button", { name: "Annuler" }));
    expect(onConfirm).toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();
  });
});

describe("toasts", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function Trigger({ variant }: { variant?: "success" | "error" }) {
    const toast = useToast();
    return (
      <Text
        accessibilityRole="button"
        onPress={() =>
          toast.show({ message: variant === "error" ? "Oups" : "Enregistrée dans ton carnet", variant, actionLabel: "Annuler" })
        }
      >
        Montrer
      </Text>
    );
  }

  it("un toast disparaît seul après 4 s", async () => {
    await render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    await fireEvent.press(screen.getByText("Montrer"));
    expect(screen.getByText("Enregistrée dans ton carnet")).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(4100);
    });
    expect(screen.queryByText("Enregistrée dans ton carnet")).toBeNull();
  });

  it("une erreur reste jusqu'à ce qu'on la ferme", async () => {
    await render(
      <ToastProvider>
        <Trigger variant="error" />
      </ToastProvider>,
    );
    await fireEvent.press(screen.getByText("Montrer"));
    await act(async () => {
      jest.advanceTimersByTime(10_000);
    });
    expect(screen.getByText("Oups")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Fermer le message" }));
    expect(screen.queryByText("Oups")).toBeNull();
  });

  it("l'action du toast le ferme", async () => {
    await render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    await fireEvent.press(screen.getByText("Montrer"));
    await fireEvent.press(screen.getByRole("button", { name: "Annuler" }));
    expect(screen.queryByText("Enregistrée dans ton carnet")).toBeNull();
  });

  it("useToast exige un ToastProvider", async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(renderHook(() => useToast())).rejects.toThrow("ToastProvider");
  });
});
