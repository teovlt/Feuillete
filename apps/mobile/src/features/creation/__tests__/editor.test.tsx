import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import { creationApi } from "@/features/creation/api";
import { loadDraft, saveDraft } from "@/features/creation/draft-store";
import { emptyLine, emptyStep, type RecipeForm } from "@/features/creation/form";
import { pickPhoto, preparePhoto } from "@/features/creation/media";
import { RecipeEditorScreen } from "@/features/creation/RecipeEditorScreen";
import { UploadError, uploadPhoto } from "@/features/creation/upload";
import { ApiError, api } from "@/lib/api";
import { completeForm, detail, FLOUR_ID, memoryFiles, RECIPE_ID } from "@/test/creation";
import { renderScreen } from "@/test/render";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({}),
}));
jest.mock("expo-file-system", () => jest.requireActual("@/test/creation").fileSystemMock());
jest.mock("@/lib/auth-client", () => ({ useSession: () => ({ data: { user: { id: "u1" } } }), authClient: {} }));
jest.mock("@/lib/api", () => {
  const actual = jest.requireActual("@/lib/api");
  return { ...actual, api: { ingredients: jest.fn() } };
});
jest.mock("@/features/creation/api", () => ({
  creationApi: {
    create: jest.fn(),
    update: jest.fn(),
    publish: jest.fn(),
    remove: jest.fn(),
    recipe: jest.fn(),
    myRecipes: jest.fn(),
    parseLines: jest.fn(),
  },
}));
jest.mock("@/features/creation/media", () => ({ pickPhoto: jest.fn(), preparePhoto: jest.fn(), MAX_PHOTO_SIDE: 1600 }));
jest.mock("@/features/creation/upload", () => ({ ...jest.requireActual("@/features/creation/upload"), uploadPhoto: jest.fn() }));

type Mocked = Record<string, jest.Mock>;
const mockCreation = creationApi as unknown as Mocked;
const mockApi = api as unknown as Mocked;
const mockRouter = router as unknown as Mocked;
const mockUpload = uploadPhoto as jest.Mock;
const slow = { timeout: 4000 };
jest.setTimeout(20000);

beforeEach(() => {
  jest.clearAllMocks();
  memoryFiles.clear();
  mockApi.ingredients!.mockResolvedValue({ items: [] });
  mockCreation.parseLines!.mockResolvedValue({ items: [] });
  mockCreation.create!.mockImplementation(async (body: { id: string; title: string }) =>
    detail({ id: body.id, title: body.title, status: "draft" }),
  );
  mockCreation.update!.mockImplementation(async (id: string, body: { title: string }) => detail({ id, title: body.title }));
  mockCreation.publish!.mockImplementation(async (id: string) => detail({ id, status: "published" }));
  mockCreation.remove!.mockResolvedValue({ ok: true });
  (preparePhoto as jest.Mock).mockResolvedValue({ uri: "file:///small.webp", type: "image/webp", name: "photo.webp" });
});

/** Un brouillon déjà gardé sur le téléphone, puis l'écran qui le reprend. */
async function openStored(form: RecipeForm, syncedPayload: string | null = null) {
  await saveDraft("u1", { form, syncedPayload });
  const view = await renderScreen(<RecipeEditorScreen id={form.id} mode="existing" />);
  await screen.findByText(/Brouillon repris|modifications gardées/);
  return view;
}

/** Une nouvelle recette, une fois le brouillon local cherché. */
async function openNew() {
  const view = await renderScreen(<RecipeEditorScreen id={RECIPE_ID} mode="new" />);
  await screen.findByLabelText("Titre");
  return view;
}

const goTo = (label: "Infos" | "Ingrédients" | "Étapes") => fireEvent.press(screen.getByRole("tab", { name: new RegExp(`: ${label}`) }));
async function goToPreview() {
  await goTo("Étapes");
  await fireEvent.press(screen.getByRole("button", { name: "Aperçu" }));
}

describe("Créer : ingrédients", () => {
  it("analyse chaque ligne en direct, dit si l'ingrédient est reconnu et propose le référentiel", async () => {
    mockCreation.parseLines!.mockImplementation(async (lines: string[]) => ({
      items: lines.map((input) => ({
        input,
        ingredientId: input.includes("farine") ? FLOUR_ID : null,
        name: input.includes("farine") ? "farine" : "sumac",
        quantity: null,
        unit: null,
        note: null,
        aisle: input.includes("farine") ? "sweet_grocery" : "misc",
      })),
    }));
    mockApi.ingredients!.mockResolvedValue({
      items: [{ id: "00000000-0000-4000-8000-0000000000f2", name: "Sumac moulu", plural: null, aisle: "savory_grocery" }],
    });
    await openNew();
    await goTo("Ingrédients");

    await fireEvent.changeText(screen.getByLabelText("Ingrédient 1"), "200 g de farine");
    expect(screen.getByLabelText(/^Compris : 200 g · farine\./)).toBeOnTheScreen();
    expect(await screen.findByLabelText(/Reconnu · Épicerie sucrée/, {}, slow)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Ajouter un ingrédient" }));
    await fireEvent.changeText(screen.getByLabelText("Ingrédient 2"), "1 pincée de sumac");
    await fireEvent(screen.getByLabelText("Ingrédient 2"), "focus");
    expect(await screen.findByLabelText(/Pas dans le référentiel : rangé en Divers/, {}, slow)).toBeOnTheScreen();

    // Une suggestion remplace le nom et garde quantité et unité.
    await fireEvent.press(await screen.findByRole("button", { name: "Sumac moulu" }, slow));
    expect(screen.getByLabelText("Ingrédient 2").props.value).toBe("1 pincée sumac moulu");
  });

  it("une ligne sans ingrédient est signalée sous la ligne quand on publie", async () => {
    await openStored(completeForm({ ingredients: [emptyLine("200 g de farine"), emptyLine("200 g")] }));
    await goToPreview();
    await fireEvent.press(screen.getByRole("button", { name: "Publier" }));
    expect(await screen.findByText("Il manque l'ingrédient : « 200 g de farine ».")).toBeOnTheScreen();
    expect(screen.getByLabelText("Ingrédient 2")).toBeOnTheScreen();
    expect(mockCreation.publish).not.toHaveBeenCalled();
  });
});

describe("Créer : validation", () => {
  it("publier un formulaire vide ramène aux infos avec l'erreur sous chaque champ", async () => {
    await openNew();
    await goToPreview();
    await fireEvent.press(screen.getByRole("button", { name: "Publier" }));

    expect(await screen.findByText("3 caractères minimum.")).toBeOnTheScreen();
    expect(screen.getByText("Indique le temps de préparation ou de cuisson.")).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: /Ingrédients, à corriger/ })).toBeOnTheScreen();
    await goTo("Ingrédients");
    expect(screen.getByText("Au moins un ingrédient.")).toBeOnTheScreen();
    await goTo("Étapes");
    expect(screen.getByText("Au moins une étape.")).toBeOnTheScreen();
    expect(mockCreation.create).not.toHaveBeenCalled();

    // Les erreurs suivent la saisie : le titre corrigé efface son message.
    await goTo("Infos");
    await fireEvent.changeText(screen.getByLabelText("Titre"), "Tarte fine");
    expect(screen.queryByText("3 caractères minimum.")).toBeNull();
  });
});

describe("Créer : brouillon", () => {
  it("garde le brouillon sur le téléphone et le reprend après la fermeture de l'écran", async () => {
    mockCreation.create!.mockRejectedValue(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    const first = await openNew();
    await fireEvent.changeText(screen.getByLabelText("Titre"), "Soupe de potiron");
    await waitFor(() => expect(memoryFiles.get("feuillete-drafts-u1.json")).toContain("Soupe de potiron"));
    // Hors ligne : le brouillon reste sur le téléphone, et on le dit.
    expect(await screen.findByText(/Hors ligne : brouillon gardé sur ton téléphone/, {}, slow)).toBeOnTheScreen();
    await first.unmount();

    await renderScreen(<RecipeEditorScreen id={RECIPE_ID} mode="existing" />);
    expect(await screen.findByText("Brouillon repris là où tu l'avais laissé.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Titre").props.value).toBe("Soupe de potiron");
    expect(mockCreation.recipe).not.toHaveBeenCalled();
  });

  it("synchronise le brouillon avec l'identifiant choisi par l'app, puis le met à jour", async () => {
    await openNew();
    await fireEvent.changeText(screen.getByLabelText("Titre"), "Soupe");
    await waitFor(() => expect(mockCreation.create).toHaveBeenCalledWith(expect.objectContaining({ id: RECIPE_ID, title: "Soupe" })), slow);
    expect(await screen.findByText("Brouillon enregistré dans ton carnet.")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Titre"), "Soupe de potiron");
    await waitFor(
      () => expect(mockCreation.update).toHaveBeenCalledWith(RECIPE_ID, expect.objectContaining({ title: "Soupe de potiron" })),
      slow,
    );
    expect(mockCreation.create).toHaveBeenCalledTimes(1);
    expect((await loadDraft("u1", RECIPE_ID))?.form.status).toBe("draft");
  });
});

describe("Créer : publier, modifier, supprimer", () => {
  it("publie : crée le brouillon avec son identifiant, le publie, joue le tampon et ouvre la fiche", async () => {
    await openStored(completeForm());
    await goToPreview();
    expect(screen.getByText("Tarte aux pommes")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Publier" }));

    await waitFor(() => expect(mockCreation.publish).toHaveBeenCalledWith(RECIPE_ID));
    expect(mockCreation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        id: RECIPE_ID,
        title: "Tarte aux pommes",
        ingredients: [expect.objectContaining({ name: "farine", quantity: 200, unit: "g" }), expect.objectContaining({ name: "pommes" })],
        steps: [{ text: "Enfourner 35 min.", timerSeconds: 2100, photoKey: null }],
      }),
    );
    expect(await screen.findByLabelText("Recette publiée")).toBeOnTheScreen();
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: "/recipe/[id]", params: { id: RECIPE_ID } }), slow);
    expect(await screen.findByText("Recette publiée")).toBeOnTheScreen();
    expect(await loadDraft("u1", RECIPE_ID)).toBeNull();
  });

  it("hors ligne, la publication échoue sans rien perdre", async () => {
    mockCreation.create!.mockRejectedValue(new ApiError(0, "NETWORK", "Impossible de joindre le serveur."));
    await openStored(completeForm());
    await goToPreview();
    await fireEvent.press(screen.getByRole("button", { name: "Publier" }));
    expect(await screen.findByText("Ta recette reste en brouillon sur ton téléphone : réessaie plus tard.")).toBeOnTheScreen();
    expect(await loadDraft("u1", RECIPE_ID)).not.toBeNull();
  });

  it("modifie une recette publiée : rien ne part avant « Enregistrer », puis un seul envoi", async () => {
    mockCreation.recipe!.mockResolvedValue(detail());
    await renderScreen(<RecipeEditorScreen id={RECIPE_ID} mode="existing" />);
    expect(await screen.findByDisplayValue("Gratin de poireaux")).toBeOnTheScreen();
    expect(screen.getByText("Modifier la recette")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Titre"), "Gratin de mamie");
    expect(await screen.findByText("Modifications gardées sur ton téléphone, pas encore en ligne.", {}, slow)).toBeOnTheScreen();
    expect(mockCreation.update).not.toHaveBeenCalled();

    await goToPreview();
    await fireEvent.press(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() =>
      expect(mockCreation.update).toHaveBeenCalledWith(
        RECIPE_ID,
        expect.objectContaining({
          title: "Gratin de mamie",
          ingredients: [expect.objectContaining({ name: "poireaux", quantity: 6, isMain: true })],
        }),
      ),
    );
    expect(mockCreation.update).toHaveBeenCalledTimes(1);
    expect(mockCreation.publish).not.toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: "/recipe/[id]", params: { id: RECIPE_ID } });
    expect(await screen.findByText("Modifications enregistrées")).toBeOnTheScreen();
  });

  it("une erreur du serveur s'affiche sous le champ concerné", async () => {
    const form = completeForm({ status: "draft" });
    mockCreation.publish!.mockRejectedValue(
      new ApiError(400, "RECIPE_INCOMPLETE", "Au moins une étape.", [{ path: ["steps"], message: "Au moins une étape." }]),
    );
    await openStored(form, "{}");
    await goToPreview();
    await fireEvent.press(screen.getByRole("button", { name: "Publier" }));
    expect(await screen.findByText("Au moins une étape.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Texte de l'étape 1")).toBeOnTheScreen();
    expect(mockCreation.update).toHaveBeenCalledWith(RECIPE_ID, expect.objectContaining({ title: "Tarte aux pommes" }));
  });

  it("supprime après confirmation", async () => {
    await openStored(completeForm({ status: "draft" }), "{}");
    await goToPreview();
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer le brouillon" }));
    expect(screen.getByText("Supprimer ce brouillon ?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer" }));

    await waitFor(() => expect(mockCreation.remove).toHaveBeenCalledWith(RECIPE_ID));
    expect(mockRouter.replace).toHaveBeenCalledWith("/create");
    expect(await screen.findByText("Brouillon supprimé")).toBeOnTheScreen();
    expect(await loadDraft("u1", RECIPE_ID)).toBeNull();
  });

  it("une recette supprimée quitte le cache pour ne pas être relue (404)", async () => {
    const { queryClient } = await openStored(completeForm({ status: "published" }), "{}");
    queryClient.setQueryData(["recipes", "u1", "detail", RECIPE_ID], detail());
    queryClient.setQueryData(["recipes", "u1", "stamps", RECIPE_ID], []);
    await goToPreview();
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer la recette" }));
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer" }));

    expect(await screen.findByText("Recette supprimée")).toBeOnTheScreen();
    expect(queryClient.getQueryData(["recipes", "u1", "detail", RECIPE_ID])).toBeUndefined();
    expect(queryClient.getQueryData(["recipes", "u1", "stamps", RECIPE_ID])).toBeUndefined();
  });

  it("un brouillon jamais envoyé se jette sans appeler le serveur", async () => {
    await openStored(completeForm());
    await goToPreview();
    await fireEvent.press(screen.getByRole("button", { name: "Jeter ce brouillon" }));
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/create"));
    expect(mockCreation.remove).not.toHaveBeenCalled();
  });

  it("refuse de modifier la recette de quelqu'un d'autre", async () => {
    mockCreation.recipe!.mockResolvedValue(detail({ viewer: { ...detail().viewer, isAuthor: false } }));
    await renderScreen(<RecipeEditorScreen id={RECIPE_ID} mode="existing" />);
    expect(await screen.findByText("Seul l'auteur peut modifier cette recette.")).toBeOnTheScreen();
  });
});

describe("Créer : photos", () => {
  it("affiche l'erreur d'envoi sur la photo, permet de réessayer, et attend la fin de l'envoi pour publier", async () => {
    (pickPhoto as jest.Mock).mockResolvedValue({ photo: { uri: "file:///big.jpg", width: 4000, height: 3000 } });
    const key = "u/u1/00000000-0000-4000-8000-000000000001.webp";
    mockUpload
      .mockReturnValueOnce({
        promise: Promise.reject(new UploadError("TOO_LARGE", "Photo trop lourde (10 Mo maximum).")),
        abort: jest.fn(),
      })
      .mockReturnValueOnce({ promise: Promise.resolve({ key, url: "http://x/p.webp", width: 1600, height: 1200 }), abort: jest.fn() });

    await openNew();
    await fireEvent.press(screen.getByRole("button", { name: "Ajouter une photo de la recette" }));
    await fireEvent.press(screen.getByRole("button", { name: "Choisir dans ma galerie" }));

    expect(await screen.findByText("Photo trop lourde (10 Mo maximum).")).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Photo de couverture, échec de l'envoi/)).toBeOnTheScreen();
    expect(preparePhoto).toHaveBeenCalledWith({ uri: "file:///big.jpg", width: 4000, height: 3000 });

    await fireEvent.press(screen.getByRole("button", { name: "Réessayer l'envoi, Photo de couverture" }));
    expect(await screen.findByLabelText("Photo de couverture, envoyée")).toBeOnTheScreen();
    // La photo préparée n'est pas recompressée au nouvel essai.
    expect(preparePhoto).toHaveBeenCalledTimes(1);
    expect(mockUpload).toHaveBeenLastCalledWith(
      { uri: "file:///small.webp", type: "image/webp", name: "photo.webp" },
      expect.any(Function),
    );
  });

  it("une photo en cours d'envoi bloque la publication avec un message", async () => {
    await openStored(
      completeForm({
        steps: [
          {
            ...emptyStep("Enfourner 35 min."),
            photo: { id: "p", uri: "f", key: null, url: null, status: "uploading", progress: 0.2, error: null },
          },
        ],
      }),
    );
    // À la reprise, l'envoi interrompu est signalé.
    await goTo("Étapes");
    expect(screen.getByText("Envoi interrompu : réessaie.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Aperçu" }));
    await fireEvent.press(screen.getByRole("button", { name: "Publier" }));
    expect(await screen.findByText("Une photo n'a pas pu être envoyée : réessaie ou retire-la.")).toBeOnTheScreen();
  });
});
