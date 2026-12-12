import { fireEvent, render, screen } from "@testing-library/react-native";

import { SegmentedControl, StepProgress, UnderlineTabs } from "../Tabs";
import { BrandBar, TabBar, TopBar } from "../TopBar";

const items = [
  { key: "home", label: "Accueil", icon: "home" as const },
  { key: "create", label: "Créer", icon: "plus" as const },
  { key: "profile", label: "Profil", icon: "user" as const },
];

describe("navigation", () => {
  it("la barre d'onglets annonce l'onglet actif et change d'onglet", async () => {
    const onSelect = jest.fn();
    await render(<TabBar items={items} active="home" onSelect={onSelect} />);
    expect(screen.getByRole("tab", { name: "Accueil" })).toBeSelected();
    await fireEvent.press(screen.getByRole("tab", { name: "Créer" }));
    await fireEvent.press(screen.getByRole("tab", { name: "Profil" }));
    expect(onSelect.mock.calls).toEqual([["create"], ["profile"]]);
  });

  it("les onglets soulignés et le sélecteur segmenté changent de valeur", async () => {
    const onTab = jest.fn();
    const onSeg = jest.fn();
    await render(
      <>
        <UnderlineTabs
          value="mine"
          onChange={onTab}
          options={[
            { key: "mine", label: "Mon carnet" },
            { key: "stamped", label: "Tamponnées" },
          ]}
        />
        <SegmentedControl
          value="foryou"
          onChange={onSeg}
          options={[
            { key: "foryou", label: "Pour toi" },
            { key: "friends", label: "Amis" },
          ]}
        />
      </>,
    );
    expect(screen.getByRole("tab", { name: "Mon carnet" })).toBeSelected();
    await fireEvent.press(screen.getByRole("tab", { name: "Tamponnées" }));
    await fireEvent.press(screen.getByRole("tab", { name: "Amis" }));
    expect(onTab).toHaveBeenCalledWith("stamped");
    expect(onSeg).toHaveBeenCalledWith("friends");
  });

  it("la barre du haut a la marque seule à gauche, ou un retour", async () => {
    const onBack = jest.fn();
    await render(
      <>
        <BrandBar />
        <TopBar title="Mes courses" onLeft={onBack} />
        <TopBar title="Mode cuisine" left="close" />
        <StepProgress current={3} total={6} />
      </>,
    );
    expect(screen.getByRole("image", { name: "Feuilleté" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Retour" }));
    expect(onBack).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Fermer" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Mes courses" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Étape 3 sur 6")).toBeOnTheScreen();
  });
});
