import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";

import ProfileTab from "@/app/(tabs)/profile";
import NotebookScreen from "@/app/notebook/[id]";
import { ApiError, api } from "@/lib/api";
import { renderScreen } from "@/test/render";
import { me, notebook, page, recipe } from "@/test/profile";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }), signOut: jest.fn() }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  const fns: Record<string, jest.Mock> = {};
  return { ...actual, api: new Proxy({}, { get: (_t, key: string) => (fns[key] ??= jest.fn()) }) };
});

const mockApi = api as unknown as Record<keyof typeof api, jest.Mock>;
const mockRouter = router as unknown as Record<"push" | "back", jest.Mock>;
const mockParams = useLocalSearchParams as jest.Mock;
const NOEL = notebook(1, { name: "Noël", recipeCount: 2 });

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.me.mockResolvedValue(me());
  mockApi.notebooks.mockResolvedValue({ items: [NOEL] });
  mockApi.notebookRecipes.mockResolvedValue(page([recipe(1, { title: "Bûche" }), recipe(2, { title: "Dinde farcie" })]));
  mockApi.saved.mockResolvedValue(page([recipe(3, { title: "Gratin enregistré" })]));
  mockApi.removeFromNotebook.mockResolvedValue({ ok: true });
  mockApi.addToNotebook.mockResolvedValue({ ok: true });
  mockApi.unsaveRecipe.mockResolvedValue({ ok: true });
  mockApi.renameNotebook.mockResolvedValue({ ...NOEL, name: "Fêtes" });
  mockApi.deleteNotebook.mockResolvedValue({ ok: true });
  mockApi.createNotebook.mockResolvedValue(notebook(2, { name: "Soirs de semaine", recipeCount: 0 }));
  mockApi.myRecipes.mockResolvedValue(page([]));
});

describe("Un carnet", () => {
  beforeEach(() => mockParams.mockReturnValue({ id: NOEL.id }));

  it("montre ses recettes ; en retirer une propose « Annuler », qui la remet", async () => {
    await renderScreen(<NotebookScreen />);
    expect(await screen.findByText("Noël")).toBeOnTheScreen();
    expect(await screen.findByText("Bûche")).toBeOnTheScreen();
    expect(mockApi.notebookRecipes).toHaveBeenCalledWith(NOEL.id, { cursor: undefined });

    await fireEvent.press(screen.getByRole("button", { name: "Retirer Bûche du carnet" }));
    expect(mockApi.removeFromNotebook).toHaveBeenCalledWith(NOEL.id, recipe(1).id);
    expect(await screen.findByText("Retirée de « Noël »")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Retirer Bûche du carnet" })).toBeNull());

    await fireEvent.press(screen.getByRole("button", { name: "Annuler" }));
    expect(mockApi.addToNotebook).toHaveBeenCalledWith(NOEL.id, recipe(1).id);
  });

  it("se renomme depuis ⋯ (nom vide refusé)", async () => {
    await renderScreen(<NotebookScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Options du carnet" }));
    await fireEvent.press(screen.getByRole("button", { name: "Renommer le carnet" }));
    const field = screen.getByLabelText("Nom du carnet");
    await fireEvent.changeText(field, "  ");
    await fireEvent.press(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Donne un nom à ton carnet.")).toBeOnTheScreen();
    expect(mockApi.renameNotebook).not.toHaveBeenCalled();

    await fireEvent.changeText(field, "Fêtes");
    await fireEvent.press(screen.getByRole("button", { name: "Enregistrer" }));
    expect(mockApi.renameNotebook).toHaveBeenCalledWith(NOEL.id, "Fêtes");
  });

  it("se supprime après confirmation (les recettes restent dans les favoris)", async () => {
    await renderScreen(<NotebookScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Options du carnet" }));
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer le carnet" }));
    const title = screen.getByRole("header", { name: "Supprimer « Noël » ?" });
    expect(screen.getByText("Le carnet disparaît, mais ses recettes restent dans tes favoris.")).toBeOnTheScreen();
    expect(mockApi.deleteNotebook).not.toHaveBeenCalled();
    const loads = mockApi.notebookRecipes.mock.calls.length;
    await fireEvent.press(within(title.parent!).getByRole("button", { name: "Supprimer le carnet" }));
    expect(mockApi.deleteNotebook).toHaveBeenCalledWith(NOEL.id);
    expect(await screen.findByText("Carnet supprimé")).toBeOnTheScreen();
    expect(mockRouter.back).toHaveBeenCalled();
    // La liste du carnet disparu n'est pas redemandée (l'API répondrait 404).
    expect(mockApi.notebookRecipes).toHaveBeenCalledTimes(loads);
  });

  it("une erreur de suppression s'affiche et le carnet reste", async () => {
    mockApi.deleteNotebook.mockRejectedValueOnce(new ApiError(500, "INTERNAL", "Le serveur a eu un souci."));
    await renderScreen(<NotebookScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Options du carnet" }));
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer le carnet" }));
    const title = screen.getByRole("header", { name: "Supprimer « Noël » ?" });
    await fireEvent.press(within(title.parent!).getByRole("button", { name: "Supprimer le carnet" }));
    expect(await screen.findByText("Le serveur a eu un souci.")).toBeOnTheScreen();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("carnet supprimé ailleurs : « Ce carnet n'existe plus »", async () => {
    mockApi.notebooks.mockResolvedValue({ items: [] });
    await renderScreen(<NotebookScreen />);
    expect(await screen.findByText("Ce carnet n'existe plus")).toBeOnTheScreen();
  });
});

describe("Tous mes favoris", () => {
  it("liste les recettes enregistrées ; retirer enlève le marque-page", async () => {
    mockParams.mockReturnValue({ id: "favoris" });
    await renderScreen(<NotebookScreen />);
    expect(await screen.findByText("Gratin enregistré")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Options du carnet" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Retirer Gratin enregistré de mes favoris" }));
    expect(mockApi.unsaveRecipe).toHaveBeenCalledWith(recipe(3).id);
    expect(await screen.findByText("Retirée de tes favoris")).toBeOnTheScreen();
  });
});

describe("Créer un carnet depuis le profil", () => {
  it("Favoris → Nouveau carnet → ouvre le carnet créé", async () => {
    await renderScreen(<ProfileTab />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Favoris" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Nouveau carnet" }));
    await fireEvent.press(screen.getByRole("button", { name: "Créer le carnet" }));
    expect(await screen.findByText("Donne un nom à ton carnet.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Nom du carnet"), "Soirs de semaine");
    await fireEvent.press(screen.getByRole("button", { name: "Créer le carnet" }));
    expect(mockApi.createNotebook).toHaveBeenCalledWith("Soirs de semaine");
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/notebook/[id]", params: { id: notebook(2).id } }));
  });
});
