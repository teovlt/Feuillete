import { DEFAULT_NOTIFICATION_PREFS } from "@feuillete/shared";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import CookingMode from "@/app/recipe/[id]/cook";
import { api } from "@/lib/api";
import { cancelTimerNotification, scheduleTimerNotification, shouldExplainNotifications } from "@/lib/notifications";
import { renderScreen } from "@/test/render";
import { me } from "@/test/discover";
import { RECIPE_ID, recipeDetail } from "@/test/recipe";

const mockPreventRemove = jest.fn();
const mockParams: { id: string; servings?: string } = { id: "00000000-0000-4000-8000-000000000001", servings: "2" };

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: jest.fn(),
  usePreventRemove: (prevent: boolean, callback: () => void) => mockPreventRemove(prevent, callback),
}));
jest.mock("expo-keep-awake", () => ({ useKeepAwake: jest.fn() }));
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: "success" },
  ImpactFeedbackStyle: { Light: "light" },
}));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }) }));
jest.mock("@/lib/notifications", () => ({
  shouldExplainNotifications: jest.fn(async () => false),
  scheduleTimerNotification: jest.fn(async () => "notif-1"),
  cancelTimerNotification: jest.fn(async () => undefined),
}));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return { ...actual, api: { recipe: jest.fn(), me: jest.fn() } };
});

const mockApi = api as unknown as Record<"recipe" | "me", jest.Mock>;
const mockRouter = router as unknown as Record<"push" | "replace" | "back", jest.Mock>;
const mockSchedule = scheduleTimerNotification as jest.Mock;
const mockCancel = cancelTimerNotification as jest.Mock;
const mockExplain = shouldExplainNotifications as jest.Mock;

const { useKeepAwake } = jest.requireMock("expo-keep-awake") as { useKeepAwake: jest.Mock };

/** Laisse passer le temps (horloge simulée) et les promesses qui en dépendent. */
async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.recipe.mockResolvedValue(recipeDetail());
  mockApi.me.mockResolvedValue(me());
  mockExplain.mockResolvedValue(false);
  mockSchedule.mockResolvedValue("notif-1");
});

afterEach(() => {
  jest.useRealTimers();
});

describe("Mode cuisine · navigation", () => {
  it("une étape par écran, l'écran reste allumé, les ingrédients de l'étape aux portions choisies", async () => {
    await renderScreen(<CookingMode />);
    expect(await screen.findByText("Fais fondre les poireaux dans le beurre, à feu doux, avec du sel.")).toBeOnTheScreen();
    expect(useKeepAwake).toHaveBeenCalledWith(undefined, { suppressDeactivateWarnings: true });
    expect(screen.getByRole("header", { name: "Étape 1 sur 3" })).toBeOnTheScreen();
    // Pour 2 au lieu de 4 : 2 poireaux (pièces arrondies au-dessus), 15 g de beurre, sel à volonté.
    expect(screen.getByText("2 poireaux")).toBeOnTheScreen();
    expect(screen.getByText("15 g beurre")).toBeOnTheScreen();
    expect(screen.getByText("à volonté sel")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Précédent" })).toBeDisabled();

    await fireEvent.press(screen.getByRole("button", { name: "Suivant" }));
    expect(screen.getByText("Ajoute la crème, mélange, puis verse dans le plat.")).toBeOnTheScreen();
    expect(screen.getByText("10 cl crème fraîche")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Précédent" }));
    expect(screen.getByRole("header", { name: "Étape 1 sur 3" })).toBeOnTheScreen();
  });

  it("à la fin, « Bravo ! Tu l'as faite ? » propose de tamponner", async () => {
    await renderScreen(<CookingMode />);
    await screen.findByRole("header", { name: "Étape 1 sur 3" });
    await fireEvent.press(screen.getByRole("button", { name: "Suivant" }));
    await fireEvent.press(screen.getByRole("button", { name: "Suivant" }));
    await fireEvent.press(screen.getByRole("button", { name: "Terminer" }));
    expect(screen.getByText("Bravo !")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Tu l'as faite ?" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Je l'ai fait !" }));
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: "/recipe/[id]/stamp", params: { id: RECIPE_ID } });
  });

  it("l'auteur n'a pas de proposition de tampon à la fin", async () => {
    mockApi.recipe.mockResolvedValue(recipeDetail({ steps: recipeDetail().steps.slice(0, 1) }, { isAuthor: true }));
    await renderScreen(<CookingMode />);
    await fireEvent.press(await screen.findByRole("button", { name: "Terminer" }));
    expect(screen.getByRole("header", { name: "C'est prêt !" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Je l'ai fait !" })).toBeNull();
  });

  it("quitter après avoir commencé demande confirmation", async () => {
    await renderScreen(<CookingMode />);
    await screen.findByRole("header", { name: "Étape 1 sur 3" });
    // Étape 1, aucun minuteur : on sort sans question.
    expect(mockPreventRemove).toHaveBeenLastCalledWith(false, expect.any(Function));
    await fireEvent.press(screen.getByRole("button", { name: "Quitter le mode cuisine" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Suivant" }));
    expect(mockPreventRemove).toHaveBeenLastCalledWith(true, expect.any(Function));
    await fireEvent.press(screen.getByRole("button", { name: "Quitter le mode cuisine" }));
    expect(screen.getByText("Quitter le mode cuisine ?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Continuer à cuisiner" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);

    // Le bouton retour d'Android passe par usePreventRemove : même dialogue.
    const [, onPrevented] = mockPreventRemove.mock.lastCall as [boolean, () => void];
    await act(async () => onPrevented());
    await fireEvent.press(screen.getByRole("button", { name: "Quitter" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(2);
  });
});

describe("Mode cuisine · minuteurs", () => {
  it("réglage « Minuteurs » coupé : le minuteur tourne, sans notification de fin programmée", async () => {
    mockApi.me.mockResolvedValue(me({ notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS, timer: false } }));
    await renderScreen(<CookingMode />);
    await screen.findByRole("header", { name: "Étape 1 sur 3" });
    await waitFor(() => expect(mockApi.me).toHaveBeenCalled());
    await act(async () => undefined);
    await fireEvent.press(screen.getByRole("button", { name: "Lancer le minuteur" }));
    expect(screen.getByRole("button", { name: "Mettre le minuteur en pause" })).toBeOnTheScreen();
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it("lance, décompte, met en pause et reprend, avec la notification de fin programmée puis annulée", async () => {
    jest.useFakeTimers({ now: new Date("2026-12-12T18:00:00Z") });
    await renderScreen(<CookingMode />);
    await screen.findByRole("header", { name: "Étape 1 sur 3" });
    expect(screen.getByText("12:00")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Lancer le minuteur" }));
    expect(mockSchedule).toHaveBeenCalledWith(expect.objectContaining({ seconds: 720, title: "C'est prêt !" }));
    await advance(61_000);
    expect(screen.getByText("10:59")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Mettre le minuteur en pause" }));
    expect(mockCancel).toHaveBeenCalledWith("notif-1");
    await advance(30_000);
    expect(screen.getByText("10:59")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Ajouter une minute" }));
    expect(screen.getByText("11:59")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Reprendre le minuteur" }));
    expect(mockSchedule).toHaveBeenLastCalledWith(expect.objectContaining({ seconds: 719 }));
  });

  it("plusieurs minuteurs à la fois : celui de l'étape 1 continue à l'étape 3 et sonne", async () => {
    jest.useFakeTimers({ now: new Date("2026-12-12T18:00:00Z") });
    await renderScreen(<CookingMode />);
    await screen.findByRole("header", { name: "Étape 1 sur 3" });
    await fireEvent.press(screen.getByRole("button", { name: "Lancer le minuteur" }));
    await fireEvent.press(screen.getByRole("button", { name: "Suivant" }));
    await fireEvent.press(screen.getByRole("button", { name: "Suivant" }));
    await fireEvent.press(screen.getByRole("button", { name: "Lancer le minuteur" }));
    expect(mockSchedule).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: /^Étape 1 : 12 minutes/ })).toBeOnTheScreen();

    await advance(720_000);
    expect(await screen.findByText("Étape 1 : c'est prêt !")).toBeOnTheScreen();
    expect(screen.getByText("Étape 1 · prêt !")).toBeOnTheScreen();
    // Celui de l'étape 3 (25 min) tourne encore.
    expect(screen.getByText("13:00")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: /^Étape 1 : minuteur terminé/ }));
    expect(screen.getByRole("header", { name: "Étape 1 sur 3" })).toBeOnTheScreen();
    expect(screen.getByText("C'est prêt !")).toBeOnTheScreen();
  });

  it("au premier minuteur, présente l'écran d'explication des notifications", async () => {
    mockExplain.mockResolvedValue(true);
    await renderScreen(<CookingMode />);
    await fireEvent.press(await screen.findByRole("button", { name: "Lancer le minuteur" }));
    await act(async () => undefined);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/notifications-permission", params: { reason: "timer" } });
  });

  it("quitter arrête les minuteurs et annule leurs notifications", async () => {
    await renderScreen(<CookingMode />);
    await fireEvent.press(await screen.findByRole("button", { name: "Lancer le minuteur" }));
    await act(async () => undefined);
    await fireEvent.press(screen.getByRole("button", { name: "Quitter le mode cuisine" }));
    expect(screen.getByText("Tes minuteurs en cours seront arrêtés.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Quitter" }));
    expect(mockCancel).toHaveBeenCalledWith("notif-1");
    expect(mockRouter.back).toHaveBeenCalled();
  });
});
