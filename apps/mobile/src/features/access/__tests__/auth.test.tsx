import { fireEvent, screen, waitFor } from "@testing-library/react-native";

import ForgotPassword from "@/app/(auth)/forgot-password";
import ResetPassword from "@/app/reset-password";
import SignIn from "@/app/(auth)/sign-in";
import SignUp from "@/app/(auth)/sign-up";
import { router } from "expo-router";

import { authClient, signInWithGoogle, signOut, useSession } from "@/lib/auth-client";
import { handOffEmail } from "@/features/access/email-handoff";
import { renderScreen } from "@/test/render";

let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
}));
jest.mock("expo-linking", () => ({ createURL: (path: string) => `feuillete://${path.replace(/^\//, "")}` }));
jest.mock("@/lib/auth-client", () => {
  const { authErrorField, authErrorMessage } = jest.requireActual("@/lib/auth-errors");
  return {
    authErrorField,
    authErrorMessage,
    signInWithGoogle: jest.fn(async () => ({ error: null })),
    useSession: jest.fn(() => ({ data: null, isPending: false })),
    signOut: jest.fn(async () => undefined),
    authClient: {
      signIn: { email: jest.fn(async () => ({ error: null })) },
      signUp: { email: jest.fn(async () => ({ error: null })) },
      requestPasswordReset: jest.fn(async () => ({ error: null })),
      resetPassword: jest.fn(async () => ({ error: null })),
    },
  };
});

const mockRouter = router as unknown as Record<"push" | "replace" | "back" | "dismissTo", jest.Mock>;
const client = authClient as unknown as {
  signIn: { email: jest.Mock };
  signUp: { email: jest.Mock };
  requestPasswordReset: jest.Mock;
  resetPassword: jest.Mock;
};

beforeEach(() => {
  jest.clearAllMocks();
  (useSession as jest.Mock).mockReturnValue({ data: null, isPending: false });
  mockParams = {};
});

describe("connexion", () => {
  it("signale les champs vides sans appeler l'API", async () => {
    await renderScreen(<SignIn />);
    await fireEvent.press(screen.getByRole("button", { name: "Me connecter" }));
    expect(screen.getByText("Adresse email invalide.")).toBeOnTheScreen();
    expect(screen.getByText("Mot de passe requis.")).toBeOnTheScreen();
    expect(client.signIn.email).not.toHaveBeenCalled();
  });

  it("se connecte avec l'email normalisé et traduit les erreurs", async () => {
    client.signIn.email.mockResolvedValueOnce({ error: { code: "INVALID_EMAIL_OR_PASSWORD", status: 401 } });
    await renderScreen(<SignIn />);
    await fireEvent.changeText(screen.getByLabelText("Email"), " Lea@Exemple.fr ");
    await fireEvent.changeText(screen.getByLabelText("Mot de passe"), "un-mot-de-passe");
    await fireEvent.press(screen.getByRole("button", { name: "Me connecter" }));
    expect(client.signIn.email).toHaveBeenCalledWith({ email: "lea@exemple.fr", password: "un-mot-de-passe" });
    expect(await screen.findByText("Email ou mot de passe incorrect.")).toBeOnTheScreen();
  });

  it("le lien « mot de passe oublié » reprend l'email saisi", async () => {
    await renderScreen(<SignIn />);
    await fireEvent.changeText(screen.getByLabelText("Email"), "lea@exemple.fr");
    await fireEvent.press(screen.getByRole("button", { name: "Mot de passe oublié ?" }));
    // L'email passe en mémoire, pas dans l'adresse (visible sur le web).
    expect(mockRouter.push).toHaveBeenCalledWith("/forgot-password");
    await renderScreen(<ForgotPassword />);
    expect(screen.getByLabelText("Email")).toHaveProp("value", "lea@exemple.fr");
  });
});

describe("inscription", () => {
  it("Google n'est proposé qu'après acceptation des conditions", async () => {
    await renderScreen(<SignUp />);
    await fireEvent.press(screen.getByRole("button", { name: "Continuer avec Google" }));
    expect(signInWithGoogle).not.toHaveBeenCalled();
    expect(screen.getByText("Coche la case pour accepter les conditions.")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("checkbox", { name: /J'accepte les conditions/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Continuer avec Google" }));
    expect(signInWithGoogle).toHaveBeenCalledTimes(1);
  });

  it("crée le compte avec les CGU acceptées", async () => {
    await renderScreen(<SignUp />);
    await fireEvent.changeText(screen.getByLabelText("Prénom ou nom"), "Léa Martin");
    await fireEvent.changeText(screen.getByLabelText("Pseudo"), "Lea.Cuisine");
    await fireEvent.changeText(screen.getByLabelText("Email"), "lea@exemple.fr");
    await fireEvent.changeText(screen.getByLabelText("Mot de passe"), "dix-caracteres");
    await fireEvent.press(screen.getByRole("button", { name: "Créer mon carnet" }));
    expect(client.signUp.email).not.toHaveBeenCalled();
    expect(screen.getByText("Il faut accepter les conditions pour créer un compte.")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("checkbox", { name: /J'accepte les conditions/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Créer mon carnet" }));
    expect(client.signUp.email).toHaveBeenCalledWith({
      name: "Léa Martin",
      username: "lea.cuisine",
      email: "lea@exemple.fr",
      password: "dix-caracteres",
      acceptTerms: true,
    });
  });

  it("affiche un pseudo déjà pris sous le champ Pseudo, pas en bas du formulaire", async () => {
    client.signUp.email.mockResolvedValueOnce({ error: { code: "USERNAME_IS_ALREADY_TAKEN", status: 400 } });
    await renderScreen(<SignUp />);
    await fireEvent.press(screen.getByRole("checkbox", { name: /J'accepte les conditions/ }));
    await fireEvent.changeText(screen.getByLabelText("Prénom ou nom"), "Léa Martin");
    await fireEvent.changeText(screen.getByLabelText("Pseudo"), "lea.cuisine");
    await fireEvent.changeText(screen.getByLabelText("Email"), "lea@exemple.fr");
    await fireEvent.changeText(screen.getByLabelText("Mot de passe"), "dix-caracteres");
    await fireEvent.press(screen.getByRole("button", { name: "Créer mon carnet" }));
    expect(screen.getByLabelText("Pseudo")).toHaveProp("accessibilityHint", "Ce pseudo est déjà pris.");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("les liens ouvrent les conditions et la confidentialité", async () => {
    await renderScreen(<SignUp />);
    await fireEvent.press(screen.getByRole("link", { name: "conditions d'utilisation" }));
    await fireEvent.press(screen.getByRole("link", { name: "politique de confidentialité" }));
    expect(mockRouter.push).toHaveBeenNthCalledWith(1, "/legal/conditions");
    expect(mockRouter.push).toHaveBeenNthCalledWith(2, "/legal/confidentialite");
  });
});

describe("mot de passe oublié", () => {
  it("envoie le lien vers l'app et confirme sans dire si le compte existe", async () => {
    handOffEmail("lea@exemple.fr");
    await renderScreen(<ForgotPassword />);
    expect(screen.getByLabelText("Email").props.value).toBe("lea@exemple.fr");
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer le lien" }));
    expect(client.requestPasswordReset).toHaveBeenCalledWith({ email: "lea@exemple.fr", redirectTo: "feuillete://reset-password" });
    expect(await screen.findByRole("header", { name: "Regarde tes mails" })).toBeOnTheScreen();
    expect(screen.getByText(/Si un carnet existe pour/)).toBeOnTheScreen();
  });

  it("refuse un email invalide", async () => {
    await renderScreen(<ForgotPassword />);
    await fireEvent.changeText(screen.getByLabelText("Email"), "lea@");
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer le lien" }));
    expect(screen.getByText("Adresse email invalide.")).toBeOnTheScreen();
    expect(client.requestPasswordReset).not.toHaveBeenCalled();
  });
});

describe("nouveau mot de passe", () => {
  it("un lien expiré propose d'en demander un autre", async () => {
    mockParams = { error: "INVALID_TOKEN" };
    await renderScreen(<ResetPassword />);
    await fireEvent.press(screen.getByRole("button", { name: "Demander un nouveau lien" }));
    expect(mockRouter.replace).toHaveBeenCalledWith("/forgot-password");
  });

  it("un lien expiré ouvert avec une session ouverte s'affiche aussi, avec un retour au carnet", async () => {
    (useSession as jest.Mock).mockReturnValue({ data: { user: { id: "u1" } }, isPending: false });
    mockParams = { error: "INVALID_TOKEN" };
    await renderScreen(<ResetPassword />);
    expect(screen.getByText("Ce lien n'est plus valable")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Retour à mon carnet" }));
    expect(mockRouter.replace).toHaveBeenCalledWith("/");
  });

  it("avec une session ouverte, changer le mot de passe la ferme aussi sur ce téléphone", async () => {
    (useSession as jest.Mock).mockReturnValue({ data: { user: { id: "u1" } }, isPending: false });
    mockParams = { token: "jeton" };
    await renderScreen(<ResetPassword />);
    await fireEvent.changeText(screen.getByLabelText("Nouveau mot de passe"), "nouveau-secret");
    await fireEvent.changeText(screen.getByLabelText("Confirme-le"), "nouveau-secret");
    await fireEvent.press(screen.getByRole("button", { name: "Changer mon mot de passe" }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/sign-in"));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("vérifie la confirmation, puis change le mot de passe", async () => {
    mockParams = { token: "jeton" };
    await renderScreen(<ResetPassword />);
    await fireEvent.changeText(screen.getByLabelText("Nouveau mot de passe"), "nouveau-secret");
    await fireEvent.changeText(screen.getByLabelText("Confirme-le"), "nouveau-secre");
    await fireEvent.press(screen.getByRole("button", { name: "Changer mon mot de passe" }));
    expect(screen.getByText("Les deux mots de passe ne sont pas les mêmes.")).toBeOnTheScreen();
    expect(client.resetPassword).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("Confirme-le"), "nouveau-secret");
    await fireEvent.press(screen.getByRole("button", { name: "Changer mon mot de passe" }));
    expect(client.resetPassword).toHaveBeenCalledWith({ newPassword: "nouveau-secret", token: "jeton" });
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith("/sign-in"));
    expect(screen.getByText("Mot de passe changé")).toBeOnTheScreen();
  });
});
