import { legalDocument } from "@feuillete/shared";
import { screen } from "@testing-library/react-native";

import LegalDocScreen from "@/app/legal/[doc]";
import { api, ApiError } from "@/lib/api";
import { renderScreen } from "@/test/render";

let mockDoc = "confidentialite";
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ doc: mockDoc }),
}));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: null }) }));
jest.mock("@/lib/api", () => ({ ...jest.requireActual("@/lib/api"), api: { legal: jest.fn() } }));
const mockLegal = api.legal as jest.Mock;

const info = { publisher: "Camille Exemple", contact: "contact@exemple.fr", host: "Hébergeur Exemple" };

beforeEach(() => {
  mockLegal.mockReset();
  mockDoc = "confidentialite";
});

describe("textes légaux", () => {
  it("affiche le texte servi par l'API, avec l'éditeur et le contact", async () => {
    mockLegal.mockResolvedValue(legalDocument("confidentialite", info));
    await renderScreen(<LegalDocScreen />);
    expect(await screen.findByRole("header", { name: "Qui est responsable" })).toBeOnTheScreen();
    expect(screen.getByText(/Camille Exemple.*contact@exemple\.fr/)).toBeOnTheScreen();
    expect(mockLegal).toHaveBeenCalledWith("confidentialite");
  });

  it("document inconnu : les conditions ; sans réseau : on propose de réessayer", async () => {
    mockDoc = "autre";
    mockLegal.mockRejectedValue(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await renderScreen(<LegalDocScreen />);
    expect(await screen.findByText("Impossible d'afficher ce texte")).toBeOnTheScreen();
    expect(mockLegal).toHaveBeenCalledWith("conditions");
  });
});
