import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react-native";

import { ApiStatus } from "../ApiStatus";

// Le client d'authentification (ESM, réseau) n'a pas sa place dans ce test : on simule une session vide.
jest.mock("@/lib/auth-client", () => ({ authClient: { getCookie: async () => "" } }));

async function renderWithQuery() {
  // gcTime infini : pas de minuteur de nettoyage qui garderait Jest en vie après les tests.
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return await render(
    <QueryClientProvider client={client}>
      <ApiStatus />
    </QueryClientProvider>,
  );
}

describe("ApiStatus", () => {
  afterEach(() => jest.restoreAllMocks());

  it("affiche le serveur joint quand /health répond", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ status: "ok", db: "up", version: "0.1.0" }), { status: 200 }));
    await renderWithQuery();
    expect(await screen.findByText("Serveur joint · base OK · v0.1.0")).toBeOnTheScreen();
  });

  it("signale un serveur injoignable", async () => {
    jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Network request failed"));
    await renderWithQuery();
    // ApiStatus réessaie une fois (1 s) avant d'afficher l'échec.
    expect(await screen.findByText("Serveur injoignable", {}, { timeout: 4000 })).toBeOnTheScreen();
  });
});
