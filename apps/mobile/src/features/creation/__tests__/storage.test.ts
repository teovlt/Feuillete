import { deleteDraft, listDrafts, loadDraft, saveDraft } from "@/features/creation/draft-store";
import { UploadError, uploadErrorFor, uploadPhoto } from "@/features/creation/upload";
import { completeForm, memoryFiles, RECIPE_ID } from "@/test/creation";

jest.mock("expo-file-system", () => jest.requireActual("@/test/creation").fileSystemMock());
jest.mock("@/lib/auth-client", () => ({ authClient: { getCookie: () => "session=abc" } }));

beforeEach(() => memoryFiles.clear());

describe("brouillons gardés sur le téléphone", () => {
  it("enregistre, relit, liste du plus récent au plus ancien et supprime", async () => {
    const other = completeForm({ id: "00000000-0000-4000-8000-000000000002", title: "Quiche" });
    await saveDraft("u1", { form: completeForm(), syncedPayload: null, savedAt: 1000 });
    await saveDraft("u1", { form: other, syncedPayload: "{}", savedAt: 2000 });

    expect((await loadDraft("u1", RECIPE_ID))?.form.title).toBe("Tarte aux pommes");
    expect((await listDrafts("u1")).map((d) => d.form.title)).toEqual(["Quiche", "Tarte aux pommes"]);

    await deleteDraft("u1", RECIPE_ID);
    expect(await loadDraft("u1", RECIPE_ID)).toBeNull();
    expect(await listDrafts("u1")).toHaveLength(1);
  });

  it("un compte ne voit pas les brouillons d'un autre compte du même téléphone", async () => {
    await saveDraft("u1", { form: completeForm(), syncedPayload: null });
    expect(await listDrafts("u2")).toEqual([]);
  });

  it("des enregistrements rapprochés ne s'écrasent pas", async () => {
    await Promise.all(
      [1, 2, 3].map((n) => saveDraft("u1", { form: completeForm({ id: `00000000-0000-4000-8000-00000000000${n}` }), syncedPayload: null })),
    );
    expect(await listDrafts("u1")).toHaveLength(3);
  });

  it("un fichier abîmé ne fait pas planter l'app", async () => {
    memoryFiles.set("feuillete-drafts-u1.json", "{pas du json");
    expect(await listDrafts("u1")).toEqual([]);
  });
});

/** XMLHttpRequest de test : on pilote l'avancement et la réponse. */
class FakeXhr {
  static last: FakeXhr;
  static UNSENT = 0;
  static DONE = 4;
  readyState = 0;
  status = 0;
  responseText = "";
  headers: Record<string, string> = {};
  withCredentials = false;
  upload: { onprogress?: (e: { lengthComputable: boolean; loaded: number; total: number }) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  ontimeout?: () => void;
  onabort?: () => void;
  body: unknown;
  url = "";
  constructor() {
    FakeXhr.last = this;
  }
  open(_method: string, url: string) {
    this.url = url;
    this.readyState = 1;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: unknown) {
    this.body = body;
  }
  abort() {
    this.onabort?.();
  }
  respond(status: number, body: unknown) {
    this.status = status;
    this.responseText = JSON.stringify(body);
    this.readyState = 4;
    this.onload?.();
  }
}

describe("envoi des photos", () => {
  const file = { uri: "file:///photo.webp", type: "image/webp", name: "photo.webp" };
  beforeEach(() => {
    (globalThis as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = FakeXhr;
  });
  const sent = async () => {
    await new Promise((r) => setTimeout(r, 0));
    return FakeXhr.last;
  };

  it("envoie en multipart avec la session, suit l'avancement et renvoie la clé", async () => {
    const progress: number[] = [];
    const task = uploadPhoto(file, (p) => progress.push(p));
    const xhr = await sent();
    expect(xhr.url).toMatch(/\/v1\/uploads$/);
    expect(xhr.headers.cookie).toBe("session=abc");
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
    const key = "u/u1/00000000-0000-4000-8000-000000000001.webp";
    xhr.respond(201, { key, url: "http://x/media/p.webp", width: 1600, height: 1200 });
    await expect(task.promise).resolves.toMatchObject({ key });
    expect(progress).toEqual([0.5, 1]);
  });

  it("photo trop lourde : le message du serveur", async () => {
    const task = uploadPhoto(file);
    (await sent()).respond(413, { error: { code: "FILE_TOO_LARGE", message: "Photo trop lourde (10 Mo maximum)." } });
    await expect(task.promise).rejects.toMatchObject({ code: "TOO_LARGE", message: "Photo trop lourde (10 Mo maximum)." });
  });

  it("format refusé, coupure réseau, panne du serveur", async () => {
    expect(uploadErrorFor(400, JSON.stringify({ error: { message: "Format non pris en charge." } }))).toMatchObject({
      code: "REJECTED",
      message: "Format non pris en charge.",
    });
    expect(uploadErrorFor(500, "")).toMatchObject({ code: "SERVER" });
    const task = uploadPhoto(file);
    (await sent()).onerror?.();
    await expect(task.promise).rejects.toEqual(new UploadError("NETWORK", "Envoi impossible : vérifie ta connexion."));
  });

  it("une photo retirée pendant l'envoi est annulée", async () => {
    const task = uploadPhoto(file);
    await sent();
    task.abort();
    await expect(task.promise).rejects.toMatchObject({ code: "ABORTED" });
  });
});
