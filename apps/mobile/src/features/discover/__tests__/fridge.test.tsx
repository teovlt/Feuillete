import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import Fridge from "@/app/fridge";
import RecipePlaceholder from "@/app/recipe/[id]";
import { missingLabel } from "@/features/discover/fridge";
import { ApiError, api } from "@/lib/api";
import { me, recipe } from "@/test/discover";
import { renderScreen } from "@/test/render";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: "00000000-0000-4000-8000-000000000001" }),
}));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }), signOut: jest.fn() }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return { ...actual, api: { me: jest.fn(), fridge: jest.fn(), ingredients: jest.fn(), recipe: jest.fn() } };
});

const mockApi = api as unknown as Record<"me" | "fridge" | "ingredients" | "recipe", jest.Mock>;
const mockRouter = router as unknown as Record<"push", jest.Mock>;

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.me.mockResolvedValue(me());
  mockApi.ingredients.mockResolvedValue({ items: [] });
  mockApi.fridge.mockResolvedValue({ items: [] });
});

describe("Dans mon frigo", () => {
  it("les étiquettes suivent la spec", () => {
    expect(missingLabel({ missingCount: 0, missing: [] }).text).toBe("Tu as tout");
    expect(missingLabel({ missingCount: 1, missing: ["crème"] }).text).toBe("Il manque : crème");
    expect(missingLabel({ missingCount: 3, missing: ["a", "b", "c"] })).toEqual({
      text: "Il manque 3 ingrédients",
      spoken: "il manque 3 ingrédients : a, b, c",
    });
  });

  it("vide : invite à ajouter des ingrédients et rappelle les ingrédients de base", async () => {
    await renderScreen(<Fridge />);
    expect(screen.getByText("Qu'y a-t-il dans ton frigo ?")).toBeOnTheScreen();
    expect(await screen.findByText("Pas besoin d'ajouter sel, poivre, huile : on les compte comme acquis.")).toBeOnTheScreen();
    expect(mockApi.fridge).not.toHaveBeenCalled();
  });

  it("je saisis ce que j'ai et j'obtiens les recettes faisables, triées", async () => {
    mockApi.fridge.mockResolvedValue({
      items: [
        { recipe: recipe(1, { title: "Poireaux vinaigrette" }), missingCount: 0, missing: [] },
        { recipe: recipe(2, { title: "Quiche poireaux-lardons" }), missingCount: 1, missing: ["pâte brisée"] },
        { recipe: recipe(3, { title: "Flammekueche" }), missingCount: 2, missing: ["pâte à pain", "oignon"] },
      ],
    });
    await renderScreen(<Fridge />);
    const field = screen.getByLabelText("Ce que tu as");
    await fireEvent.changeText(field, "poireaux, lardons");
    await fireEvent(field, "submitEditing");
    await waitFor(() => expect(mockApi.fridge).toHaveBeenCalledWith(["poireaux", "lardons"]));
    expect(await screen.findByText("Tu as tout")).toBeOnTheScreen();
    expect(screen.getByText("Il manque : pâte brisée")).toBeOnTheScreen();
    expect(screen.getByText("Il manque 2 ingrédients")).toBeOnTheScreen();
    expect(screen.getByText("3 recettes possibles")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Flammekueche.*il manque 2 ingrédients : pâte à pain, oignon$/ })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: /^Poireaux vinaigrette/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/recipe/[id]", params: { id: recipe(1).id } });

    // Retirer un ingrédient relance la recherche.
    await fireEvent.press(screen.getByRole("button", { name: "Retirer lardons" }));
    await waitFor(() => expect(mockApi.fridge).toHaveBeenLastCalledWith(["poireaux"]));
  });

  it("propose des ingrédients du référentiel pendant la saisie", async () => {
    mockApi.ingredients.mockResolvedValue({
      items: [{ id: "00000000-0000-4000-8000-0000000000aa", name: "Poireau", plural: "poireaux", aisle: "produce" }],
    });
    await renderScreen(<Fridge />);
    await fireEvent.changeText(screen.getByLabelText("Ce que tu as"), "poi");
    await fireEvent.press(await screen.findByRole("togglebutton", { name: "Poireau" }));
    await waitFor(() => expect(mockApi.fridge).toHaveBeenCalledWith(["Poireau"]));
  });

  it("rien de faisable, ou pas de réseau", async () => {
    await renderScreen(<Fridge />);
    const field = screen.getByLabelText("Ce que tu as");
    await fireEvent.changeText(field, "caviar");
    await fireEvent(field, "submitEditing");
    expect(await screen.findByText("Rien de faisable avec ça")).toBeOnTheScreen();

    mockApi.fridge.mockRejectedValueOnce(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await fireEvent.changeText(field, "truffe");
    await fireEvent(field, "submitEditing");
    expect(await screen.findByText("Pas de réseau")).toBeOnTheScreen();
  });
});

describe("fiche provisoire", () => {
  it("affiche le titre et annonce le lot 3", async () => {
    mockApi.recipe.mockResolvedValue({ ...recipe(1, { title: "Gratin de Mamie" }) });
    await renderScreen(<RecipePlaceholder />);
    expect(await screen.findByText("Gratin de Mamie")).toBeOnTheScreen();
    expect(mockApi.recipe).toHaveBeenCalledWith("00000000-0000-4000-8000-000000000001");
  });
});
