import { fireEvent, render, screen } from "@testing-library/react-native";

import { Chip } from "../Chip";
import { Checkbox, Radio, Rating, Switch } from "../Selection";

describe("sélecteurs", () => {
  it("la puce de filtre annonce si elle est choisie", async () => {
    const onPress = jest.fn();
    await render(<Chip label="Végé" selected onPress={onPress} />);
    const chip = screen.getByRole("togglebutton", { name: "Végé" });
    // toBeChecked n'accepte pas le rôle togglebutton : on lit l'état annoncé.
    expect(chip.props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(chip);
    expect(onPress).toHaveBeenCalled();
  });

  it("la puce retirable se retire d'un appui", async () => {
    const onRemove = jest.fn();
    await render(<Chip label="Poireaux" onRemove={onRemove} />);
    await fireEvent.press(screen.getByRole("button", { name: "Retirer Poireaux" }));
    expect(onRemove).toHaveBeenCalled();
  });

  it("la puce désactivée ne réagit pas", async () => {
    const onPress = jest.fn();
    await render(<Chip label="Indisponible" disabled onPress={onPress} />);
    await fireEvent.press(screen.getByRole("togglebutton", { name: "Indisponible" }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("la case se coche et annonce l'état « en partie »", async () => {
    const onChange = jest.fn();
    const { rerender } = await render(<Checkbox label="Prévenir Léa" checked={false} onChange={onChange} />);
    await fireEvent.press(screen.getByRole("checkbox", { name: "Prévenir Léa" }));
    expect(onChange).toHaveBeenCalledWith(true);
    await rerender(<Checkbox label="Pour la pâte" checked={false} indeterminate onChange={onChange} />);
    expect(screen.getByRole("checkbox", { name: "Pour la pâte" })).toBePartiallyChecked();
  });

  it("le bouton radio et l'interrupteur annoncent leur état", async () => {
    const onSelect = jest.fn();
    const onValueChange = jest.fn();
    await render(
      <>
        <Radio label="Publique" selected onSelect={onSelect} />
        <Radio label="Juste moi" selected={false} onSelect={onSelect} />
        <Switch label="Notifications" value={false} onValueChange={onValueChange} />
      </>,
    );
    expect(screen.getByRole("radio", { name: "Publique" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "Juste moi" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    const toggle = screen.getByRole("switch", { name: "Notifications" });
    expect(toggle).not.toBeChecked();
    await fireEvent.press(toggle);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it("la note se donne en touchant une étoile, ou se lit", async () => {
    const onChange = jest.fn();
    const { rerender } = await render(<Rating value={2} onChange={onChange} />);
    expect(screen.getByRole("radio", { name: "2 sur 5" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "4 sur 5" }));
    expect(onChange).toHaveBeenCalledWith(4);
    await rerender(<Rating value={4.6} />);
    expect(screen.getByLabelText("Note : 4,6 sur 5")).toBeOnTheScreen();
  });
});
