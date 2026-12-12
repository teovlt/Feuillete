import { type Person } from "@feuillete/shared";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { router, useLocalSearchParams } from "expo-router";

import Search from "@/app/(tabs)/search";
import { activeFilters, defaultFilters, sameFilters, toSearchQuery } from "@/features/discover/filters";
import { ApiError, api, toQueryString } from "@/lib/api";
import { me, recipe } from "@/test/discover";
import { renderScreen } from "@/test/render";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }), signOut: jest.fn() }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return {
    ...actual,
    api: {
      me: jest.fn(),
      forYou: jest.fn(),
      searchRecipes: jest.fn(),
      suggestedUsers: jest.fn(),
      searchUsers: jest.fn(),
      follow: jest.fn(),
      unfollow: jest.fn(),
    },
  };
});

type Fn = "me" | "forYou" | "searchRecipes" | "suggestedUsers" | "searchUsers" | "follow" | "unfollow";
const mockApi = api as unknown as Record<Fn, jest.Mock>;
const mockRouter = router as unknown as Record<"push" | "setParams", jest.Mock>;
const mockParams = useLocalSearchParams as jest.Mock;
const mockStore = SecureStore as unknown as Record<"getItemAsync" | "setItemAsync", jest.Mock>;

const malikPerson: Person = { id: "u3", name: "Malik Tazi", username: "malik.mijote", image: null, bio: "Mijoteur", following: "none" };

beforeEach(() => {
  jest.clearAllMocks();
  mockParams.mockReturnValue({});
  mockApi.me.mockResolvedValue(me({ diets: ["vegetarian"], allergies: ["peanuts"] }));
  mockApi.forYou.mockResolvedValue({
    moment: "evening",
    tonight: [],
    seasonal: [recipe(30, { title: "Potée de saison" })],
    friendsCooked: [],
    trending: [recipe(31, { title: "Tarte tendance" })],
  });
  mockApi.searchRecipes.mockResolvedValue({ items: [], nextCursor: null });
});

async function typeSearch(text: string) {
  await fireEvent.changeText(screen.getByLabelText("Rechercher"), text);
}

describe("Recherche de recettes", () => {
  it("sans texte : frigo, de saison et tendances, sans lancer de recherche", async () => {
    await renderScreen(<Search />);
    expect(await screen.findByText("Potée de saison")).toBeOnTheScreen();
    expect(screen.getByText("Tarte tendance")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /Dans mon frigo/ })).toBeOnTheScreen();
    expect(mockApi.searchRecipes).not.toHaveBeenCalled();
  });

  it("cherche pendant la frappe, avec mes régimes et allergies appliqués d'office", async () => {
    mockApi.searchRecipes.mockResolvedValue({ items: [recipe(1, { title: "Gratin de poireaux" })], nextCursor: null });
    await renderScreen(<Search />);
    expect(await screen.findByRole("button", { name: "Retirer Sans arachides" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retirer Végétarien" })).toBeOnTheScreen();
    await typeSearch("poireau");
    expect(await screen.findByText("Gratin de poireaux")).toBeOnTheScreen();
    expect(mockApi.searchRecipes).toHaveBeenCalledTimes(1);
    expect(mockApi.searchRecipes).toHaveBeenCalledWith(
      expect.objectContaining({ q: "poireau", diets: ["vegetarian"], excludeAllergens: ["peanuts"], cursor: undefined }),
    );

    // Une puce retirée relance la recherche sans ce filtre.
    await fireEvent.press(screen.getByRole("button", { name: "Retirer Sans arachides" }));
    await waitFor(() => expect(mockApi.searchRecipes).toHaveBeenLastCalledWith(expect.objectContaining({ excludeAllergens: undefined })));
  });

  it("la feuille de filtres applique temps, difficulté, type de plat et tri d'un coup", async () => {
    await renderScreen(<Search />);
    await fireEvent.press(await screen.findByRole("button", { name: "Filtres · 2" }));
    await fireEvent.press(screen.getByRole("togglebutton", { name: "30 min" }));
    await fireEvent.press(screen.getByRole("togglebutton", { name: "Facile" }));
    await fireEvent.press(screen.getByRole("togglebutton", { name: "Dessert" }));
    await fireEvent.press(screen.getByRole("togglebutton", { name: "Les plus rapides" }));
    expect(mockApi.searchRecipes).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Voir les recettes" }));
    await waitFor(() =>
      expect(mockApi.searchRecipes).toHaveBeenCalledWith(
        expect.objectContaining({
          maxMinutes: 30,
          difficulty: "easy",
          dishType: "dessert",
          sort: "quickest",
          excludeAllergens: ["peanuts"],
        }),
      ),
    );
    expect(screen.getByRole("button", { name: "Filtres · 5" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retirer 30 min max" })).toBeOnTheScreen();
  });

  it("aucun résultat : on propose de revenir aux filtres de départ", async () => {
    await renderScreen(<Search />);
    await fireEvent.press(await screen.findByRole("button", { name: "Retirer Végétarien" }));
    expect(await screen.findByText("Aucune recette ne correspond")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Réinitialiser les filtres" }));
    expect(await screen.findByRole("button", { name: "Retirer Végétarien" })).toBeOnTheScreen();
    expect(screen.queryByText("Aucune recette ne correspond")).toBeNull();
  });

  it("charge la page suivante au bout de la liste", async () => {
    mockApi.searchRecipes
      .mockResolvedValueOnce({ items: [recipe(1, { title: "Page 1" })], nextCursor: "o20" })
      .mockResolvedValueOnce({ items: [recipe(2, { title: "Page 2" })], nextCursor: null });
    await renderScreen(<Search />);
    await typeSearch("tarte");
    expect(await screen.findByText("Page 1")).toBeOnTheScreen();
    await fireEvent(screen.getByTestId("search-results"), "endReached");
    expect(await screen.findByText("Page 2")).toBeOnTheScreen();
    expect(mockApi.searchRecipes).toHaveBeenLastCalledWith(expect.objectContaining({ q: "tarte", cursor: "o20" }));
  });

  it("erreur : message et nouvel essai", async () => {
    mockApi.searchRecipes.mockRejectedValueOnce(new ApiError(500, "INTERNAL", "Oups"));
    await renderScreen(<Search />);
    await typeSearch("tarte");
    expect(await screen.findByText("La recherche n'a pas abouti")).toBeOnTheScreen();
  });

  it("garde les recherches récentes et les relance d'un appui", async () => {
    mockStore.getItemAsync.mockResolvedValueOnce(JSON.stringify(["gratin"]));
    await renderScreen(<Search />);
    await fireEvent.press(await screen.findByRole("togglebutton", { name: "gratin" }));
    await waitFor(() => expect(mockApi.searchRecipes).toHaveBeenCalledWith(expect.objectContaining({ q: "gratin" })));

    await typeSearch("velouté");
    await fireEvent(screen.getByLabelText("Rechercher"), "submitEditing");
    expect(mockStore.setItemAsync).toHaveBeenLastCalledWith("feuillete.recent-searches.u1", JSON.stringify(["velouté", "gratin"]));
  });

  it("« Tout voir » de saison depuis l'accueil : filtre De saison posé, puis retiré de l'adresse", async () => {
    mockParams.mockReturnValue({ seasonal: "1" });
    await renderScreen(<Search />);
    await waitFor(() => expect(mockApi.searchRecipes).toHaveBeenCalledWith(expect.objectContaining({ seasonal: "true" })));
    expect(screen.getByRole("button", { name: "Retirer De saison" })).toBeOnTheScreen();
    expect(mockRouter.setParams).toHaveBeenCalledWith({ seasonal: undefined, mode: undefined });
  });
});

describe("Recherche de personnes", () => {
  it("suggestions, puis recherche par nom, et abonnement", async () => {
    mockApi.suggestedUsers.mockResolvedValue({ items: [] });
    mockApi.searchUsers.mockResolvedValue({ items: [malikPerson], nextCursor: null });
    mockApi.follow.mockResolvedValue({ status: "accepted" });
    await renderScreen(<Search />);
    await fireEvent.press(screen.getByRole("tab", { name: "Personnes" }));
    expect(await screen.findByText("Pas encore de suggestions")).toBeOnTheScreen();
    await typeSearch("malik");
    await fireEvent.press(await screen.findByRole("button", { name: "Suivre Malik Tazi" }));
    expect(mockApi.searchUsers).toHaveBeenCalledWith("malik");
    expect(mockApi.follow).toHaveBeenCalledWith("malik.mijote");
    expect(await screen.findByRole("button", { name: "Abonné à Malik Tazi, appuie pour annuler" })).toBeOnTheScreen();
  });
});

describe("filtres", () => {
  it("partent de mes préférences et se traduisent en paramètres d'API", () => {
    const base = defaultFilters(me({ diets: ["vegan"], allergies: ["milk", "nuts"] }));
    expect(base).toEqual({ diets: ["vegan"], excludeAllergens: ["milk", "nuts"], seasonal: false, sort: "relevance" });
    expect(sameFilters(base, { ...base, diets: ["vegan"] })).toBe(true);
    expect(sameFilters(base, { ...base, budget: 1 })).toBe(false);
    expect(toSearchQuery("", base)).toEqual(
      expect.objectContaining({ q: undefined, diets: ["vegan"], excludeAllergens: ["milk", "nuts"], seasonal: undefined, sort: undefined }),
    );
    expect(activeFilters({ ...base, budget: 2, seasonal: true }).map((f) => f.label)).toEqual([
      "De saison",
      "€€ max",
      "Végan",
      "Sans lait",
      "Sans fruits à coque",
    ]);
  });

  it("la chaîne de requête omet les vides et joint les listes", () => {
    expect(toQueryString({ q: "crème brûlée", diets: ["vegan", "halal"], budget: undefined, excludeAllergens: [], limit: 20 })).toBe(
      "?q=cr%C3%A8me%20br%C3%BBl%C3%A9e&diets=vegan,halal&limit=20",
    );
    expect(toQueryString({ cursor: undefined })).toBe("");
  });
});
