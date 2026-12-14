import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import NotificationsScreen from "@/app/notifications";
import { ApiError, api } from "@/lib/api";
import { renderScreen } from "@/test/render";
import { COMMENT_ID, hoursAgo, hugo, lea, malik, notification, RECIPE } from "@/test/notifications";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({}),
}));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }) }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return { ...actual, api: { notifications: jest.fn(), unreadCount: jest.fn(), markNotificationsRead: jest.fn() } };
});

const mockApi = api as unknown as Record<"notifications" | "unreadCount" | "markNotificationsRead", jest.Mock>;
const mockRouter = router as unknown as Record<"push" | "navigate", jest.Mock>;
const page = <T,>(items: T[], nextCursor: string | null = null) => ({ items, nextCursor });

/** Tirer pour rafraîchir : le geste appelle le onRefresh du RefreshControl de la liste. */
async function pullToRefresh() {
  const list = screen.getByTestId("notifications-list");
  await act(async () => (list.props as { refreshControl: { props: { onRefresh: () => void } } }).refreshControl.props.onRefresh());
}

/** Le serveur simulé tient son compteur de non lues à jour quand on marque comme lu. */
let serverUnread = 3;

// Horloge fixée en plein après-midi : la nuit, « il y a 30 minutes » tomberait la veille et la rubrique « Aujourd'hui » manquerait.
jest.useFakeTimers({ now: new Date(2026, 11, 14, 15, 0), advanceTimers: true });
afterAll(() => jest.useRealTimers());

const stamp = notification({ actor: lea, createdAt: hoursAgo(0.5) });
const follow = notification({
  type: "follow",
  actor: hugo,
  recipe: null,
  text: "Hugo Bernard s'est abonné à ton carnet",
  createdAt: hoursAgo(0.6),
});
const request = notification({
  type: "follow_request",
  actor: malik,
  recipe: null,
  text: "Malik Tazi demande à s'abonner à ton carnet",
  createdAt: hoursAgo(0.7),
  read: true,
});
const comment = notification({
  type: "comment",
  actor: malik,
  commentId: COMMENT_ID,
  text: "Malik Tazi a commenté ta recette Gratin de poireaux",
  createdAt: hoursAgo(0.8),
});
const reply = notification({
  type: "reply",
  actor: lea,
  text: "Léa Martin t'a répondu sur Gratin de poireaux",
  createdAt: hoursAgo(24 * 3),
  read: true,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.notifications.mockResolvedValue(page([stamp, follow, request, comment, reply]));
  serverUnread = 3;
  mockApi.unreadCount.mockImplementation(async () => ({ count: serverUnread }));
  mockApi.markNotificationsRead.mockImplementation(async (ids?: string[]) => {
    serverUnread = ids ? Math.max(0, serverUnread - ids.length) : 0;
    return { ok: true };
  });
});

describe("Notifications · liste", () => {
  it("chaque type a sa ligne, son signe et son état lu / non lu, rangés par jour", async () => {
    await renderScreen(<NotificationsScreen />);
    expect(
      await screen.findByRole("button", { name: /^Léa Martin a tamponné ta recette Gratin de poireaux, .*, non lue$/ }),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Hugo Bernard s'est abonné à ton carnet, .*, non lue$/ })).toBeOnTheScreen();
    // Lue : pas de « non lue » dans ce qu'entend le lecteur d'écran.
    expect(screen.getByRole("button", { name: /^Malik Tazi demande à s'abonner à ton carnet, il y a \d+ min$/ })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Malik Tazi a commenté ta recette Gratin de poireaux/ })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Léa Martin t'a répondu sur Gratin de poireaux/ })).toBeOnTheScreen();
    for (const type of ["stamp", "follow", "follow_request", "comment", "reply"])
      expect(screen.getByTestId(`notification-icon-${type}`)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Aujourd'hui" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Cette semaine" })).toBeOnTheScreen();
    expect(screen.getByText("3 non lues")).toBeOnTheScreen();
  });

  it("plusieurs tampons sur la même recette dans la journée ne font qu'une ligne", async () => {
    mockApi.notifications.mockResolvedValue(
      page([stamp, notification({ actor: malik, createdAt: hoursAgo(1) }), notification({ actor: hugo, createdAt: hoursAgo(2) })]),
    );
    await renderScreen(<NotificationsScreen />);
    expect(
      await screen.findByRole("button", { name: /^Léa Martin, Malik Tazi et Hugo Bernard ont tamponné ta recette Gratin de poireaux/ }),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: /ont tamponné/ }));
    // Toucher la ligne marque les trois comme lues.
    expect(mockApi.markNotificationsRead).toHaveBeenCalledWith(expect.arrayContaining([stamp.id]));
    expect(mockApi.markNotificationsRead.mock.calls[0]![0]).toHaveLength(3);
  });
});

describe("Notifications · toucher", () => {
  it("un tampon ouvre la recette et la marque comme lue (la pastille et le compteur baissent)", async () => {
    await renderScreen(<NotificationsScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: /^Léa Martin a tamponné/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/recipe/[id]", params: { id: RECIPE.id } });
    expect(mockApi.markNotificationsRead).toHaveBeenCalledWith([stamp.id]);
    expect(
      await screen.findByRole("button", { name: /^Léa Martin a tamponné ta recette Gratin de poireaux, il y a \d+ min$/ }),
    ).toBeOnTheScreen();
    expect(screen.getByText("2 non lues")).toBeOnTheScreen();
  });

  it("un commentaire ouvre les commentaires sur le bon, un abonné son profil, une demande les demandes", async () => {
    await renderScreen(<NotificationsScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: /^Malik Tazi a commenté/ }));
    expect(mockRouter.push).toHaveBeenLastCalledWith({
      pathname: "/recipe/[id]/comments",
      params: { id: RECIPE.id, commentId: COMMENT_ID },
    });
    await fireEvent.press(screen.getByRole("button", { name: /^Hugo Bernard s'est abonné/ }));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: "/user/[username]", params: { username: hugo.username } });
    await fireEvent.press(screen.getByRole("button", { name: /^Malik Tazi demande/ }));
    expect(mockRouter.push).toHaveBeenLastCalledWith("/follow-requests");
    // Déjà lue : rien à marquer.
    expect(mockApi.markNotificationsRead).toHaveBeenCalledTimes(2);
  });

  it("une recette qui n'est plus visible : un message plutôt qu'un écran vide", async () => {
    mockApi.notifications.mockResolvedValue(page([notification({ recipe: null, text: "Léa Martin a tamponné ta recette", read: true })]));
    await renderScreen(<NotificationsScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: /^Léa Martin a tamponné ta recette, / }));
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(await screen.findByText("Cette recette n'est plus disponible.")).toBeOnTheScreen();
  });

  it("« Tout marquer comme lu » marque tout, et revient en arrière si le serveur refuse", async () => {
    await renderScreen(<NotificationsScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Tout marquer comme lu" }));
    expect(mockApi.markNotificationsRead).toHaveBeenCalledWith(undefined);
    await waitFor(() => expect(screen.queryByText(/non lues?$/)).toBeNull());
    expect(screen.queryByRole("button", { name: /non lue$/ })).toBeNull();

    serverUnread = 2;
    mockApi.markNotificationsRead.mockRejectedValueOnce(new ApiError(500, "HTTP_ERROR", "Le serveur ne répond pas."));
    mockApi.notifications.mockResolvedValue(page([stamp, follow]));
    await pullToRefresh();
    await fireEvent.press(await screen.findByRole("button", { name: "Tout marquer comme lu" }));
    expect(await screen.findByText("Le serveur ne répond pas.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Léa Martin a tamponné.*non lue$/ })).toBeOnTheScreen();
  });
});

describe("Notifications · pages et états", () => {
  it("charge la page suivante en bas de liste, et tirer pour rafraîchir recharge", async () => {
    mockApi.notifications.mockResolvedValueOnce(page([stamp], "page-2")).mockResolvedValueOnce(page([reply]));
    await renderScreen(<NotificationsScreen />);
    await screen.findByRole("button", { name: /^Léa Martin a tamponné/ });
    await fireEvent(screen.getByTestId("notifications-list"), "endReached");
    expect(await screen.findByRole("button", { name: /^Léa Martin t'a répondu/ })).toBeOnTheScreen();
    expect(mockApi.notifications).toHaveBeenLastCalledWith({ cursor: "page-2" });

    mockApi.notifications.mockResolvedValue(page([follow]));
    await pullToRefresh();
    expect(await screen.findByRole("button", { name: /^Hugo Bernard s'est abonné/ })).toBeOnTheScreen();
  });

  it("vide : une invitation à trouver des proches", async () => {
    mockApi.notifications.mockResolvedValue(page([]));
    serverUnread = 0;
    await renderScreen(<NotificationsScreen />);
    expect(await screen.findByText("Pas encore de notification")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Trouver des proches" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: "/search", params: { mode: "people" } });
  });

  it("hors ligne puis erreur du serveur, avec « Réessayer »", async () => {
    mockApi.notifications.mockRejectedValueOnce(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await renderScreen(<NotificationsScreen />);
    expect(await screen.findByText("Pas de réseau")).toBeOnTheScreen();
    mockApi.notifications.mockRejectedValueOnce(new ApiError(500, "HTTP_ERROR", "Oups"));
    await fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Impossible de charger tes notifications")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("button", { name: /^Léa Martin a tamponné/ })).toBeOnTheScreen();
  });

  it("liste en cache et réseau coupé : on la garde, avec un bandeau", async () => {
    await renderScreen(<NotificationsScreen />);
    await screen.findByRole("button", { name: /^Léa Martin a tamponné/ });
    mockApi.notifications.mockRejectedValue(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await pullToRefresh();
    expect(await screen.findByText("Pas de réseau : la liste n'est peut-être pas à jour.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Léa Martin a tamponné/ })).toBeOnTheScreen();
  });
});
