import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react-native";
import { type ReactNode } from "react";

import { api, ApiError } from "@/lib/api";
import { forgetLocalData, localKey } from "@/lib/local-data";
import { useMe } from "@/lib/me";
import { me } from "@/test/discover";

jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }) }));
jest.mock("@/lib/api", () => ({ ...jest.requireActual("@/lib/api"), api: { me: jest.fn() } }));
const mockMe = api.me as jest.Mock;

async function renderUseMe() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(() => useMe(), { wrapper });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  mockMe.mockReset();
});

describe("mon compte hors ligne", () => {
  it("garde la dernière copie et la ressert sans réseau", async () => {
    mockMe.mockResolvedValueOnce(me({ pantryStaples: ["sel"] }));
    const first = await renderUseMe();
    await waitFor(() => expect(first.result.current.data?.preferences.pantryStaples).toEqual(["sel"]));
    await waitFor(async () => expect(await AsyncStorage.getItem(localKey("me", "u1"))).not.toBeNull());

    mockMe.mockRejectedValueOnce(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    const offline = await renderUseMe();
    await waitFor(() => expect(offline.result.current.data?.preferences.pantryStaples).toEqual(["sel"]));
  });

  it("sans copie, ou pour une autre erreur, l'erreur remonte", async () => {
    mockMe.mockRejectedValueOnce(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    const offline = await renderUseMe();
    await waitFor(() => expect(offline.result.current.isError).toBe(true));

    await AsyncStorage.setItem(localKey("me", "u1"), JSON.stringify(me()));
    mockMe.mockRejectedValueOnce(new ApiError(401, "UNAUTHORIZED", "Connecte-toi."));
    const denied = await renderUseMe();
    await waitFor(() => expect(denied.result.current.isError).toBe(true));
  });

  it("la déconnexion efface les copies hors ligne, et rien d'autre", async () => {
    await AsyncStorage.multiSet([
      [localKey("me", "u1"), "{}"],
      [localKey("savedRecipes", "u1"), "{}"],
      [localKey("savedRecipes", "u2"), "{}"],
      ["feuillete.shopping", "[]"],
    ]);
    await forgetLocalData();
    expect(await AsyncStorage.getAllKeys()).toEqual(["feuillete.shopping"]);
  });
});
