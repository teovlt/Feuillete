import { fireEvent, screen, waitFor } from "@testing-library/react-native";

import CommentsScreen from "@/app/recipe/[id]/comments";
import { lea } from "@/dev/fixtures";
import { api } from "@/lib/api";
import { renderScreen } from "@/test/render";
import { commentOf, RECIPE_ID, recipeDetail } from "@/test/recipe";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: "00000000-0000-4000-8000-000000000001" }),
}));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u-hugo" } } }) }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return { ...actual, api: { recipe: jest.fn(), comments: jest.fn(), addComment: jest.fn(), deleteComment: jest.fn(), report: jest.fn() } };
});

const mockApi = api as unknown as Record<"recipe" | "comments" | "addComment" | "deleteComment" | "report", jest.Mock>;

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.recipe.mockResolvedValue(recipeDetail());
  mockApi.comments.mockResolvedValue({
    items: [commentOf(1, { canDelete: true }), commentOf(2, { replies: [commentOf(3, { parentId: commentOf(2).id })] })],
    nextCursor: null,
  });
  mockApi.deleteComment.mockResolvedValue({ ok: true });
  mockApi.report.mockResolvedValue({ ok: true });
});

describe("Commentaires", () => {
  it("liste les commentaires et leurs réponses", async () => {
    await renderScreen(<CommentsScreen />);
    expect(await screen.findByText("Commentaire 1")).toBeOnTheScreen();
    expect(screen.getByText("Commentaire 2")).toBeOnTheScreen();
    expect(screen.getByText("Commentaire 3")).toBeOnTheScreen();
    expect(mockApi.comments).toHaveBeenCalledWith(RECIPE_ID, { cursor: undefined });
  });

  it("commente, puis répond à un commentaire", async () => {
    mockApi.addComment.mockResolvedValueOnce(commentOf(9, { body: "Merci Léa !", canDelete: true }));
    await renderScreen(<CommentsScreen />);
    await screen.findByText("Commentaire 1");
    await fireEvent.changeText(screen.getByLabelText("Ton commentaire"), "Merci Léa !");
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer" }));
    expect(mockApi.addComment).toHaveBeenCalledWith(RECIPE_ID, { body: "Merci Léa !", parentId: null });
    expect(await screen.findByText("Merci Léa !")).toBeOnTheScreen();

    const parent = commentOf(2);
    mockApi.addComment.mockResolvedValueOnce(commentOf(10, { body: "Moi aussi", parentId: parent.id }));
    await fireEvent.press(screen.getAllByRole("button", { name: `Répondre à ${lea.name}` })[0]!);
    expect(screen.getByRole("button", { name: `Retirer Réponse à ${lea.name}` })).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText(`Ta réponse à ${lea.name}`), "Moi aussi");
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer" }));
    expect(mockApi.addComment).toHaveBeenLastCalledWith(RECIPE_ID, { body: "Moi aussi", parentId: parent.id });
    expect(await screen.findByText("Moi aussi")).toBeOnTheScreen();
  });

  it("supprime son commentaire après confirmation", async () => {
    await renderScreen(<CommentsScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Supprimer le commentaire" }));
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer" }));
    expect(mockApi.deleteComment).toHaveBeenCalledWith(commentOf(1).id);
    await waitFor(() => expect(screen.queryByText("Commentaire 1")).toBeNull());
  });

  it("signale le commentaire de quelqu'un d'autre", async () => {
    await renderScreen(<CommentsScreen />);
    await fireEvent.press((await screen.findAllByRole("button", { name: `Signaler le commentaire de ${lea.name}` }))[0]!);
    await fireEvent.press(screen.getByRole("radio", { name: "Harcèlement" }));
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer le signalement" }));
    expect(mockApi.report).toHaveBeenCalledWith({ targetType: "comment", targetId: commentOf(2).id, reason: "harassment", details: null });
  });

  it("aucun commentaire : un état vide qui donne envie d'écrire", async () => {
    mockApi.comments.mockResolvedValue({ items: [], nextCursor: null });
    await renderScreen(<CommentsScreen />);
    expect(await screen.findByText("Pas encore de commentaire")).toBeOnTheScreen();
  });
});
