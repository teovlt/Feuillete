import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import Catalogue from "@/app/dev/catalogue";
import { palettes, ThemeProvider, useTheme } from "@/theme";

import { mergeClasses } from "../Text";

jest.mock("expo-router", () => ({ router: { back: jest.fn(), canGoBack: () => false, replace: jest.fn() } }));

function SchemeProbe() {
  const { scheme, colors } = useTheme();
  return <Text>{`${scheme} ${colors.paper}`}</Text>;
}

describe("thème", () => {
  it("le ThemeProvider impose un schéma au sous-arbre", async () => {
    await render(
      <ThemeProvider scheme="dark">
        <SchemeProbe />
      </ThemeProvider>,
    );
    expect(screen.getByText(`dark ${palettes.dark.paper}`)).toBeOnTheScreen();
  });

  it("le catalogue de dev affiche tous les composants, en jour puis en nuit", async () => {
    await render(<Catalogue />);
    expect(screen.getByRole("header", { name: "Catalogue" })).toBeOnTheScreen();
    expect(screen.getByText("Cartes recette")).toBeOnTheScreen();
    expect(screen.getByText("Feuilles et messages")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("tab", { name: "Carnet de nuit" }));
    expect(screen.getByRole("tab", { name: "Carnet de nuit" })).toBeSelected();
    expect(screen.getByText("Jetons de docs/design/tokens.json, schéma nuit.")).toBeOnTheScreen();
  });
});

describe("Text", () => {
  it("la classe passée remplace celle du style dans le même groupe", () => {
    expect(mergeClasses("font-display text-[26px] leading-[30px] text-ink", "text-[23px] flex-1")).toBe(
      "font-display leading-[30px] text-ink text-[23px] flex-1",
    );
    expect(mergeClasses("font-body text-[13px]", "font-medium")).toBe("text-[13px] font-medium");
  });
});
