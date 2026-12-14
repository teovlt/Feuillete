import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { Share } from "react-native";

import RecipeScreen from "@/app/recipe/[id]/index";
import { ApiError, api } from "@/lib/api";
import { keepOffline, offlineRecipe } from "@/features/recipe/offline";
import { me } from "@/test/discover";
import { renderScreen } from "@/test/render";
import { RECIPE_ID, recipeDetail, stampOf } from "@/test/recipe";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: "00000000-0000-4000-8000-000000000001" }),
}));
// L'ajout aux courses passe par le magasin de la liste (lot 6) : on ne garde que son point d'entrée.
const mockAddRecipe = jest.fn();
jest.mock("@/features/shopping/hooks", () => {
  const { useMutation } = jest.requireActual("@tanstack/react-query");
  return {
    ...jest.requireActual("@/features/shopping/hooks"),
    useAddRecipeToList: () => useMutation({ mutationFn: (input: unknown) => mockAddRecipe(input) }),
  };
});
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }) }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return {
    ...actual,
    api: {
      recipe: jest.fn(),
      recipeStamps: jest.fn(),
      saveRecipe: jest.fn(),
      unsaveRecipe: jest.fn(),
      follow: jest.fn(),
      unfollow: jest.fn(),
      notebooks: jest.fn(),
      addToNotebook: jest.fn(),
      removeFromNotebook: jest.fn(),
      createNotebook: jest.fn(),
      report: jest.fn(),
      me: jest.fn(),
    },
  };
});

type Fn =
  | "recipe"
  | "recipeStamps"
  | "saveRecipe"
  | "unsaveRecipe"
  | "follow"
  | "unfollow"
  | "notebooks"
  | "addToNotebook"
  | "removeFromNotebook"
  | "createNotebook"
  | "report"
  | "me";
const mockApi = api as unknown as Record<Fn, jest.Mock>;
const mockRouter = router as unknown as Record<"push" | "navigate" | "back", jest.Mock>;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockApi.recipe.mockResolvedValue(recipeDetail());
  mockApi.recipeStamps.mockResolvedValue({ items: [stampOf(1, { comment: "Je le refais dimanche" })], nextCursor: null });
  mockApi.saveRecipe.mockResolvedValue({ ok: true });
  mockApi.unsaveRecipe.mockResolvedValue({ ok: true });
  mockApi.report.mockResolvedValue({ ok: true });
  mockApi.notebooks.mockResolvedValue({
    items: [{ id: "00000000-0000-4000-8000-000000000501", name: "Noël", recipeCount: 2, covers: [], createdAt: "" }],
  });
  mockApi.addToNotebook.mockResolvedValue({ ok: true });
  mockAddRecipe.mockResolvedValue("added");
  mockApi.me.mockResolvedValue(me({ pantryStaples: [] }));
});

describe("Fiche recette", () => {
  it("montre la recette : auteur, temps, difficulté, budget, régimes, saison, allergènes, ingrédients par groupe, étapes", async () => {
    await renderScreen(<RecipeScreen />);
    expect(await screen.findByRole("header", { name: "Le gratin de poireaux de Mamie" })).toBeOnTheScreen();
    expect(mockApi.recipe).toHaveBeenCalledWith(RECIPE_ID);
    expect(screen.getByText("Léa Martin")).toBeOnTheScreen();
    expect(screen.getByText("128 personnes l'ont faite")).toBeOnTheScreen();
    expect(screen.getByLabelText("Temps total : 45 minutes")).toBeOnTheScreen();
    expect(screen.getByLabelText("Difficulté : Facile")).toBeOnTheScreen();
    expect(screen.getByLabelText("Budget : pas cher")).toBeOnTheScreen();
    expect(screen.getByText("préparation 15 min · cuisson 30 min")).toBeOnTheScreen();
    expect(screen.getByText("Végétarien")).toBeOnTheScreen();
    expect(screen.getByText("Saison : oct. à mars")).toBeOnTheScreen();
    expect(screen.getByText(/Lait/)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Pour le dessus" })).toBeOnTheScreen();
    expect(screen.getByText("Fais fondre les poireaux dans le beurre, à feu doux, avec du sel.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Minuteur de 12 minutes")).toBeOnTheScreen();
    expect(screen.getByText("→ Mamie en met toujours un peu plus !")).toBeOnTheScreen();
    expect(await screen.findByText("Je le refais dimanche")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Commentaires (2)" })).toBeOnTheScreen();
  });

  it("les portions recalculent les quantités en direct", async () => {
    await renderScreen(<RecipeScreen />);
    await screen.findByText("4 pers.");
    expect(screen.getByText("30 g")).toBeOnTheScreen();
    expect(screen.getByText("20 cl")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Moins, Portions" }));
    await fireEvent.press(screen.getByRole("button", { name: "Moins, Portions" }));
    expect(screen.getByText("2 pers.")).toBeOnTheScreen();
    expect(screen.getByText("15 g")).toBeOnTheScreen();
    expect(screen.getByText("10 cl")).toBeOnTheScreen();
    expect(screen.getAllByText("à volonté")).toHaveLength(1);
    // Le mode cuisine reprend les portions choisies.
    await fireEvent.press(screen.getByRole("button", { name: "Lancer le mode cuisine" }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/recipe/[id]/cook", params: { id: RECIPE_ID, servings: "2" } });
  });

  it("enregistre la recette tout de suite, et revient en arrière si le serveur refuse", async () => {
    await renderScreen(<RecipeScreen />);
    const bookmark = await screen.findByRole("button", { name: "Enregistrer dans mes favoris" });
    await fireEvent.press(bookmark);
    expect(mockApi.saveRecipe).toHaveBeenCalledWith(RECIPE_ID);
    expect(await screen.findByRole("button", { name: "Retirer de mes favoris" })).toBeOnTheScreen();
    expect(await screen.findByText("Enregistrée dans ton carnet")).toBeOnTheScreen();

    mockApi.unsaveRecipe.mockRejectedValueOnce(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await fireEvent.press(screen.getByRole("button", { name: "Retirer de mes favoris" }));
    expect(mockApi.unsaveRecipe).toHaveBeenCalledWith(RECIPE_ID);
    // Refusé (pas de réseau) : le marque-page revient, et on le dit.
    expect(await screen.findByText("Impossible de joindre le serveur.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retirer de mes favoris" })).toBeOnTheScreen();
  });

  it("le marque-page garde la fiche sur le téléphone", async () => {
    await renderScreen(<RecipeScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Enregistrer dans mes favoris" }));
    await waitFor(async () => expect(await offlineRecipe("u1", RECIPE_ID)).not.toBeNull());
  });

  it("une recette enregistrée s'ouvre sans réseau", async () => {
    await keepOffline("u1", recipeDetail({}, { saved: true }));
    mockApi.recipe.mockRejectedValue(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await renderScreen(<RecipeScreen />);
    expect(await screen.findByText(recipeDetail().title)).toBeOnTheScreen();
  });

  it("sans réseau, une recette jamais enregistrée affiche l'erreur", async () => {
    mockApi.recipe.mockRejectedValue(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await renderScreen(<RecipeScreen />);
    expect(await screen.findByText(/réseau|joindre/i)).toBeOnTheScreen();
    expect(screen.queryByText(recipeDetail().title)).toBeNull();
  });

  it("range la recette dans un carnet depuis le menu ⋯", async () => {
    await renderScreen(<RecipeScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Plus d'options" }));
    await fireEvent.press(screen.getByRole("button", { name: "Ranger dans un carnet" }));
    await fireEvent.press(await screen.findByRole("checkbox", { name: "Noël (2 recettes)" }));
    expect(mockApi.addToNotebook).toHaveBeenCalledWith("00000000-0000-4000-8000-000000000501", RECIPE_ID);
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Noël (2 recettes)" })).toBeChecked());
  });

  it("suit l'auteur (une demande si son compte est privé)", async () => {
    mockApi.follow.mockResolvedValue({ status: "pending" });
    await renderScreen(<RecipeScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Suivre Léa Martin" }));
    expect(mockApi.follow).toHaveBeenCalledWith("lea.cuisine");
    expect(await screen.findByText("Demande envoyée")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Demandé à Léa Martin, appuie pour annuler" })).toBeOnTheScreen();
  });

  it("l'auteur ouvre son profil (seul le @pseudo passe dans l'adresse)", async () => {
    await renderScreen(<RecipeScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Voir le profil de Léa Martin" }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/user/[username]", params: { username: "lea.cuisine" } });
  });

  it("« Je l'ai fait » ouvre l'écran du tampon", async () => {
    await renderScreen(<RecipeScreen />);
    await fireEvent.press(await screen.findByRole("togglebutton", { name: /^Tamponner/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/recipe/[id]/stamp", params: { id: RECIPE_ID } });
  });

  it("l'auteur ne peut ni tamponner sa recette ni se suivre", async () => {
    mockApi.recipe.mockResolvedValue(recipeDetail({}, { isAuthor: true }));
    await renderScreen(<RecipeScreen />);
    expect(await screen.findByText("toi")).toBeOnTheScreen();
    expect(screen.queryByRole("togglebutton", { name: /Tamponner/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Suivre/ })).toBeNull();
  });

  it("déjà faite 5 fois : le tampon, le compteur et la tache de café", async () => {
    mockApi.recipe.mockResolvedValue(recipeDetail({}, { stampCount: 5, coffeeStain: true }));
    await renderScreen(<RecipeScreen />);
    expect(await screen.findByText("Tu l'as faite 5 fois. Encore ?")).toBeOnTheScreen();
    expect(screen.getByLabelText("Tamponnée : tu l'as faite 5 fois")).toBeOnTheScreen();
  });

  it("ajoute les ingrédients cochés aux courses, aux portions choisies", async () => {
    await renderScreen(<RecipeScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Moins, Portions" }));
    await fireEvent.press(screen.getByRole("button", { name: "Ajouter aux courses" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "à volonté sel" }));
    await fireEvent.press(screen.getByRole("button", { name: "Ajouter 4 ingrédients" }));
    expect(mockAddRecipe).toHaveBeenCalledWith({
      recipeId: RECIPE_ID,
      servings: 3,
      ingredientIds: recipeDetail()
        .ingredients.filter((i) => i.name !== "sel")
        .map((i) => i.id),
    });
    expect(await screen.findByText("Ajouté à tes courses")).toBeOnTheScreen();
  });

  it("les ingrédients de base sont décochés d'office, et ajoutés si on les recoche", async () => {
    mockApi.me.mockResolvedValue(me({ pantryStaples: ["sel", "beurre"] }));
    await renderScreen(<RecipeScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Ajouter aux courses" }));
    const lines = recipeDetail().ingredients;
    await waitFor(() => expect(screen.getByRole("button", { name: `Ajouter ${lines.length - 2} ingrédients` })).toBeOnTheScreen());
    expect(screen.getByRole("checkbox", { name: "à volonté sel" })).not.toBeChecked();

    await fireEvent.press(screen.getByRole("checkbox", { name: "à volonté sel" }));
    await fireEvent.press(screen.getByRole("button", { name: `Ajouter ${lines.length - 1} ingrédients` }));
    expect(mockAddRecipe).toHaveBeenCalledWith(
      expect.objectContaining({ ingredientIds: lines.filter((i) => i.name !== "beurre").map((i) => i.id) }),
    );
  });

  it("sans réseau, l'ajout aux courses est gardé pour plus tard", async () => {
    mockAddRecipe.mockResolvedValue("queued");
    await renderScreen(<RecipeScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Ajouter aux courses" }));
    await fireEvent.press(screen.getByRole("button", { name: /^Ajouter \d+ ingrédients$/ }));
    expect(await screen.findByText("Ajouté hors ligne")).toBeOnTheScreen();
  });

  it("l'auteur peut modifier sa recette depuis le menu", async () => {
    mockApi.recipe.mockResolvedValue(recipeDetail({}, { isAuthor: true }));
    await renderScreen(<RecipeScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Plus d'options" }));
    await fireEvent.press(screen.getByRole("button", { name: "Modifier la recette" }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/recipe-editor/[id]", params: { id: RECIPE_ID } });
  });

  it("signale la recette avec un motif (le motif est obligatoire)", async () => {
    await renderScreen(<RecipeScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Plus d'options" }));
    await fireEvent.press(screen.getByRole("button", { name: "Signaler la recette" }));
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer le signalement" }));
    expect(await screen.findByText("Choisis un motif.")).toBeOnTheScreen();
    expect(mockApi.report).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("radio", { name: "Spam ou publicité" }));
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer le signalement" }));
    expect(mockApi.report).toHaveBeenCalledWith({ targetType: "recipe", targetId: RECIPE_ID, reason: "spam", details: null });
    expect(await screen.findByText("Merci, on regarde")).toBeOnTheScreen();
  });

  it("partage le lien de la recette", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    await renderScreen(<RecipeScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Partager" }));
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: `https://feuillete.app/r/${RECIPE_ID}` }));
  });

  it("brouillon : un bandeau, pas de tampon ni de commentaires", async () => {
    mockApi.recipe.mockResolvedValue(recipeDetail({ status: "draft" }, { isAuthor: true }));
    await renderScreen(<RecipeScreen />);
    expect(await screen.findByText(/Brouillon : toi seul le vois/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Commentaires/ })).toBeNull();
    expect(mockApi.recipeStamps).not.toHaveBeenCalled();
  });
});

describe("Fiche recette · états d'erreur", () => {
  it("introuvable ou privée (404) : on le dit sans en dire plus", async () => {
    mockApi.recipe.mockRejectedValue(new ApiError(404, "NOT_FOUND", "Recette introuvable."));
    await renderScreen(<RecipeScreen />);
    expect(await screen.findByText("Recette introuvable")).toBeOnTheScreen();
    expect(screen.getByText("elle a peut-être été supprimée, ou elle est privée")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Revenir" }));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("hors ligne : on propose de réessayer", async () => {
    mockApi.recipe.mockRejectedValueOnce(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await renderScreen(<RecipeScreen />);
    expect(await screen.findByText("Pas de réseau")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("header", { name: "Le gratin de poireaux de Mamie" })).toBeOnTheScreen();
  });

  it("erreur du serveur", async () => {
    mockApi.recipe.mockRejectedValue(new ApiError(500, "INTERNAL", "Oups"));
    await renderScreen(<RecipeScreen />);
    expect(await screen.findByText("Impossible d'ouvrir la recette")).toBeOnTheScreen();
  });
});
