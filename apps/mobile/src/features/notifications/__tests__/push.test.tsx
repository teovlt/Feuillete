import { act } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";

import { resetHandledPushes, resetStampPrompt, useFirstStampPrompt, usePushNotifications } from "@/features/notifications/push";
import { api } from "@/lib/api";
import { shouldExplainNotifications } from "@/lib/notifications";
import { renderScreen } from "@/test/render";
import { COMMENT_ID, hugo, notification, RECIPE } from "@/test/notifications";

const DEFAULT_ACTION = "expo.modules.notifications.actions.DEFAULT";

jest.mock("expo-notifications", () => ({
  DEFAULT_ACTION_IDENTIFIER: "expo.modules.notifications.actions.DEFAULT",
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
}));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }) }));
jest.mock("@/lib/notifications", () => ({ shouldExplainNotifications: jest.fn(async () => false) }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return { ...actual, api: { notifications: jest.fn(), unreadCount: jest.fn(), markNotificationsRead: jest.fn() } };
});

const mockApi = api as unknown as Record<"notifications" | "unreadCount" | "markNotificationsRead", jest.Mock>;
const mockRouter = router as unknown as Record<"push", jest.Mock>;
const mockNotifications = Notifications as unknown as Record<
  | "getLastNotificationResponse"
  | "clearLastNotificationResponse"
  | "addNotificationResponseReceivedListener"
  | "addNotificationReceivedListener",
  jest.Mock
>;
const mockExplain = shouldExplainNotifications as jest.Mock;

const NOTIFICATION_ID = "00000000-0000-4000-8000-000000000777";

/** Une réponse du système (toucher d'une notification), avec les données posées par l'API. */
const response = (data: Record<string, unknown>, { id = "push-1", action = DEFAULT_ACTION } = {}) =>
  ({
    actionIdentifier: action,
    notification: { request: { identifier: id, content: { data } } },
  }) as unknown as Notifications.NotificationResponse;

const stampPush = {
  notificationId: NOTIFICATION_ID,
  type: "stamp",
  recipeId: RECIPE.id,
  commentId: null,
  actorUsername: "lea.cuisine",
  grouped: false,
};

function PushHarness({ enabled = true }: { enabled?: boolean }) {
  usePushNotifications(enabled);
  return null;
}

function PromptHarness({ active = true }: { active?: boolean }) {
  useFirstStampPrompt(active);
  return null;
}

/**
 * Attend qu'une vérification passe en laissant tourner les promesses et les minuteurs réels (requêtes, puis
 * vérification asynchrone de l'écran d'explication), sans dépendre d'un rendu.
 */
async function eventually(check: () => void) {
  for (let i = 0; ; i++) {
    try {
      check();
      return;
    } catch (error) {
      if (i > 40) throw error;
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 25));
      });
    }
  }
}

/** Un emplacement dont on change le contenu en cours de test (remonter un hook sans refaire le rendu). */
const slot: { show?: (view: ReactNode) => void } = {};
function Slot({ initial }: { initial: ReactNode }) {
  const [view, setView] = useState<ReactNode>(initial);
  useEffect(() => {
    slot.show = setView;
  }, []);
  return view;
}
const show = (view: ReactNode) => act(async () => slot.show?.(view));

/** Le dernier écouteur de toucher enregistré par le hook. */
const tapListener = () =>
  mockNotifications.addNotificationResponseReceivedListener.mock.lastCall![0] as (r: Notifications.NotificationResponse) => void;

beforeEach(() => {
  jest.clearAllMocks();
  resetHandledPushes();
  resetStampPrompt();
  mockNotifications.getLastNotificationResponse.mockReturnValue(null);
  mockApi.markNotificationsRead.mockResolvedValue({ ok: true });
  mockApi.unreadCount.mockResolvedValue({ count: 0 });
  mockApi.notifications.mockResolvedValue({ items: [], nextCursor: null });
  mockExplain.mockResolvedValue(false);
});

describe("toucher une notification push", () => {
  it("app fermée (démarrage à froid) : ouvre la recette du tampon et marque la notification comme lue", async () => {
    mockNotifications.getLastNotificationResponse.mockReturnValue(response(stampPush));
    await renderScreen(<PushHarness />);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/recipe/[id]", params: { id: RECIPE.id } });
    expect(mockApi.markNotificationsRead).toHaveBeenCalledWith([NOTIFICATION_ID]);
    expect(mockNotifications.clearLastNotificationResponse).toHaveBeenCalled();
  });

  it("app en arrière-plan : chaque type ouvre son écran", async () => {
    await renderScreen(<PushHarness />);
    const tap = tapListener();
    await act(async () => tap(response({ ...stampPush, type: "comment", commentId: COMMENT_ID }, { id: "a" })));
    expect(mockRouter.push).toHaveBeenLastCalledWith({
      pathname: "/recipe/[id]/comments",
      params: { id: RECIPE.id, commentId: COMMENT_ID },
    });
    await act(async () => tap(response({ ...stampPush, type: "follow", recipeId: null, actorUsername: hugo.username }, { id: "b" })));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: "/user/[username]", params: { username: hugo.username } });
    await act(async () => tap(response({ ...stampPush, type: "follow_request", recipeId: null }, { id: "c" })));
    expect(mockRouter.push).toHaveBeenLastCalledWith("/follow-requests");
    // Push regroupé (plus de 3 tampons en une heure) : la liste des notifications, rien à marquer.
    await act(async () => tap(response({ type: "stamp", grouped: true }, { id: "d" })));
    expect(mockRouter.push).toHaveBeenLastCalledWith("/notifications");
    expect(mockApi.markNotificationsRead).toHaveBeenCalledTimes(3);
  });

  it("ignore les minuteurs locaux, les autres actions et une réponse déjà traitée", async () => {
    mockNotifications.getLastNotificationResponse.mockReturnValue(response(stampPush, { id: "same" }));
    await renderScreen(<Slot initial={<PushHarness key="1" />} />);
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    // Remonté (changement de compte, etc.) : la même réponse ne rouvre pas l'écran.
    await show(null);
    await show(<PushHarness key="2" />);
    const tap = tapListener();
    await act(async () => tap(response({ kind: "timer" }, { id: "timer" })));
    await act(async () => tap(response(stampPush, { id: "dismiss", action: "expo.modules.notifications.actions.DISMISS" })));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });

  it("hors de l'app (pas de session ou onboarding pas fini) : rien n'est écouté", async () => {
    await renderScreen(<PushHarness enabled={false} />);
    expect(mockNotifications.getLastNotificationResponse).not.toHaveBeenCalled();
    expect(mockNotifications.addNotificationResponseReceivedListener).not.toHaveBeenCalled();
  });

  it("un push reçu app ouverte met à jour la pastille (sans s'afficher)", async () => {
    await renderScreen(
      <>
        <PushHarness />
        <PromptHarness />
      </>,
    );
    await eventually(() => expect(mockApi.unreadCount).toHaveBeenCalledTimes(1));
    const received = mockNotifications.addNotificationReceivedListener.mock.lastCall![0] as () => void;
    mockApi.unreadCount.mockResolvedValue({ count: 1 });
    await act(async () => received());
    await eventually(() => expect(mockApi.unreadCount).toHaveBeenCalledTimes(2));
  });
});

describe("au premier tampon reçu", () => {
  it("présente l'écran d'explication des notifications, une seule fois", async () => {
    mockExplain.mockResolvedValue(true);
    mockApi.unreadCount.mockResolvedValue({ count: 1 });
    mockApi.notifications.mockResolvedValue({ items: [notification()], nextCursor: null });
    await renderScreen(<Slot initial={<PromptHarness key="1" />} />);
    await eventually(() =>
      expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/notifications-permission", params: { reason: "stamp" } }),
    );
    await show(null);
    await show(<PromptHarness key="2" />);
    await act(async () => undefined);
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });

  it("rien si l'explication a déjà été donnée, si ce n'est pas un tampon, ou hors des onglets", async () => {
    mockApi.unreadCount.mockResolvedValue({ count: 1 });
    mockApi.notifications.mockResolvedValue({ items: [notification()], nextCursor: null });
    // L'explication a déjà été donnée.
    await renderScreen(<Slot initial={<PromptHarness key="1" />} />);
    await eventually(() => expect(mockExplain).toHaveBeenCalled());
    await act(async () => undefined);
    expect(mockApi.notifications).not.toHaveBeenCalled();

    // Pas de tampon parmi les non lues.
    mockExplain.mockResolvedValue(true);
    mockApi.notifications.mockResolvedValue({ items: [notification({ type: "follow", recipe: null })], nextCursor: null });
    await show(<PromptHarness key="2" />);
    await eventually(() => expect(mockApi.notifications).toHaveBeenCalled());
    await act(async () => undefined);
    expect(mockRouter.push).not.toHaveBeenCalled();

    // Hors des onglets (saisie, mode cuisine) : rien n'est vérifié.
    await show(null);
    mockExplain.mockClear();
    await show(<PromptHarness key="3" active={false} />);
    await act(async () => undefined);
    expect(mockExplain).not.toHaveBeenCalled();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});
