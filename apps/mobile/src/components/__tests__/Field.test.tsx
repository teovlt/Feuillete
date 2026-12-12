import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";

import { PasswordField, SearchField, Stepper, TextArea, TextField } from "../Field";

describe("champs", () => {
  it("le champ porte son libellé, transmet la saisie et affiche son erreur", async () => {
    const onChangeText = jest.fn();
    await render(
      <TextField label="Temps" value="90 heures" onChangeText={onChangeText} error="C'est long, tu voulais dire 90 minutes ?" />,
    );
    const input = screen.getByLabelText("Temps");
    await fireEvent.changeText(input, "90");
    expect(onChangeText).toHaveBeenCalledWith("90");
    expect(screen.getByText("C'est long, tu voulais dire 90 minutes ?")).toBeOnTheScreen();
    expect(input.props.accessibilityHint).toBe("C'est long, tu voulais dire 90 minutes ?");
  });

  it("affiche l'aide quand il n'y a pas d'erreur", async () => {
    await render(<TextField label="Ville" hint="Visible sur ton profil." />);
    expect(screen.getByText("Visible sur ton profil.")).toBeOnTheScreen();
  });

  it("le mot de passe se montre et se masque", async () => {
    await render(<PasswordField label="Mot de passe" value="secret" />);
    expect(screen.getByLabelText("Mot de passe").props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Afficher le mot de passe" }));
    expect(screen.getByLabelText("Mot de passe").props.secureTextEntry).toBe(false);
    expect(screen.getByRole("button", { name: "Masquer le mot de passe" })).toBeOnTheScreen();
  });

  it("la recherche s'efface d'un geste", async () => {
    function Search() {
      const [q, setQ] = useState("poireaux");
      return <SearchField value={q} onChangeText={setQ} />;
    }
    await render(<Search />);
    await fireEvent.press(screen.getByRole("button", { name: "Effacer la recherche" }));
    expect(screen.getByLabelText("Rechercher").props.value).toBe("");
    expect(screen.queryByRole("button", { name: "Effacer la recherche" })).toBeNull();
  });

  it("la zone de texte compte les caractères", async () => {
    await render(<TextArea label="Ton astuce" value="Un peu plus de crème" maxLength={280} />);
    expect(screen.getByText("20 / 280")).toBeOnTheScreen();
  });

  it("le compteur reste entre ses bornes et se règle au lecteur d'écran", async () => {
    const onChange = jest.fn();
    const { rerender } = await render(<Stepper label="Portions" value={1} min={1} max={12} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Moins, Portions" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Plus, Portions" }));
    expect(onChange).toHaveBeenLastCalledWith(2);

    await rerender(<Stepper label="Portions" value={12} min={1} max={12} onChange={onChange} format={(v) => `${v} pers.`} />);
    expect(screen.getByRole("button", { name: "Plus, Portions" })).toBeDisabled();
    const adjustable = screen.getByRole("adjustable", { name: "Portions" });
    expect(adjustable.props.accessibilityValue.text).toBe("12 pers.");
    await fireEvent(adjustable, "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    expect(onChange).toHaveBeenLastCalledWith(11);
  });
});
