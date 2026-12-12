import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";

import ProfileTab from "@/app/(tabs)/profile";
import FollowRequests from "@/app/follow-requests";
import FollowListScreen from "@/app/user/[username]/[list]";
import UserProfile from "@/app/user/[username]/index";
import { ApiError, api } from "@/lib/api";
import { renderScreen } from "@/test/render";
import { me, notebook, page, person, privateProfile, profileView, recipe } from "@/test/profile";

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
const mockRouter = router as unknown as Record<"push" | "navigate" | "replace" | "back", jest.Mock>;
const mockParams = useLocalSearchParams as jest.Mock;
const offline = () => new ApiError(0, "NETWORK", "Impossible de joindre le serveur.");

beforeEach(() => {
  jest.clearAllMocks();
  mockParams.mockReturnValue({});
  mockApi.me.mockResolvedValue({
    ...me(),
    profile: { bio: "Toujours un gratin d'avance", city: "Nantes", isPrivate: false, onboarded: true },
    counts: { recipes: 3, stamps: 7, followers: 12, following: 5, pendingRequests: 0 },
  });
  mockApi.myRecipes.mockResolvedValue(page([recipe(1, { title: "Mon gratin" })]));
  mockApi.myStamps.mockResolvedValue(
    page([{ recipe: recipe(2, { title: "Quiche de Léa" }), stampCount: 3, lastStampedAt: "2026-12-10T10:00:00.000Z", lastRating: 5 }]),
  );
  mockApi.notebooks.mockResolvedValue({ items: [notebook(1, { name: "Soirs de semaine", recipeCount: 4 })] });
  mockApi.saved.mockResolvedValue(page([recipe(3), recipe(4)]));
  mockApi.profile.mockResolvedValue(profileView());
  mockApi.userRecipes.mockResolvedValue(page([recipe(5, { title: "Tarte de Léa" })]));
  mockApi.userStamps.mockResolvedValue(page([]));
  mockApi.follow.mockResolvedValue({ status: "accepted" });
  mockApi.unfollow.mockResolvedValue({ ok: true });
  mockApi.block.mockResolvedValue({ ok: true });
  mockApi.report.mockResolvedValue({ ok: true });
});

describe("Mon profil", () => {
  it("montre mon en-tête, mes compteurs et mes recettes publiées", async () => {
    await renderScreen(<ProfileTab />);
    expect(await screen.findByRole("header", { name: "Hugo Petit" })).toBeOnTheScreen();
    expect(screen.getByText("@hugo")).toBeOnTheScreen();
    expect(screen.getByText("Toujours un gratin d'avance")).toBeOnTheScreen();
    expect(screen.getByText("Nantes")).toBeOnTheScreen();
    expect(screen.getByLabelText("3 recettes")).toBeOnTheScreen();
    expect(screen.getByLabelText("7 tampons")).toBeOnTheScreen();
    expect(await screen.findByText("Mon gratin")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /demande/ })).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "12 abonnés, voir la liste" }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/user/[username]/[list]", params: { username: "hugo", list: "followers" } });
    await fireEvent.press(screen.getByRole("button", { name: "Modifier mon profil" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/profile/edit");
    await fireEvent.press(screen.getByRole("button", { name: "Réglages" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/settings");
  });

  it("onglets Tamponnées (fait n fois) et Favoris (tous mes favoris, puis mes carnets)", async () => {
    await renderScreen(<ProfileTab />);
    await screen.findByText("Mon gratin");
    await fireEvent.press(screen.getByRole("tab", { name: "Tamponnées" }));
    expect(await screen.findByText("Quiche de Léa")).toBeOnTheScreen();
    expect(screen.getByText("faite 3 fois")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("tab", { name: "Favoris" }));
    expect(await screen.findByRole("button", { name: "Carnet Soirs de semaine, 4 recettes" })).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: "Carnet Tous mes favoris, 2 recettes" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Carnet Tous mes favoris, 2 recettes" }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/notebook/[id]", params: { id: "favoris" } });
  });

  it("signale les demandes d'abonnement en attente d'un compte privé", async () => {
    mockApi.me.mockResolvedValue({
      ...me(),
      profile: { bio: null, city: null, isPrivate: true, onboarded: true },
      counts: { recipes: 0, stamps: 0, followers: 0, following: 0, pendingRequests: 2 },
    });
    await renderScreen(<ProfileTab />);
    expect(await screen.findByText("Compte privé")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "2 demandes d'abonnement" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/follow-requests");
  });

  it("carnet vide : invite à créer une recette ; hors ligne : « Pas de réseau » et Réessayer", async () => {
    mockApi.myRecipes.mockResolvedValueOnce(page([]));
    await renderScreen(<ProfileTab />);
    expect(await screen.findByText("Ton carnet est vide")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Créer une recette" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith("/create");

    mockApi.myStamps.mockRejectedValueOnce(offline());
    await fireEvent.press(screen.getByRole("tab", { name: "Tamponnées" }));
    expect(await screen.findByText("Pas de réseau")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Quiche de Léa")).toBeOnTheScreen();
  });
});

describe("Profil d'une autre personne", () => {
  beforeEach(() => mockParams.mockReturnValue({ username: "lea.cuisine" }));

  it("compte public : en-tête, recettes, et S'abonner met à jour le bouton et le compteur", async () => {
    await renderScreen(<UserProfile />);
    expect(await screen.findByRole("header", { name: "Léa Martin" })).toBeOnTheScreen();
    expect(mockApi.profile).toHaveBeenCalledWith("lea.cuisine");
    expect(screen.getByText("Cuisine de saison et gâteaux du dimanche")).toBeOnTheScreen();
    expect(await screen.findByText("Tarte de Léa")).toBeOnTheScreen();
    expect(screen.getByLabelText("48 abonnés, voir la liste")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Suivre Léa Martin" }));
    expect(mockApi.follow).toHaveBeenCalledWith("lea.cuisine");
    expect(await screen.findByRole("button", { name: "Abonné, appuie pour annuler" })).toBeOnTheScreen();
    expect(screen.getByLabelText("49 abonnés, voir la liste")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Abonné, appuie pour annuler" }));
    expect(mockApi.unfollow).toHaveBeenCalledWith("lea.cuisine");
    expect(await screen.findByRole("button", { name: "Suivre Léa Martin" })).toBeOnTheScreen();
  });

  it("compte privé : l'en-tête seul, puis une demande d'abonnement", async () => {
    mockParams.mockReturnValue({ username: "camille.patisse" });
    mockApi.profile.mockResolvedValue(privateProfile());
    mockApi.follow.mockResolvedValue({ status: "pending" });
    await renderScreen(<UserProfile />);
    expect(await screen.findByText("Ce carnet est privé")).toBeOnTheScreen();
    expect(mockApi.userRecipes).not.toHaveBeenCalled();
    // Les listes d'abonnés ne s'ouvrent pas.
    expect(screen.getByLabelText("48 abonnés")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Suivre Camille Leroy" }));
    expect(mockApi.follow).toHaveBeenCalledWith("camille.patisse");
    expect(await screen.findByText("Camille Leroy doit l'accepter.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Demande envoyée, appuie pour annuler" })).toBeOnTheScreen();
    expect(screen.getByText(/Ta demande est envoyée/)).toBeOnTheScreen();
    expect(mockApi.userRecipes).not.toHaveBeenCalled();
  });

  it("se désabonner d'un compte privé demande confirmation", async () => {
    mockApi.profile.mockResolvedValue(profileView({ isPrivate: true }, { following: "accepted" }));
    await renderScreen(<UserProfile />);
    await fireEvent.press(await screen.findByRole("button", { name: "Abonné, appuie pour annuler" }));
    expect(mockApi.unfollow).not.toHaveBeenCalled();
    expect(screen.getByRole("header", { name: "Te désabonner de Léa Martin ?" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Me désabonner" }));
    expect(mockApi.unfollow).toHaveBeenCalledWith("lea.cuisine");
  });

  it("introuvable (ou bloqué) : un état vide ; mon propre pseudo renvoie à l'onglet Profil", async () => {
    mockApi.profile.mockRejectedValueOnce(new ApiError(404, "NOT_FOUND", "Ce carnet est introuvable."));
    await renderScreen(<UserProfile />);
    expect(await screen.findByText("Ce carnet est introuvable")).toBeOnTheScreen();

    mockApi.profile.mockResolvedValueOnce(profileView({}, { isMe: true }));
    mockParams.mockReturnValue({ username: "hugo" });
    await renderScreen(<UserProfile />);
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/profile"));
  });

  it("⋯ → Bloquer, après confirmation ; ⋯ → Signaler le profil", async () => {
    await renderScreen(<UserProfile />);
    await fireEvent.press(await screen.findByRole("button", { name: "Plus d'options" }));
    await fireEvent.press(screen.getByRole("button", { name: "Bloquer" }));
    expect(screen.getByRole("header", { name: "Bloquer Léa Martin ?" })).toBeOnTheScreen();
    const dialog = screen.getByRole("header", { name: "Bloquer Léa Martin ?" }).parent!;
    await fireEvent.press(within(dialog).getByRole("button", { name: "Bloquer" }));
    expect(mockApi.block).toHaveBeenCalledWith("lea.cuisine");
    expect(await screen.findByText("Léa Martin est bloqué·e")).toBeOnTheScreen();
    expect(mockRouter.back).toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("button", { name: "Plus d'options" }));
    await fireEvent.press(screen.getByRole("button", { name: "Signaler le profil" }));
    await fireEvent.press(screen.getByRole("radio", { name: "Harcèlement" }));
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer le signalement" }));
    expect(mockApi.report).toHaveBeenCalledWith({ targetType: "user", targetId: "u-lea", reason: "harassment", details: null });
  });
});

describe("Abonnés, abonnements et demandes", () => {
  it("liste des abonnés : ouvrir un profil, suivre d'un geste", async () => {
    mockParams.mockReturnValue({ username: "lea.cuisine", list: "followers" });
    mockApi.followList.mockResolvedValue(page([person(1), person(2, { following: "accepted" })]));
    await renderScreen(<FollowListScreen />);
    expect(await screen.findByText("Personne 1")).toBeOnTheScreen();
    expect(mockApi.followList).toHaveBeenCalledWith("lea.cuisine", "followers", { cursor: undefined });
    await fireEvent.press(screen.getByRole("button", { name: "Personne 1, @personne.1" }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/user/[username]", params: { username: "personne.1" } });
    await fireEvent.press(screen.getByRole("button", { name: "Suivre Personne 1" }));
    expect(mockApi.follow).toHaveBeenCalledWith("personne.1");
    expect(await screen.findByRole("button", { name: "Abonné à Personne 1, appuie pour annuler" })).toBeOnTheScreen();
  });

  it("demandes d'abonnement : accepter et refuser retirent la demande de la liste", async () => {
    mockApi.followRequests.mockResolvedValue(page([person(1), person(2)]));
    mockApi.acceptFollowRequest.mockResolvedValue({ ok: true });
    mockApi.removeFollower.mockResolvedValue({ ok: true });
    await renderScreen(<FollowRequests />);
    await fireEvent.press(await screen.findByRole("button", { name: "Accepter Personne 1" }));
    expect(mockApi.acceptFollowRequest).toHaveBeenCalledWith("u-1");
    expect(await screen.findByText("Personne 1 te suit maintenant")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Accepter Personne 1" })).toBeNull());

    await fireEvent.press(screen.getByRole("button", { name: "Refuser Personne 2" }));
    expect(mockApi.removeFollower).toHaveBeenCalledWith("u-2");
    expect(await screen.findByText("Aucune demande en attente")).toBeOnTheScreen();
  });
});
