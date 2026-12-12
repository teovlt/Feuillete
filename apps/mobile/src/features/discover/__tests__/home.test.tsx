import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import Home from "@/app/(tabs)/index";
import { camille, malik } from "@/dev/fixtures";
import { ApiError, api } from "@/lib/api";
import { renderScreen } from "@/test/render";

import { me, recipe, stampItem } from "@/test/discover";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({}),
}));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }), signOut: jest.fn() }));
jest.mock("@/dev/DevCatalogueLink", () => ({ DevCatalogueLink: () => null }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return {
    ...actual,
    api: { me: jest.fn(), forYou: jest.fn(), friendsFeed: jest.fn(), searchRecipes: jest.fn(), unreadCount: jest.fn() },
  };
});

const mockApi = api as unknown as Record<"me" | "forYou" | "friendsFeed" | "searchRecipes" | "unreadCount", jest.Mock>;
const mockRouter = router as unknown as Record<"push" | "navigate", jest.Mock>;

const forYou = {
  moment: "evening" as const,
  tonight: [recipe(1, { title: "Gratin du soir" }), recipe(2, { title: "Soupe express" })],
  seasonal: [recipe(3, { title: "Velouté de potimarron" })],
  friendsCooked: [{ recipe: recipe(4, { title: "Tarte de Camille" }), user: camille, stampedAt: "2026-12-12T10:00:00.000Z" }],
  trending: [recipe(5, { title: "Crêpes", author: malik })],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.me.mockResolvedValue(me({ diets: ["vegetarian"], allergies: ["peanuts"] }));
  mockApi.forYou.mockResolvedValue(forYou);
  mockApi.searchRecipes.mockResolvedValue({ items: [], nextCursor: null });
  mockApi.friendsFeed.mockResolvedValue({ items: [], nextCursor: null });
  mockApi.unreadCount.mockResolvedValue({ count: 0 });
});

describe("Accueil · cloche des notifications", () => {
  it("montre le nombre de notifications non lues et ouvre la liste", async () => {
    mockApi.unreadCount.mockResolvedValue({ count: 3 });
    await renderScreen(<Home />);
    const bell = await screen.findByRole("button", { name: "Notifications, 3 nouvelles" });
    expect(screen.getByText("3")).toBeOnTheScreen();
    await fireEvent.press(bell);
    expect(mockRouter.push).toHaveBeenCalledWith("/notifications");
  });

  it("sans notification non lue, pas de pastille", async () => {
    await renderScreen(<Home />);
    await screen.findByText("Gratin du soir");
    expect(screen.getByRole("button", { name: "Notifications" })).toBeOnTheScreen();
  });
});

describe("Accueil · Pour toi", () => {
  it("montre les suggestions du moment, des amis, de saison et les tendances", async () => {
    await renderScreen(<Home />);
    expect(await screen.findByText("Gratin du soir")).toBeOnTheScreen();
    expect(screen.getByText("Bonsoir Hugo,")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Pour ce soir" })).toBeOnTheScreen();
    expect(screen.getByText("Tarte de Camille")).toBeOnTheScreen();
    expect(screen.getByText("Camille l'a faite")).toBeOnTheScreen();
    expect(screen.getByText("Velouté de potimarron")).toBeOnTheScreen();
    expect(screen.getByText("Crêpes")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /Dans mon frigo/ })).toBeOnTheScreen();
  });

  it("le bas de l'accueil respecte mes régimes et allergies et se charge page après page", async () => {
    mockApi.searchRecipes
      .mockResolvedValueOnce({ items: [recipe(10, { title: "Nouveauté 1" })], nextCursor: "page-2" })
      .mockResolvedValueOnce({ items: [recipe(11, { title: "Nouveauté 2" })], nextCursor: null });
    await renderScreen(<Home />);
    expect(await screen.findByText("Nouveauté 1")).toBeOnTheScreen();
    expect(mockApi.searchRecipes).toHaveBeenCalledWith(
      expect.objectContaining({ sort: "recent", diets: ["vegetarian"], excludeAllergens: ["peanuts"], cursor: undefined }),
    );
    await fireEvent(screen.getByTestId("for-you-list"), "endReached");
    expect(await screen.findByText("Nouveauté 2")).toBeOnTheScreen();
    expect(mockApi.searchRecipes).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: "page-2" }));
  });

  it("une carte ouvre la fiche avec son seul identifiant", async () => {
    await renderScreen(<Home />);
    await fireEvent.press(await screen.findByRole("button", { name: /^Gratin du soir/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/recipe/[id]", params: { id: recipe(1).id } });
  });

  it("« Tout voir » de saison ouvre la recherche filtrée", async () => {
    await renderScreen(<Home />);
    await fireEvent.press(await screen.findByRole("link", { name: "Tout voir" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: "/search", params: { seasonal: "1" } });
  });

  it("hors ligne : un état dédié et « Réessayer »", async () => {
    mockApi.forYou.mockRejectedValueOnce(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await renderScreen(<Home />);
    expect(await screen.findByText("Pas de réseau")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Gratin du soir")).toBeOnTheScreen();
    expect(mockApi.forYou).toHaveBeenCalledTimes(2);
  });

  it("carnet vide : un état qui donne envie d'agir", async () => {
    mockApi.forYou.mockResolvedValue({ moment: "noon", tonight: [], seasonal: [], friendsCooked: [], trending: [] });
    await renderScreen(<Home />);
    expect(await screen.findByText("Le carnet se remplit bientôt")).toBeOnTheScreen();
    expect(screen.getByText("On mange quoi ce midi ?")).toBeOnTheScreen();
  });
});

describe("Accueil · Amis", () => {
  async function openFriends() {
    await renderScreen(<Home />);
    await fireEvent.press(screen.getByRole("tab", { name: "Amis" }));
  }

  it("affiche le fil et charge la suite au bout de la liste", async () => {
    mockApi.friendsFeed
      .mockResolvedValueOnce({ items: [stampItem(1), stampItem(2)], nextCursor: "c2" })
      .mockResolvedValueOnce({ items: [stampItem(3)], nextCursor: null });
    await openFriends();
    expect(await screen.findByText("« Trop bon 1 »")).toBeOnTheScreen();
    expect(mockApi.friendsFeed).toHaveBeenCalledWith({ cursor: undefined });
    await fireEvent(screen.getByTestId("friends-list"), "endReached");
    expect(await screen.findByText("« Trop bon 3 »")).toBeOnTheScreen();
    expect(mockApi.friendsFeed).toHaveBeenLastCalledWith({ cursor: "c2" });
    // Plus de page suivante : le bout de la liste ne relance rien.
    await fireEvent(screen.getByTestId("friends-list"), "endReached");
    expect(mockApi.friendsFeed).toHaveBeenCalledTimes(2);
  });

  it("fil vide : propose de trouver des proches", async () => {
    await openFriends();
    expect(await screen.findByText("Ton fil est encore calme")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Trouver des proches" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: "/search", params: { mode: "people" } });
  });

  it("erreur du serveur : message et nouvel essai", async () => {
    mockApi.friendsFeed.mockRejectedValueOnce(new ApiError(500, "INTERNAL", "Oups"));
    await openFriends();
    expect(await screen.findByText("Impossible de charger le fil")).toBeOnTheScreen();
    mockApi.friendsFeed.mockResolvedValueOnce({ items: [stampItem(7)], nextCursor: null });
    await fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() => expect(screen.getByText("« Trop bon 7 »")).toBeOnTheScreen());
  });
});
