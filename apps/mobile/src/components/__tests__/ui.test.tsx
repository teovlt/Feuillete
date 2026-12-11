import { fireEvent, render, screen } from "@testing-library/react-native";

import { Mark } from "../Mark";
import { Button, Checkbox, Field } from "../ui";

describe("composants de base", () => {
  it("le tampon a un libellé pour le lecteur d'écran", async () => {
    await render(<Mark />);
    expect(screen.getByLabelText("Feuilleté")).toBeOnTheScreen();
  });

  it("le bouton déclenche son action et se bloque pendant le chargement", async () => {
    const onPress = jest.fn();
    const { rerender } = await render(<Button label="Créer mon carnet" onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Créer mon carnet" }));
    expect(onPress).toHaveBeenCalledTimes(1);

    await rerender(<Button label="Créer mon carnet" onPress={onPress} loading />);
    await fireEvent.press(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("la case à cocher annonce son état", async () => {
    const onChange = jest.fn();
    await render(
      <Checkbox checked={false} onChange={onChange}>
        <></>
      </Checkbox>,
    );
    await fireEvent.press(screen.getByRole("checkbox"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("le champ affiche son erreur", async () => {
    await render(<Field label="Email" value="" error="Adresse email invalide." />);
    expect(screen.getByLabelText("Email")).toBeOnTheScreen();
    expect(screen.getByText("Adresse email invalide.")).toBeOnTheScreen();
  });
});
