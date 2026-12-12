import { type Me, type Person } from "@feuillete/shared";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import Cravings from "@/app/(onboarding)/cravings";
import Friends from "@/app/(onboarding)/friends";
import Tastes from "@/app/(onboarding)/tastes";
import ChooseUsername from "@/app/(onboarding)/username";
import NotificationsPermission from "@/app/notifications-permission";
import { OnboardingProvider } from "@/features/access/onboarding";
import { ApiError, api } from "@/lib/api";
import { isOnboarded } from "@/lib/me";
import { requestNotifications } from "@/lib/notifications";
import { renderScreen } from "@/test/render";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({}),
}));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }), signOut: jest.fn() }));
jest.mock("@/lib/notifications", () => ({
  requestNotifications: jest.fn(async () => "granted"),
  markNotificationsExplained: jest.fn(async () => undefined),
}));
jest.mock("@/lib/api", () => {
  const { ApiError: RealApiError } = jest.requireActual("@/lib/api");
  return {
    ApiError: RealApiError,
    api: {
      me: jest.fn(),
      updateProfile: jest.fn(),
      completeOnboarding: jest.fn(),
      suggestedUsers: jest.fn(),
      searchUsers: jest.fn(),
      follow: jest.fn(),
      unfollow: jest.fn(),
    },
  };
});

const mockApi = api as unknown as Record<keyof typeof api, jest.Mock>;
const mockRouter = router as unknown as Record<"push" | "replace" | "back", jest.Mock>;

const me = (patch: Partial<Me> = {}): Me => ({
  id: "u1",
  name: "Léa Martin",
  email: "lea@exemple.fr",
  username: "lea",
  image: null,
  role: "user",
  profile: { bio: null, city: null, isPrivate: false, onboarded: false },
  preferences: {
    diets: [],
    allergies: [],
    cravings: [],
    pantryStaples: [],
    notificationPrefs: {} as Me["preferences"]["notificationPrefs"],
  },
  counts: { recipes: 0, stamps: 0, followers: 0, following: 0, pendingRequests: 0 },
  ...patch,
});

const hugo: Person = { id: "u2", name: "Hugo Petit", username: "hugo", image: null, bio: "Étudiant, budget serré", following: "none" };

beforeEach(() => jest.clearAllMocks());

describe("onboarding", () => {
  it("le compte n'est prêt qu'avec l'onboarding fini et un pseudo", () => {
    expect(isOnboarded(undefined)).toBe(false);
    expect(isOnboarded(me())).toBe(false);
    expect(isOnboarded(me({ profile: { ...me().profile, onboarded: true } }))).toBe(true);
    expect(isOnboarded(me({ username: null, profile: { ...me().profile, onboarded: true } }))).toBe(false);
  });

  it("les goûts se cochent et l'étape se passe", async () => {
    await renderScreen(
      <OnboardingProvider>
        <Tastes />
      </OnboardingProvider>,
    );
    expect(screen.getByRole("progressbar", { name: "Étape 1 sur 3" })).toBeOnTheScreen();
    const vegetarian = screen.getByRole("togglebutton", { name: "Végétarien" });
    await fireEvent.press(vegetarian);
    expect(screen.getByRole("togglebutton", { name: "Végétarien" }).props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Passer" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/cravings");
  });

  it("le pseudo déjà pris est signalé sur le champ", async () => {
    mockApi.updateProfile.mockRejectedValueOnce(new ApiError(409, "USERNAME_TAKEN", "Ce pseudo est déjà pris."));
    mockApi.updateProfile.mockResolvedValueOnce(me({ username: "lea.cuisine" }));
    await renderScreen(<ChooseUsername />);
    await fireEvent.changeText(screen.getByLabelText("Pseudo"), "lea");
    await fireEvent.press(screen.getByRole("button", { name: "C'est mon pseudo" }));
    expect(await screen.findByText("Ce pseudo est déjà pris.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Pseudo"), "Lea.Cuisine");
    await fireEvent.press(screen.getByRole("button", { name: "C'est mon pseudo" }));
    expect(mockApi.updateProfile).toHaveBeenLastCalledWith({ username: "lea.cuisine" });
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/tastes"));
  });

  it("on suit un proche puis on termine avec les choix des étapes précédentes", async () => {
    mockApi.suggestedUsers.mockResolvedValue({ items: [hugo] });
    mockApi.follow.mockResolvedValue({ status: "accepted" });
    mockApi.completeOnboarding.mockResolvedValue(me({ profile: { ...me().profile, onboarded: true } }));
    await renderScreen(
      <OnboardingProvider>
        <Cravings />
        <Friends />
      </OnboardingProvider>,
    );
    await fireEvent.press(screen.getByRole("togglebutton", { name: "Rapide" }));
    await fireEvent.press(screen.getByRole("togglebutton", { name: "Végé" }));

    await fireEvent.press(await screen.findByRole("button", { name: "Suivre Hugo Petit" }));
    expect(mockApi.follow).toHaveBeenCalledWith("hugo");
    expect(await screen.findByRole("button", { name: "Abonné à Hugo Petit, appuie pour annuler" })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Terminer" }));
    expect(mockApi.completeOnboarding).toHaveBeenCalledWith({ diets: [], allergies: [], cravings: ["quick", "veggie"] });
    expect(await screen.findByText("Ton carnet est prêt")).toBeOnTheScreen();
  });

  it("la recherche de proches et l'absence de résultat", async () => {
    mockApi.suggestedUsers.mockResolvedValue({ items: [] });
    mockApi.searchUsers.mockResolvedValue({ items: [], nextCursor: null });
    await renderScreen(
      <OnboardingProvider>
        <Friends />
      </OnboardingProvider>,
    );
    expect(await screen.findByText("Pas encore de suggestions")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Terminer sans suivre personne" })).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Rechercher"), "zoé");
    expect(await screen.findByText("Personne à ce nom")).toBeOnTheScreen();
    expect(mockApi.searchUsers).toHaveBeenCalledWith("zoé");
  });
});

describe("permission des notifications", () => {
  it("demande la permission seulement après l'explication", async () => {
    await renderScreen(<NotificationsPermission />);
    expect(screen.getByRole("header", { name: "On te prévient quand c'est prêt ?" })).toBeOnTheScreen();
    expect(requestNotifications).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Activer les notifications" }));
    expect(requestNotifications).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });

  it("si le téléphone les bloque, renvoie vers ses réglages", async () => {
    (requestNotifications as jest.Mock).mockResolvedValueOnce("denied");
    await renderScreen(<NotificationsPermission />);
    await fireEvent.press(screen.getByRole("button", { name: "Activer les notifications" }));
    expect(await screen.findByRole("button", { name: "Ouvrir les réglages du téléphone" })).toBeOnTheScreen();
  });
});
