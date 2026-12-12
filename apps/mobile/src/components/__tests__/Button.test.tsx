import { fireEvent, render, screen } from "@testing-library/react-native";

import { Button, IconButton, StampButton } from "../Button";

describe("Button", () => {
  it("déclenche son action", async () => {
    const onPress = jest.fn();
    await render(<Button label="Tamponner" onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Tamponner" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("ne fait rien quand il est désactivé, et l'annonce", async () => {
    const onPress = jest.fn();
    await render(<Button label="Enregistrer" variant="secondary" onPress={onPress} disabled />);
    const button = screen.getByRole("button", { name: "Enregistrer" });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("se bloque et annonce l'attente pendant le chargement", async () => {
    const onPress = jest.fn();
    await render(<Button label="Me connecter" onPress={onPress} loading />);
    const button = screen.getByRole("button", { name: "Me connecter" });
    expect(button).toBeBusy();
    expect(screen.getByLabelText("Me connecter, en cours")).toBeOnTheScreen();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe("IconButton", () => {
  it("porte un libellé, avec le nombre de nouveautés de la pastille", async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="bell" label="Notifications" badge={3} onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Notifications, 3 nouvelles" }));
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByText("3")).toBeOnTheScreen();
  });

  it("annonce l'état actif (enregistrée)", async () => {
    await render(<IconButton icon="bookmark" label="Enregistrer" active />);
    expect(screen.getByRole("button", { name: "Enregistrer" })).toBeSelected();
  });
});

describe("StampButton", () => {
  it("dit combien de personnes ont fait la recette et si je l'ai tamponnée", async () => {
    const onPress = jest.fn();
    const { rerender } = await render(<StampButton count={128} stamped={false} onPress={onPress} />);
    const toggle = screen.getByRole("togglebutton", { name: "Tamponner. 128 personnes l'ont faite" });
    // toBeChecked n'accepte pas le rôle togglebutton : on lit l'état annoncé.
    expect(toggle.props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(toggle);
    expect(onPress).toHaveBeenCalled();

    await rerender(<StampButton count={129} stamped onPress={onPress} />);
    expect(screen.getByRole("togglebutton", { name: "Tamponnée. 129 personnes l'ont faite" }).props.accessibilityState).toMatchObject({
      checked: true,
    });
  });
});
