import { type Aisle, type ShoppingItem, type ShoppingList, shoppingListSchema, type Unit } from "@feuillete/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Network from "expo-network";
import { AppState } from "react-native";

import { isOfflineError } from "@/lib/api";

import { type AddRecipeInput, shoppingApi } from "./api";
import { applyOps, EMPTY_LIST, newId, type ShoppingOp, upsertItem, withoutItem } from "./list";
import { locale } from "@/lib/i18n";

type Pending = { opId: number; op: ShoppingOp; inFlight?: boolean };

export type ShoppingState = {
  /** Dernière liste confirmée par le serveur (ou relue sur le téléphone). */
  server: ShoppingList | null;
  /** Changements pas encore confirmés, dans l'ordre où ils ont été faits. */
  pending: Pending[];
  /** Ce que l'écran montre : la liste du serveur avec les changements en attente appliqués. Null tant qu'on ne sait rien. */
  view: ShoppingList | null;
  /** La copie gardée sur le téléphone a été relue. */
  hydrated: boolean;
  loading: boolean;
  /** Dernière erreur de chargement de la liste. */
  error: unknown;
  /** Le serveur n'a pas pu être joint à la dernière tentative. */
  offline: boolean;
};

/** « queued » : pas de réseau, la recette sera ajoutée dès son retour. */
export type AddRecipeOutcome = "added" | "queued";
export type NewItem = { label: string; quantity: number | null; unit: Unit | null; aisle?: Aisle };
type ErrorListener = (error: unknown, op: ShoppingOp) => void;

const RETRY_MIN_MS = 5_000;
const RETRY_MAX_MS = 60_000;
const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);

const storageKey = (userId: string) => `feuillete.shopping.${userId}`.replace(/[^\w.-]/g, "_");

/** Copie relue sur le téléphone : la liste n'est reprise que si elle a la bonne forme. */
function parseStored(raw: string | null): { server: ShoppingList | null; ops: ShoppingOp[] } {
  if (!raw) return { server: null, ops: [] };
  try {
    const value = JSON.parse(raw) as { server?: unknown; ops?: unknown };
    const server = shoppingListSchema.safeParse(value.server);
    const ops = Array.isArray(value.ops) ? value.ops.filter((o): o is ShoppingOp => typeof (o as ShoppingOp)?.kind === "string") : [];
    return { server: server.success ? server.data : null, ops };
  } catch {
    return { server: null, ops: [] };
  }
}

/**
 * Liste de courses d'un compte, utilisable sans réseau (docs/SPEC.md, parcours P5 et §10 « Hors ligne ») :
 * - chaque changement s'affiche tout de suite et entre dans une file, gardée sur le téléphone avec la dernière
 *   liste connue ;
 * - la file part au serveur dans l'ordre, un changement après l'autre ; sans réseau, elle attend et repart au
 *   retour du réseau, au retour dans l'app ou après un délai croissant (5 s → 1 min) ;
 * - un changement refusé par le serveur est retiré de la file : l'écran revient de lui-même à l'état confirmé
 *   (retour arrière de l'optimiste), un message prévient, et la liste est rechargée.
 */
export class ShoppingStore {
  private state: ShoppingState = {
    server: null,
    pending: [],
    view: null,
    hydrated: false,
    loading: false,
    error: null,
    offline: false,
  };
  private listeners = new Set<() => void>();
  private errorListeners = new Set<ErrorListener>();
  private waiters = new Map<number, { resolve: (o: AddRecipeOutcome) => void; reject: (e: unknown) => void }>();
  private nextOpId = 1;
  /** Change à chaque écriture : une liste chargée pendant une écriture est périmée et ignorée. */
  private version = 0;
  private hydration: Promise<void> | null = null;
  private flushing: Promise<void> | null = null;
  private fetching: Promise<void> | null = null;
  private writing: Promise<unknown> = Promise.resolve();
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryDelay = RETRY_MIN_MS;
  private subscriptions: { remove: () => void }[] = [];

  constructor(private readonly userId: string) {
    const back = () => {
      if (this.state.pending.length || this.state.offline) void this.refresh();
    };
    try {
      this.subscriptions.push(
        Network.addNetworkStateListener((e) => {
          if (e.isConnected && e.isInternetReachable !== false) back();
        }),
      );
    } catch {
      // Module réseau absent (web de dev) : le délai de nouvel essai et le retour dans l'app suffisent.
    }
    this.subscriptions.push(AppState.addEventListener("change", (s) => s === "active" && void this.refresh()));
  }

  /* ───── Lecture (useSyncExternalStore) ───── */

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getSnapshot = () => this.state;

  /** Prévenu quand un changement est refusé par le serveur (pour afficher un message). */
  onError(listener: ErrorListener) {
    this.errorListeners.add(listener);
    return () => void this.errorListeners.delete(listener);
  }

  /* ───── Actions ───── */

  toggle(id: string, checked: boolean) {
    this.enqueue({ kind: "check", id, checked });
  }

  /** Article ajouté à la main ; son rayon provisoire (« Divers » par défaut) est corrigé par le serveur. */
  addItem({ label, quantity, unit, aisle = "misc" }: NewItem): ShoppingItem {
    const item: ShoppingItem = {
      id: newId(),
      label: capitalize(label.trim()),
      quantity,
      unit,
      aisle,
      checked: false,
      sources: [],
      updatedAt: new Date().toISOString(),
    };
    this.enqueue({ kind: "add", item });
    return item;
  }

  removeItem(id: string) {
    this.enqueue({ kind: "remove", id });
  }

  /** « Annuler » après une suppression : la demande est retirée si elle n'est pas partie, sinon l'article est recréé. */
  restoreItem(item: ShoppingItem) {
    const queued = this.state.pending.find((p) => !p.inFlight && p.op.kind === "remove" && p.op.id === item.id);
    if (queued) {
      this.setPending(this.state.pending.filter((p) => p !== queued));
      return;
    }
    this.enqueue({ kind: "add", item: { ...item, checked: false, sources: [] } });
    if (item.checked) this.enqueue({ kind: "check", id: item.id, checked: true });
  }

  clear(scope: "checked" | "all") {
    this.enqueue({ kind: "clear", scope });
  }

  removeRecipe(recipeId: string) {
    this.enqueue({ kind: "removeRecipe", recipeId });
  }

  /** Ajoute les ingrédients d'une recette. Résout « added » une fois fusionnés par le serveur, « queued » sans réseau. */
  addRecipe(input: AddRecipeInput): Promise<AddRecipeOutcome> {
    const opId = this.enqueue({ kind: "addRecipe", input }, false);
    const done = new Promise<AddRecipeOutcome>((resolve, reject) => this.waiters.set(opId, { resolve, reject }));
    void this.flush();
    return done;
  }

  /** Envoie les changements en attente, puis recharge la liste s'il n'en reste aucun. */
  async refresh(): Promise<void> {
    await this.flush();
    if (!this.state.pending.length) await this.fetchList();
  }

  /** Arrête les écoutes et le délai de nouvel essai (changement de compte, tests). */
  dispose() {
    this.subscriptions.forEach((s) => s.remove());
    this.subscriptions = [];
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.listeners.clear();
    this.errorListeners.clear();
  }

  /* ───── File d'attente ───── */

  private enqueue(op: ShoppingOp, flush = true): number {
    const opId = this.nextOpId++;
    const queued = (p: Pending) => !p.inFlight;
    const touches = (p: Pending, id: string) =>
      (p.op.kind === "check" && p.op.id === id) ||
      (p.op.kind === "add" && p.op.item.id === id) ||
      (p.op.kind === "remove" && p.op.id === id);
    let pending = this.state.pending;
    let push = true;

    if (op.kind === "check") {
      // Cocher puis décocher hors ligne : seul le dernier état part.
      pending = pending.filter((p) => !(queued(p) && p.op.kind === "check" && p.op.id === op.id));
    } else if (op.kind === "remove") {
      // Un article ajouté puis supprimé avant d'être parti n'a jamais besoin d'aller au serveur.
      const unsentAdd = pending.some((p) => queued(p) && p.op.kind === "add" && p.op.item.id === op.id);
      pending = pending.filter((p) => !(queued(p) && touches(p, op.id) && (unsentAdd || p.op.kind === "check")));
      push = !unsentAdd;
    }
    if (push) pending = [...pending, { opId, op }];
    this.version++;
    this.setPending(pending);
    if (flush) void this.flush();
    return opId;
  }

  private flush(): Promise<void> {
    if (!this.flushing) {
      this.flushing = this.runQueue().finally(() => {
        this.flushing = null;
      });
    }
    return this.flushing;
  }

  private async runQueue() {
    await this.hydrate();
    let refused = false;
    for (;;) {
      const head = this.state.pending[0];
      if (!head) break;
      this.setPending(
        this.state.pending.map((p) => (p === head ? { ...p, inFlight: true } : p)),
        false,
      );
      try {
        await this.send(head.op);
        this.dropOp(head.opId);
        this.waiters.get(head.opId)?.resolve("added");
        this.waiters.delete(head.opId);
        this.retryDelay = RETRY_MIN_MS;
        if (this.state.offline) this.set({ offline: false });
      } catch (error) {
        if (isOfflineError(error)) {
          this.setPending(
            this.state.pending.map((p) => (p.opId === head.opId ? { opId: p.opId, op: p.op } : p)),
            false,
          );
          this.set({ offline: true });
          for (const p of this.state.pending) {
            this.waiters.get(p.opId)?.resolve("queued");
            this.waiters.delete(p.opId);
          }
          this.scheduleRetry();
          return;
        }
        // Refusé par le serveur : on l'abandonne, l'écran revient à l'état confirmé.
        refused = true;
        this.dropOp(head.opId);
        const waiter = this.waiters.get(head.opId);
        this.waiters.delete(head.opId);
        if (waiter) waiter.reject(error);
        else this.errorListeners.forEach((l) => l(error, head.op));
      }
    }
    if (refused) await this.fetchList();
  }

  private async send(op: ShoppingOp) {
    const server = () => this.state.server ?? EMPTY_LIST;
    let next: ShoppingList;
    switch (op.kind) {
      case "check":
        next = upsertItem(server(), await shoppingApi.setChecked(op.id, op.checked));
        break;
      case "add": {
        const { id, label, quantity, unit } = op.item;
        next = upsertItem(server(), await shoppingApi.addItem({ id, label, quantity, unit }));
        break;
      }
      case "remove":
        await shoppingApi.removeItem(op.id);
        next = withoutItem(server(), op.id);
        break;
      case "clear":
        next = await shoppingApi.clear(op.scope);
        break;
      case "removeRecipe":
        next = await shoppingApi.removeRecipe(op.recipeId);
        break;
      case "addRecipe":
        next = await shoppingApi.addRecipe(op.input);
        break;
    }
    this.version++;
    this.set({ server: next });
  }

  private dropOp(opId: number) {
    this.setPending(this.state.pending.filter((p) => p.opId !== opId));
  }

  private scheduleRetry() {
    if (this.retryTimer) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.refresh();
    }, this.retryDelay);
    this.retryDelay = Math.min(this.retryDelay * 2, RETRY_MAX_MS);
  }

  private fetchList(): Promise<void> {
    if (!this.fetching) {
      this.fetching = this.loadList().finally(() => {
        this.fetching = null;
      });
    }
    return this.fetching;
  }

  private async loadList() {
    await this.hydrate();
    const version = this.version;
    this.set({ loading: true });
    try {
      const list = await shoppingApi.list();
      // Une écriture est passée pendant le chargement : la liste reçue est peut-être d'avant, on garde la nôtre.
      if (version === this.version && !this.state.pending.length) this.set({ server: list });
      this.retryDelay = RETRY_MIN_MS;
      this.set({ loading: false, error: null, offline: false });
    } catch (error) {
      const offline = isOfflineError(error);
      this.set({ loading: false, error, offline });
      if (offline) this.scheduleRetry();
    }
  }

  /* ───── État et copie sur le téléphone ───── */

  private hydrate(): Promise<void> {
    if (!this.hydration) {
      this.hydration = AsyncStorage.getItem(storageKey(this.userId))
        .catch(() => null)
        .then((raw) => {
          const stored = parseStored(raw);
          const restored = stored.ops.map((op) => ({ opId: this.nextOpId++, op }));
          this.set({
            server: this.state.server ?? stored.server,
            pending: [...restored, ...this.state.pending],
            hydrated: true,
          });
        });
    }
    return this.hydration;
  }

  private setPending(pending: Pending[], persist = true) {
    this.set({ pending }, persist);
  }

  private set(patch: Partial<ShoppingState>, persist = true) {
    const next = { ...this.state, ...patch };
    if ("server" in patch || "pending" in patch) {
      next.view =
        next.server || next.pending.length
          ? applyOps(
              next.server ?? EMPTY_LIST,
              next.pending.map((p) => p.op),
            )
          : null;
      // Rien n'est écrit avant d'avoir relu la copie : on écraserait les changements gardés hors ligne.
      if (persist && next.hydrated) this.persist(next);
    }
    this.state = next;
    this.listeners.forEach((l) => l());
  }

  private persist(state: ShoppingState) {
    const data = JSON.stringify({ server: state.server, ops: state.pending.map((p) => p.op) });
    this.writing = this.writing.then(() => AsyncStorage.setItem(storageKey(this.userId), data)).catch(() => undefined);
  }
}

/* ───── Un magasin par compte ───── */

const stores = new Map<string, ShoppingStore>();

export function getShoppingStore(userId: string): ShoppingStore {
  let store = stores.get(userId);
  if (!store) {
    store = new ShoppingStore(userId);
    stores.set(userId, store);
  }
  return store;
}

/** Oublie les magasins en mémoire (tests ; la copie sur le téléphone reste). */
export function resetShoppingStores() {
  stores.forEach((s) => s.dispose());
  stores.clear();
}
