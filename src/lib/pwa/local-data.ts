// Dati salvati sul dispositivo (bozze, coda di invio, elenco atleti della modalità campo).
// Regole: dati minimi, cancellati dopo l'invio, al logout e comunque dopo 7 giorni.
// Nessuna funzione qui contatta il server: sono solo letture e scritture locali.

export const LOCAL_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const DRAFT_PREFIX = "prama-bozza-";
export const QUEUE_KEY = "prama-coda-invio";
export const FIELD_ATHLETES_KEY = "prama-campo-atleti";
export const QUEUE_EVENT = "prama-coda-aggiornata";

export interface Stamped<T> {
  savedAt: number;
  value: T;
}

export interface FieldAthlete {
  id: string;
  code: string;
  team: string;
  category: string;
  roleGroup: string;
}

export type QueueStatus = "IN_ATTESA" | "INVIO" | "ERRORE";

export interface QueuedObservation {
  clientId: string;
  mode: "draft" | "submit";
  athleteLabel: string;
  values: Record<string, unknown>;
  createdAt: number;
  status: QueueStatus;
  error?: string;
  attempts: number;
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

function storage(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function isExpired(savedAt: number | undefined, now = Date.now()): boolean {
  return typeof savedAt !== "number" || now - savedAt > LOCAL_TTL_MS;
}

export function readStamped<T>(key: string, store: StorageLike | null = storage(), now = Date.now()): T | null {
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Stamped<T>>;
    // Bozze salvate prima di questa versione (senza data): trattate come scadute.
    if (!parsed || typeof parsed !== "object" || !("value" in parsed) || isExpired(parsed.savedAt, now)) {
      store.removeItem(key);
      return null;
    }
    return parsed.value as T;
  } catch {
    return null;
  }
}

export function writeStamped<T>(key: string, value: T, store: StorageLike | null = storage(), now = Date.now()): void {
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify({ savedAt: now, value } satisfies Stamped<T>));
  } catch {}
}

export function removeLocal(key: string, store: StorageLike | null = storage()): void {
  try {
    store?.removeItem(key);
  } catch {}
}

/** Coda di invio: le schede scadute (oltre 7 giorni) vengono eliminate alla lettura. */
export function readQueue(store: StorageLike | null = storage(), now = Date.now()): QueuedObservation[] {
  const items = readStamped<QueuedObservation[]>(QUEUE_KEY, store, now) ?? [];
  const fresh = items.filter((i) => !isExpired(i.createdAt, now));
  if (fresh.length !== items.length) writeQueue(fresh, store, now);
  return fresh;
}

export function writeQueue(items: QueuedObservation[], store: StorageLike | null = storage(), now = Date.now()): void {
  if (items.length === 0) removeLocal(QUEUE_KEY, store);
  else writeStamped(QUEUE_KEY, items, store, now);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(QUEUE_EVENT));
}

export function enqueue(item: Omit<QueuedObservation, "createdAt" | "status" | "attempts">, store: StorageLike | null = storage()): void {
  const items = readQueue(store).filter((i) => i.clientId !== item.clientId);
  items.push({ ...item, createdAt: Date.now(), status: "IN_ATTESA", attempts: 0 });
  writeQueue(items, store);
}

export function newClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Elimina bozze e dati scaduti. Da chiamare all'avvio dell'app. */
export function purgeExpired(store: StorageLike | null = storage(), now = Date.now()): void {
  if (!store) return;
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k && (k.startsWith(DRAFT_PREFIX) || k === FIELD_ATHLETES_KEY)) keys.push(k);
  }
  keys.forEach((k) => readStamped(k, store, now));
  readQueue(store, now);
}

/** Cancella tutti i dati locali dell'app (logout). */
export function clearAllLocal(store: StorageLike | null = storage()): void {
  if (!store) return;
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k && (k.startsWith(DRAFT_PREFIX) || k === QUEUE_KEY || k === FIELD_ATHLETES_KEY)) keys.push(k);
  }
  keys.forEach((k) => removeLocal(k, store));
}
