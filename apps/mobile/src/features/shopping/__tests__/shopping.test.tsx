import { type ShoppingItem, type ShoppingList } from "@feuillete/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, renderHook, screen, waitFor, within } from "@testing-library/react-native";
import { type ReactNode } from "react";
import { Share } from "react-native";

import Shopping from "@/app/(tabs)/shopping";
import { shoppingApi } from "@/features/shopping/api";
import { useAddRecipeToList } from "@/features/shopping/hooks";
import { applyOps, recipesOf, toList } from "@/features/shopping/list";
import { getShoppingStore, resetShoppingStores } from "@/features/shopping/store";
import { ApiError, api } from "@/lib/api";
import { me } from "@/test/discover";
import { renderScreen } from "@/test/render";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
}));
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }), signOut: jest.fn() }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return { ...actual, api: { me: jest.fn(), ingredients: jest.fn() } };
});
jest.mock("@/features/shopping/api", () => ({
  shoppingApi: {
    list: jest.fn(),
    addRecipe: jest.fn(),
    removeRecipe: jest.fn(),
    addItem: jest.fn(),
    setChecked: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
  },
}));

const mockApi = api as unknown as Record<"me" | "ingredients", jest.Mock>;
const mockShop = shoppingApi as unknown as Record<keyof typeof shoppingApi, jest.Mock>;

const GRATIN = "00000000-0000-4000-8000-000000000001";
const QUICHE = "00000000-0000-4000-8000-000000000002";
const gratin = { recipeId: GRATIN, title: "Gratin", servings: 4 };
const quiche = { recipeId: QUICHE, title: "Quiche", servings: 4 };

const item = (n: number, patch: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id: `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  label: `Article ${n}`,
  quantity: null,
  unit: null,
  aisle: "misc",
  checked: false,
  sources: [],
  updatedAt: "2026-12-12T10:00:00.000Z",
  ...patch,
});

const poireaux = item(1, { label: "Poireaux", quantity: 6, unit: "piece", aisle: "produce", sources: [gratin, quiche] });
const beurre = item(2, { label: "Beurre", quantity: 40, unit: "g", aisle: "dairy", sources: [gratin] });
const pain = item(3, { label: "Pain", aisle: "bakery" });
const pommes = item(4, { label: "Pommes", quantity: 1, unit: "kg", aisle: "produce", checked: true });
const weekList = (): ShoppingList => toList([beurre, pain, pommes, poireaux]);

const network = () => new ApiError(0, "NETWORK", "Impossible de joindre le serveur.");
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const box = (name: RegExp) => screen.getByRole("checkbox", { name });
const isChecked = (name: RegExp) => box(name).props.accessibilityState?.checked;

beforeEach(async () => {
  jest.clearAllMocks();
  resetShoppingStores();
  await AsyncStorage.clear();
  mockApi.me.mockResolvedValue(me());
  mockApi.ingredients.mockResolvedValue({ items: [] });
  mockShop.list.mockResolvedValue(weekList());
});

afterEach(() => resetShoppingStores());

describe("Liste de courses : logique", () => {
  it("range par rayon dans l'ordre du MVP, non cochés d'abord", () => {
    const list = weekList();
    expect(list.aisles.map((a) => a.label)).toEqual(["Fruits & légumes", "Crèmerie", "Boulangerie"]);
    expect(list.aisles[0]!.items.map((i) => i.label)).toEqual(["Poireaux", "Pommes"]);
    expect(list).toMatchObject({ total: 4, checked: 1 });
  });

  it("applique les changements en attente : cocher, ajouter, retirer une recette, vider", () => {
    const list = applyOps(weekList(), [
      { kind: "check", id: pain.id, checked: true },
      { kind: "add", item: item(9, { label: "Lait", aisle: "dairy" }) },
      { kind: "removeRecipe", recipeId: GRATIN },
    ]);
    // Le beurre ne venait que du gratin ; les poireaux gardent la quiche.
    expect(list.aisles.flatMap((a) => a.items.map((i) => [i.label, i.checked, i.sources.length]))).toEqual([
      ["Poireaux", false, 1],
      ["Pommes", true, 0],
      ["Lait", false, 0],
      ["Pain", true, 0],
    ]);
    expect(applyOps(list, [{ kind: "clear", scope: "checked" }]).total).toBe(2);
    expect(recipesOf(weekList())).toEqual([
      { recipeId: GRATIN, title: "Gratin", itemCount: 2 },
      { recipeId: QUICHE, title: "Quiche", itemCount: 1 },
    ]);
  });
});

describe("Liste de courses : écran", () => {
  it("montre les articles par rayon, les recettes d'origine et les quantités fusionnées", async () => {
    await renderScreen(<Shopping />);
    expect(await screen.findByText("Fruits & légumes · 1")).toBeOnTheScreen();
    expect(screen.getByText("Crèmerie · 1")).toBeOnTheScreen();
    expect(screen.getByText("pour 2 recettes")).toBeOnTheScreen();
    expect(box(/^Poireaux, 6/)).toBeOnTheScreen();
    expect(box(/^Beurre, 40 g$/)).toBeOnTheScreen();
    // Un article venu de deux recettes garde leur trace.
    expect(screen.getByText("Gratin · Quiche")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Gratin, 2 articles" })).toBeOnTheScreen();
    expect(screen.getByText(/sel, poivre, huile ne sont pas ajoutés/)).toBeOnTheScreen();
  });

  it("coche tout de suite, avant la réponse du serveur", async () => {
    const answer = deferred<ShoppingItem>();
    mockShop.setChecked.mockReturnValue(answer.promise);
    await renderScreen(<Shopping />);
    await fireEvent.press(await screen.findByRole("checkbox", { name: /^Pain$/ }));
    expect(isChecked(/^Pain$/)).toBe(true);
    expect(mockShop.setChecked).toHaveBeenCalledWith(pain.id, true);
    await act(async () => answer.resolve({ ...pain, checked: true }));
    expect(isChecked(/^Pain$/)).toBe(true);
    expect(screen.getByRole("button", { name: "Vider les cochés (2)" })).toBeOnTheScreen();
  });

  it("revient en arrière et prévient quand le serveur refuse", async () => {
    mockShop.setChecked.mockRejectedValue(new ApiError(404, "NOT_FOUND", "Article introuvable."));
    await renderScreen(<Shopping />);
    await fireEvent.press(await screen.findByRole("checkbox", { name: /^Pain$/ }));
    expect(await screen.findByText("L'article n'a pas pu être coché")).toBeOnTheScreen();
    expect(screen.getByText("Article introuvable.")).toBeOnTheScreen();
    expect(isChecked(/^Pain$/)).toBe(false);
    // La liste est rechargée pour repartir de l'état du serveur.
    await waitFor(() => expect(mockShop.list).toHaveBeenCalledTimes(2));
  });

  it("hors ligne : garde la case cochée, la met en file et l'envoie au retour du réseau", async () => {
    mockShop.setChecked.mockRejectedValueOnce(network());
    await renderScreen(<Shopping />);
    await fireEvent.press(await screen.findByRole("checkbox", { name: /^Pain$/ }));
    expect(await screen.findByText("Hors ligne : 1 changement partira au retour du réseau.")).toBeOnTheScreen();
    expect(isChecked(/^Pain$/)).toBe(true);
    // La file survit à une fermeture de l'app.
    await waitFor(async () => expect(await AsyncStorage.getItem("feuillete.shopping.u1")).toContain('"kind":"check"'));

    mockShop.setChecked.mockResolvedValueOnce({ ...pain, checked: true });
    mockShop.list.mockResolvedValue(toList([beurre, { ...pain, checked: true }, pommes, poireaux]));
    await act(() => getShoppingStore("u1").refresh());
    expect(mockShop.setChecked).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/Hors ligne/)).toBeNull();
    expect(isChecked(/^Pain$/)).toBe(true);
    expect(getShoppingStore("u1").getSnapshot().pending).toEqual([]);
  });

  it("hors ligne au lancement : montre la dernière liste gardée sur le téléphone", async () => {
    await AsyncStorage.setItem(
      "feuillete.shopping.u1",
      JSON.stringify({ server: weekList(), ops: [{ kind: "check", id: pain.id, checked: true }] }),
    );
    mockShop.list.mockRejectedValue(network());
    mockShop.setChecked.mockRejectedValue(network());
    await renderScreen(<Shopping />);
    expect(await screen.findByText("Hors ligne : 1 changement partira au retour du réseau.")).toBeOnTheScreen();
    expect(isChecked(/^Pain$/)).toBe(true);
    expect(box(/^Poireaux/)).toBeOnTheScreen();
  });

  it("ajoute un article à la main, analysé et rangé sans attendre", async () => {
    mockApi.ingredients.mockResolvedValue({
      items: [{ id: "00000000-0000-4000-8000-0000000000aa", name: "lait", plural: null, aisle: "dairy" }],
    });
    const answer = deferred<ShoppingItem>();
    mockShop.addItem.mockReturnValue(answer.promise);
    await renderScreen(<Shopping />);
    await fireEvent.press(await screen.findByRole("button", { name: "Ajouter un article" }));
    await fireEvent.changeText(screen.getByLabelText("Article"), "2 l lait");
    await waitFor(() => expect(mockApi.ingredients).toHaveBeenCalled());
    await fireEvent.press(screen.getByRole("button", { name: "Ajouter" }));

    expect(mockShop.addItem).toHaveBeenCalledWith({ id: expect.stringMatching(/^[0-9a-f-]{36}$/), label: "Lait", quantity: 2, unit: "l" });
    expect(screen.getByText("« Lait » est sur ta liste.")).toBeOnTheScreen();
    expect(box(/^Lait, 2 l$/)).toBeOnTheScreen();
    expect(screen.getByText("Crèmerie · 2")).toBeOnTheScreen();
    const sent = mockShop.addItem.mock.calls[0][0];
    await act(async () => answer.resolve(item(9, { id: sent.id, label: "Lait", quantity: 2, unit: "l", aisle: "dairy" })));
    expect(box(/^Lait, 2 l$/)).toBeOnTheScreen();
  });

  it("refuse une saisie vide, avec le message sous le champ", async () => {
    await renderScreen(<Shopping />);
    await fireEvent.press(await screen.findByRole("button", { name: "Ajouter un article" }));
    await fireEvent.press(screen.getByRole("button", { name: "Ajouter" }));
    expect(screen.getByText("Écris ce qu'il te faut, par exemple « 2 l lait ».")).toBeOnTheScreen();
    expect(mockShop.addItem).not.toHaveBeenCalled();
  });

  it("retire d'un coup les articles d'une recette", async () => {
    mockShop.removeRecipe.mockResolvedValue(toList([pain, pommes, { ...poireaux, quantity: 3, sources: [quiche] }]));
    await renderScreen(<Shopping />);
    await fireEvent.press(await screen.findByRole("button", { name: "Gratin, 2 articles" }));
    await fireEvent.press(screen.getByRole("button", { name: "Retirer ses articles" }));
    expect(mockShop.removeRecipe).toHaveBeenCalledWith(GRATIN);
    expect(await screen.findByText("Articles de « Gratin » retirés")).toBeOnTheScreen();
    await waitFor(() => expect(box(/^Poireaux, 3/)).toBeOnTheScreen());
    expect(screen.queryByRole("checkbox", { name: /^Beurre/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Gratin/ })).toBeNull();
  });

  it("vide les articles cochés", async () => {
    mockShop.clear.mockResolvedValue(toList([beurre, pain, poireaux]));
    await renderScreen(<Shopping />);
    await fireEvent.press(await screen.findByRole("button", { name: "Vider les cochés (1)" }));
    expect(mockShop.clear).toHaveBeenCalledWith("checked");
    expect(screen.queryByRole("checkbox", { name: /^Pommes/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Vider les cochés/ })).toBeNull();
  });

  it("tout effacer demande une confirmation", async () => {
    mockShop.clear.mockResolvedValue(toList([]));
    await renderScreen(<Shopping />);
    await fireEvent.press(await screen.findByRole("button", { name: "Tout effacer" }));
    expect(mockShop.clear).not.toHaveBeenCalled();
    const dialog = screen.getByText("Tout effacer ?").parent!.parent!;
    await fireEvent.press(within(dialog).getByRole("button", { name: "Tout effacer" }));
    expect(mockShop.clear).toHaveBeenCalledWith("all");
    expect(await screen.findByText("Ta liste est vide")).toBeOnTheScreen();
  });

  it("supprime un article par appui long, avec « Annuler »", async () => {
    mockShop.removeItem.mockReturnValue(new Promise(() => undefined));
    mockShop.addItem.mockResolvedValue(pain);
    await renderScreen(<Shopping />);
    await fireEvent(await screen.findByRole("checkbox", { name: /^Pain$/ }), "longPress");
    expect(screen.queryByRole("checkbox", { name: /^Pain$/ })).toBeNull();
    expect(mockShop.removeItem).toHaveBeenCalledWith(pain.id);
    await fireEvent.press(screen.getByRole("button", { name: "Annuler" }));
    expect(await screen.findByRole("checkbox", { name: /^Pain$/ })).toBeOnTheScreen();
  });

  it("partage la liste en texte, sans les articles cochés", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    await renderScreen(<Shopping />);
    await fireEvent.press(await screen.findByRole("button", { name: "Partager la liste" }));
    const message = share.mock.calls[0]![0] as { message: string };
    expect(message.message).toContain("Fruits & légumes\n- Poireaux : 6");
    expect(message.message).not.toContain("Pommes");
  });

  it("vide : invite à ajouter quelque chose", async () => {
    mockShop.list.mockResolvedValue(toList([]));
    await renderScreen(<Shopping />);
    expect(await screen.findByText("Ta liste est vide")).toBeOnTheScreen();
    expect(screen.getByText("ajoute les ingrédients d'une recette, ou un article à la main")).toBeOnTheScreen();
  });

  it("erreur au premier chargement : message et « Réessayer »", async () => {
    mockShop.list.mockRejectedValueOnce(new ApiError(500, "INTERNAL", "Erreur 500"));
    await renderScreen(<Shopping />);
    expect(await screen.findByText("Ta liste n'a pas pu être chargée")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Fruits & légumes · 1")).toBeOnTheScreen();
  });

  it("hors ligne sans copie sur le téléphone : état « Pas de réseau »", async () => {
    mockShop.list.mockRejectedValue(network());
    await renderScreen(<Shopping />);
    expect(await screen.findByText("Pas de réseau")).toBeOnTheScreen();
  });
});

describe("useAddRecipeToList (pour la fiche recette)", () => {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

  it("ajoute la recette et met à jour la liste", async () => {
    mockShop.addRecipe.mockResolvedValue(weekList());
    const { result } = await renderHook(() => useAddRecipeToList(), { wrapper });
    let outcome: string | undefined;
    await act(async () => {
      outcome = await result.current.mutateAsync({ recipeId: GRATIN, servings: 2 });
    });
    expect(outcome).toBe("added");
    expect(mockShop.addRecipe).toHaveBeenCalledWith({ recipeId: GRATIN, servings: 2 });
    expect(getShoppingStore("u1").getSnapshot().view?.total).toBe(4);
  });

  it("sans réseau : mise en file, envoyée plus tard", async () => {
    mockShop.addRecipe.mockRejectedValueOnce(network());
    const { result } = await renderHook(() => useAddRecipeToList(), { wrapper });
    let outcome: string | undefined;
    await act(async () => {
      outcome = await result.current.mutateAsync({ recipeId: GRATIN, servings: 2, ingredientIds: [] });
    });
    expect(outcome).toBe("queued");
    expect(getShoppingStore("u1").getSnapshot().pending).toHaveLength(1);

    mockShop.addRecipe.mockResolvedValueOnce(weekList());
    await act(() => getShoppingStore("u1").refresh());
    expect(mockShop.addRecipe).toHaveBeenCalledTimes(2);
    expect(getShoppingStore("u1").getSnapshot().pending).toHaveLength(0);
  });

  it("une erreur du serveur est rendue à l'appelant", async () => {
    mockShop.addRecipe.mockRejectedValueOnce(new ApiError(404, "NOT_FOUND", "Recette introuvable."));
    const { result } = await renderHook(() => useAddRecipeToList(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ recipeId: GRATIN, servings: 2 })).rejects.toThrow("Recette introuvable.");
    });
    expect(getShoppingStore("u1").getSnapshot().pending).toHaveLength(0);
  });
});
