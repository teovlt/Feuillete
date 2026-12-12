import { fireEvent, screen } from "@testing-library/react-native";

import StampScreen from "@/app/recipe/[id]/stamp";
import { ApiError, api } from "@/lib/api";
import { renderScreen } from "@/test/render";
import { RECIPE_ID, recipeDetail, stampOf } from "@/test/recipe";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: "00000000-0000-4000-8000-000000000001" }),
}));
jest.mock("expo-haptics", () => ({ impactAsync: jest.fn(async () => undefined), ImpactFeedbackStyle: { Light: "light" } }));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }) }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return { ...actual, api: { recipe: jest.fn(), stamp: jest.fn() } };
});

const mockApi = api as unknown as Record<"recipe" | "stamp", jest.Mock>;

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.recipe.mockResolvedValue(recipeDetail());
  mockApi.stamp.mockResolvedValue({ stamp: stampOf(1, { rating: 4 }), stampCount: 1, coffeeStain: false });
});

describe("Je l'ai fait", () => {
  it("tamponne avec une note, un avis, une astuce, et prévient l'auteur par défaut", async () => {
    await renderScreen(<StampScreen />);
    expect(await screen.findByText("Le gratin de poireaux de Mamie")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("radio", { name: "4 sur 5" }));
    await fireEvent.changeText(screen.getByLabelText("Ton avis (facultatif)"), "  Trop bon  ");
    await fireEvent.changeText(screen.getByLabelText("Ton astuce (facultatif)"), "Un peu de muscade");
    expect(screen.getByRole("checkbox", { name: "Prévenir Léa que je l'ai faite" })).toBeChecked();
    await fireEvent.press(screen.getByRole("button", { name: "Tamponner" }));

    expect(mockApi.stamp).toHaveBeenCalledWith(RECIPE_ID, { rating: 4, comment: "Trop bon", tip: "Un peu de muscade", notifyAuthor: true });
    expect(await screen.findByRole("header", { name: "Recette tamponnée" })).toBeOnTheScreen();
    expect(screen.getByText("première fois !")).toBeOnTheScreen();
    expect(screen.getByText("On prévient Léa.")).toBeOnTheScreen();
  });

  it("sans note ni prévenir l'auteur ; la 5ᵉ fois, la tache de café", async () => {
    mockApi.recipe.mockResolvedValue(recipeDetail({}, { stampCount: 4 }));
    mockApi.stamp.mockResolvedValue({ stamp: stampOf(1, { rating: null }), stampCount: 5, coffeeStain: true });
    await renderScreen(<StampScreen />);
    expect(await screen.findByText(/Déjà faite 4 fois/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("checkbox", { name: "Prévenir Léa que je l'ai faite" }));
    await fireEvent.press(screen.getByRole("button", { name: "Tamponner" }));
    expect(mockApi.stamp).toHaveBeenCalledWith(RECIPE_ID, { rating: null, comment: null, tip: null, notifyAuthor: false });
    expect(await screen.findByText("fait 5 fois !")).toBeOnTheScreen();
    expect(screen.getByText(/la tache de café apparaît sur ta fiche/)).toBeOnTheScreen();
  });

  it("l'erreur du serveur sur un champ s'affiche sous ce champ", async () => {
    mockApi.stamp.mockRejectedValue(
      new ApiError(400, "VALIDATION_ERROR", "Requête invalide.", [{ instancePath: "/comment", message: "Trop long" }]),
    );
    await renderScreen(<StampScreen />);
    await fireEvent.changeText(await screen.findByLabelText("Ton avis (facultatif)"), "Trop bon");
    await fireEvent.press(screen.getByRole("button", { name: "Tamponner" }));
    expect(await screen.findByText("Trop long")).toBeOnTheScreen();
    expect(screen.queryByText("Vérifie ta note et ton commentaire.")).toBeNull();
  });

  it("hors ligne : le tampon n'est pas parti, on le dit", async () => {
    mockApi.stamp.mockRejectedValue(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await renderScreen(<StampScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Tamponner" }));
    expect(await screen.findByText("Pas de réseau : ton tampon n'est pas parti, réessaie dans un instant.")).toBeOnTheScreen();
  });

  it("l'auteur ne peut pas tamponner sa propre recette", async () => {
    mockApi.recipe.mockResolvedValue(recipeDetail({}, { isAuthor: true }));
    await renderScreen(<StampScreen />);
    expect(await screen.findByText("C'est ta recette : seuls les autres peuvent la tamponner.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Tamponner" })).toBeNull();
  });
});
