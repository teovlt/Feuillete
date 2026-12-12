import { fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";

import Create from "@/app/(tabs)/create";
import { creationApi } from "@/features/creation/api";
import { saveDraft } from "@/features/creation/draft-store";
import { ApiError } from "@/lib/api";
import { completeForm, memoryFiles } from "@/test/creation";
import { recipe } from "@/test/discover";
import { renderScreen } from "@/test/render";

jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true } }));
jest.mock("expo-file-system", () => jest.requireActual("@/test/creation").fileSystemMock());
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }), authClient: {} }));
jest.mock("@/features/creation/api", () => ({ creationApi: { myRecipes: jest.fn() } }));

const mockMine = (creationApi as unknown as { myRecipes: jest.Mock }).myRecipes;
const mockPush = router.push as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  memoryFiles.clear();
});

describe("Onglet Créer", () => {
  it("liste les brouillons du téléphone et du serveur, et les dernières recettes à modifier", async () => {
    const local = completeForm({ id: recipe(1).id, title: "Soupe du dimanche" });
    await saveDraft("u1", { form: local, syncedPayload: null });
    mockMine.mockImplementation(async (status: string) =>
      status === "draft"
        ? { items: [recipe(2, { title: "Brouillon d'ailleurs", updatedAt: "2026-01-01T10:00:00.000Z" })], nextCursor: null }
        : { items: [recipe(3, { title: "Gratin de mamie" })], nextCursor: null },
    );
    await renderScreen(<Create />);

    expect(await screen.findByText("Soupe du dimanche")).toBeOnTheScreen();
    expect(screen.getByText("Sur ce téléphone")).toBeOnTheScreen();
    expect(screen.getByText("Brouillon d'ailleurs")).toBeOnTheScreen();
    expect(await screen.findByText("Gratin de mamie")).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("Soupe du dimanche"));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/recipe-editor/[id]", params: { id: recipe(1).id } });
    await fireEvent.press(screen.getByRole("button", { name: "Nouvelle recette" }));
    expect(mockPush).toHaveBeenLastCalledWith("/recipe-editor/new");
  });

  it("hors ligne, montre les brouillons gardés sur le téléphone", async () => {
    await saveDraft("u1", { form: completeForm({ title: "Tarte du marché" }), syncedPayload: null });
    mockMine.mockRejectedValue(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await renderScreen(<Create />);
    expect(await screen.findByText("Hors ligne : tu vois les brouillons gardés sur ce téléphone.")).toBeOnTheScreen();
    expect(screen.getByText("Tarte du marché")).toBeOnTheScreen();
  });

  it("sans brouillon, le dit", async () => {
    mockMine.mockResolvedValue({ items: [], nextCursor: null });
    await renderScreen(<Create />);
    expect(await screen.findByText("Aucun brouillon")).toBeOnTheScreen();
  });
});
