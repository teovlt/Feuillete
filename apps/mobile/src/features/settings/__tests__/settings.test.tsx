import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { Linking } from "react-native";

import EditProfile from "@/app/profile/edit";
import DeleteAccount from "@/app/settings/delete-account";
import Settings from "@/app/settings/index";
import Pantry from "@/app/settings/pantry";
import ChangePassword from "@/app/settings/password";
import Tastes from "@/app/settings/tastes";
import { changePassword, deleteAccount, hasPassword } from "@/features/settings/account";
import { ApiError, api } from "@/lib/api";
import { notificationPermission } from "@/lib/notifications";
import { signOut } from "@/lib/auth-client";
import { renderScreen } from "@/test/render";
import { me } from "@/test/profile";
import { ThemePreferenceProvider } from "@/theme";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: jest.fn(() => ({})),
  // Comme à l'écran : le rappel tourne au montage (l'écran prend le focus).
  useFocusEffect: (callback: () => void) =>
    (jest.requireActual("react") as { useEffect: (effect: () => void, deps: unknown[]) => void }).useEffect(callback, [callback]),
}));
jest.mock("@/lib/notifications", () => ({ notificationPermission: jest.fn(async () => "granted") }));
jest.mock("@/lib/auth-client", () => ({
  ...jest.requireActual("@/lib/auth-errors"),
  useSession: () => ({ data: { user: { id: "u1" } } }),
  signOut: jest.fn(async () => undefined),
}));
jest.mock("@/features/settings/account", () => ({ changePassword: jest.fn(), deleteAccount: jest.fn(), hasPassword: jest.fn() }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  const fns: Record<string, jest.Mock> = {};
  return { ...actual, api: new Proxy({}, { get: (_t, key: string) => (fns[key] ??= jest.fn()) }) };
});

const mockApi = api as unknown as Record<keyof typeof api, jest.Mock>;
const mockRouter = router as unknown as Record<"push" | "back", jest.Mock>;
const mockAccount = { changePassword, deleteAccount, hasPassword } as unknown as Record<
  "changePassword" | "deleteAccount" | "hasPassword",
  jest.Mock
>;
const mockSignOut = signOut as unknown as jest.Mock;
const mockPermission = notificationPermission as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.me.mockResolvedValue(me());
  mockApi.updateProfile.mockImplementation(async (patch: Record<string, unknown>) => ({
    ...me(),
    profile: { ...me().profile, isPrivate: Boolean(patch.isPrivate) },
  }));
  mockApi.updatePreferences.mockImplementation(async (patch: Record<string, unknown>) => ({
    ...me(),
    preferences: { ...me().preferences, ...patch },
  }));
  mockAccount.hasPassword.mockResolvedValue(true);
  mockPermission.mockResolvedValue("granted");
});

describe("Réglages", () => {
  it("passe le compte en privé", async () => {
    await renderScreen(<Settings />);
    const toggle = await screen.findByRole("switch", { name: "Compte privé" });
    expect(toggle.props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(toggle);
    expect(mockApi.updateProfile).toHaveBeenCalledWith({ isPrivate: true });
    expect(await screen.findByText("Ton compte est privé")).toBeOnTheScreen();
  });

  it("repasser en public avec des demandes en attente demande confirmation", async () => {
    mockApi.me.mockResolvedValue({
      ...me(),
      profile: { ...me().profile, isPrivate: true },
      counts: { recipes: 0, stamps: 0, followers: 0, following: 0, pendingRequests: 3 },
    });
    await renderScreen(<Settings />);
    await fireEvent.press(await screen.findByRole("switch", { name: "Compte privé" }));
    expect(mockApi.updateProfile).not.toHaveBeenCalled();
    expect(screen.getByText(/3 demandes en attente seront acceptées/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Passer en public" }));
    expect(mockApi.updateProfile).toHaveBeenCalledWith({ isPrivate: false });
  });

  it("un interrupteur de notification couvre les types regroupés par la spec", async () => {
    await renderScreen(<Settings />);
    const follows = await screen.findByRole("switch", { name: "Nouvel abonné ou demande" });
    expect(follows.props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByRole("switch", { name: "Suggestion du soir" }).props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(follows);
    expect(mockApi.updatePreferences).toHaveBeenCalledWith({ notificationPrefs: { follow: false, follow_request: false } });
  });

  it("notifications pas encore demandées sur ce téléphone : l'écran d'explication puis la demande", async () => {
    mockPermission.mockResolvedValue("undetermined");
    await renderScreen(<Settings />);
    await fireEvent.press(await screen.findByRole("button", { name: "Activer sur ce téléphone" }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/notifications-permission", params: { reason: "settings" } });
  });

  it("notifications refusées par le téléphone : ouvre ses réglages", async () => {
    const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    mockPermission.mockResolvedValue("denied");
    await renderScreen(<Settings />);
    await fireEvent.press(await screen.findByRole("button", { name: "Coupées sur ce téléphone, Réglages du téléphone" }));
    expect(openSettings).toHaveBeenCalled();
  });

  it("notifications autorisées par le téléphone : simple rappel", async () => {
    await renderScreen(<Settings />);
    expect(await screen.findByText("Activées")).toBeOnTheScreen();
  });

  it("le carnet de nuit se règle et reste sur le téléphone", async () => {
    await renderScreen(
      <ThemePreferenceProvider>
        <Settings />
      </ThemePreferenceProvider>,
    );
    const night = await screen.findByRole("radio", { name: "Carnet de nuit" });
    await fireEvent.press(night);
    await waitFor(() => expect(AsyncStorage.setItem).toHaveBeenCalledWith("feuillete.theme", "dark"));
    expect(screen.getByRole("radio", { name: "Carnet de nuit" }).props.accessibilityState).toMatchObject({ checked: true });
  });

  it("une erreur du serveur s'affiche en toast", async () => {
    mockApi.updateProfile.mockRejectedValueOnce(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await renderScreen(<Settings />);
    await fireEvent.press(await screen.findByRole("switch", { name: "Compte privé" }));
    expect(await screen.findByText("Impossible de joindre le serveur.")).toBeOnTheScreen();
  });

  it("se déconnecter vide le cache", async () => {
    await renderScreen(<Settings />);
    await fireEvent.press(await screen.findByRole("button", { name: "Me déconnecter" }));
    expect(mockSignOut).toHaveBeenCalled();
  });
});

describe("Ingrédients de base", () => {
  it("retirer, ajouter (sans doublon) et enregistrer", async () => {
    await renderScreen(<Pantry />);
    await fireEvent.press(await screen.findByRole("button", { name: "Retirer poivre" }));
    const field = screen.getByLabelText("Ajouter un ingrédient");
    await fireEvent.changeText(field, "Sel");
    await fireEvent.press(screen.getByRole("button", { name: "Ajouter" }));
    expect(screen.getByText("Déjà dans la liste.")).toBeOnTheScreen();
    await fireEvent.changeText(field, "Huile d'olive");
    await fireEvent.press(screen.getByRole("button", { name: "Ajouter" }));
    await fireEvent.press(screen.getByRole("togglebutton", { name: "sucre" }));
    await fireEvent.press(screen.getByRole("button", { name: "Enregistrer" }));
    expect(mockApi.updatePreferences).toHaveBeenCalledWith({ pantryStaples: ["sel", "huile", "huile d'olive", "sucre"] });
    expect(await screen.findByText("Ingrédients de base enregistrés")).toBeOnTheScreen();
  });

  it("le refus du serveur s'affiche sous le champ", async () => {
    mockApi.updatePreferences.mockRejectedValueOnce(
      new ApiError(400, "VALIDATION_ERROR", "Données invalides.", [{ instancePath: "/pantryStaples", message: "30 ingrédients maximum." }]),
    );
    await renderScreen(<Pantry />);
    await fireEvent.press(await screen.findByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("30 ingrédients maximum.")).toBeOnTheScreen();
  });
});

describe("Mes goûts", () => {
  it("reprend les puces de l'onboarding et enregistre", async () => {
    mockApi.me.mockResolvedValue(me({ diets: ["vegetarian"] }));
    await renderScreen(<Tastes />);
    const veggie = await screen.findByRole("togglebutton", { name: "Végétarien" });
    expect(veggie.props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(veggie);
    await fireEvent.press(screen.getByRole("togglebutton", { name: "Arachides" }));
    await fireEvent.press(screen.getByRole("button", { name: "Enregistrer" }));
    expect(mockApi.updatePreferences).toHaveBeenCalledWith({ diets: [], allergies: ["peanuts"], cravings: [] });
  });
});

describe("Mot de passe", () => {
  it("vérifie la saisie, puis met l'erreur du serveur sous le bon champ", async () => {
    await renderScreen(<ChangePassword />);
    await fireEvent.changeText(screen.getByLabelText("Mot de passe actuel"), "ancien-mot-de-passe");
    await fireEvent.changeText(screen.getByLabelText("Nouveau mot de passe"), "nouveau-mot-de-passe");
    await fireEvent.changeText(screen.getByLabelText("Confirme le nouveau mot de passe"), "autre-chose");
    await fireEvent.press(screen.getByRole("button", { name: "Changer de mot de passe" }));
    expect(screen.getByText("Les deux mots de passe ne sont pas identiques.")).toBeOnTheScreen();
    expect(mockAccount.changePassword).not.toHaveBeenCalled();

    mockAccount.changePassword.mockResolvedValueOnce({ error: { code: "INVALID_PASSWORD", status: 400 } });
    await fireEvent.changeText(screen.getByLabelText("Confirme le nouveau mot de passe"), "nouveau-mot-de-passe");
    await fireEvent.press(screen.getByRole("button", { name: "Changer de mot de passe" }));
    expect(mockAccount.changePassword).toHaveBeenCalledWith("ancien-mot-de-passe", "nouveau-mot-de-passe");
    expect(await screen.findByText("Mot de passe incorrect.")).toBeOnTheScreen();

    mockAccount.changePassword.mockResolvedValueOnce({ error: null });
    await fireEvent.press(screen.getByRole("button", { name: "Changer de mot de passe" }));
    expect(await screen.findByText("Mot de passe changé")).toBeOnTheScreen();
    expect(mockRouter.back).toHaveBeenCalled();
  });
});

describe("Supprimer mon compte", () => {
  async function goToConfirm() {
    await renderScreen(<DeleteAccount />);
    expect(await screen.findByText("Tout ton carnet sera effacé")).toBeOnTheScreen();
    expect(mockAccount.deleteAccount).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Continuer" }));
    return screen.findByRole("header", { name: "Confirme la suppression" });
  }

  it("en deux temps : pseudo à saisir, mot de passe vérifié, puis suppression et déconnexion", async () => {
    await goToConfirm();
    const confirm = screen.getByRole("button", { name: "Supprimer définitivement" });
    expect(confirm.props.accessibilityState).toMatchObject({ disabled: true });

    await fireEvent.changeText(screen.getByLabelText("Ton pseudo"), "@Hugo");
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer définitivement" }));
    expect(screen.getByText("Ton mot de passe est requis.")).toBeOnTheScreen();

    mockAccount.deleteAccount.mockResolvedValueOnce({ error: { code: "INVALID_PASSWORD", status: 400 } });
    await fireEvent.changeText(screen.getByLabelText("Mot de passe"), "mauvais");
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer définitivement" }));
    expect(mockAccount.deleteAccount).toHaveBeenCalledWith("mauvais");
    expect(await screen.findByText("Mot de passe incorrect.")).toBeOnTheScreen();
    expect(mockSignOut).not.toHaveBeenCalled();

    mockAccount.deleteAccount.mockResolvedValueOnce({ error: null });
    await fireEvent.changeText(screen.getByLabelText("Mot de passe"), "le-bon-mot-de-passe");
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer définitivement" }));
    expect(mockAccount.deleteAccount).toHaveBeenLastCalledWith("le-bon-mot-de-passe");
    expect(await screen.findByText("Ton compte est supprimé")).toBeOnTheScreen();
    expect(mockSignOut).toHaveBeenCalled();
  });

  it("compte Google : pas de mot de passe ; connexion trop ancienne → message clair", async () => {
    mockAccount.hasPassword.mockResolvedValue(false);
    mockAccount.deleteAccount.mockResolvedValueOnce({ error: { code: "SESSION_EXPIRED", status: 400 } });
    await goToConfirm();
    expect(screen.queryByLabelText("Mot de passe")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Ton pseudo"), "hugo");
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer définitivement" }));
    expect(mockAccount.deleteAccount).toHaveBeenCalledWith(undefined);
    expect(await screen.findByText("Pour ta sécurité, reconnecte-toi puis réessaie.")).toBeOnTheScreen();
  });
});

describe("Modifier mon profil", () => {
  it("n'envoie que ce qui change, et met « pseudo déjà pris » sous le champ", async () => {
    mockApi.updateProfile.mockRejectedValueOnce(new ApiError(409, "USERNAME_TAKEN", "Ce pseudo est déjà pris."));
    await renderScreen(<EditProfile />);
    const username = await screen.findByLabelText("Pseudo");
    await fireEvent.changeText(username, "lea.cuisine");
    await fireEvent.changeText(screen.getByLabelText("Bio"), "Des gratins, surtout");
    await fireEvent.press(screen.getByRole("button", { name: "Enregistrer" }));
    expect(mockApi.updateProfile).toHaveBeenCalledWith({ username: "lea.cuisine", bio: "Des gratins, surtout" });
    expect(await screen.findByText("Ce pseudo est déjà pris.")).toBeOnTheScreen();

    await fireEvent.changeText(username, "Pas valide !");
    await fireEvent.press(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("3 à 24 caractères : lettres, chiffres, point ou tiret bas.", { exact: false })).toBeOnTheScreen();
    expect(mockApi.updateProfile).toHaveBeenCalledTimes(1);
  });

  it("enregistre et revient au profil", async () => {
    await renderScreen(<EditProfile />);
    await fireEvent.changeText(await screen.findByLabelText("Ville (facultatif)"), "Nantes");
    await fireEvent.press(screen.getByRole("button", { name: "Enregistrer" }));
    expect(mockApi.updateProfile).toHaveBeenCalledWith({ city: "Nantes" });
    expect(await screen.findByText("Profil enregistré")).toBeOnTheScreen();
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("propose la galerie, l'appareil photo ou de retirer la photo", async () => {
    mockApi.me.mockResolvedValue({ ...me(), image: "https://exemple.fr/avatar.webp" });
    await renderScreen(<EditProfile />);
    await fireEvent.press(await screen.findByRole("button", { name: "Changer la photo" }));
    const sheet = screen.getByRole("header", { name: "Photo de profil" });
    expect(sheet).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Retirer la photo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Enregistrer" }));
    expect(mockApi.updateProfile).toHaveBeenCalledWith({ avatarKey: null });
    expect(within(screen.getByLabelText("Ma photo de profil")).queryByText("HP")).toBeOnTheScreen();
  });
});
