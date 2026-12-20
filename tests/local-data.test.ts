import { describe, expect, it } from "vitest";
import {
  DRAFT_PREFIX,
  FIELD_ATHLETES_KEY,
  LOCAL_TTL_MS,
  QUEUE_KEY,
  clearAllLocal,
  purgeExpired,
  readQueue,
  readStamped,
  writeQueue,
  writeStamped,
  type QueuedObservation,
} from "../src/lib/pwa/local-data";

class MemoryStorage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  key(i: number) {
    return Array.from(this.data.keys())[i] ?? null;
  }
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

const item = (clientId: string, createdAt: number): QueuedObservation => ({
  clientId,
  mode: "submit",
  athleteLabel: "DEMO-01 · Squadra · U17",
  values: {},
  createdAt,
  status: "IN_ATTESA",
  attempts: 0,
});

describe("dati locali del telefono", () => {
  it("legge un valore entro 7 giorni e lo cancella dopo", () => {
    const s = new MemoryStorage();
    const t0 = 1_000_000;
    writeStamped("prama-bozza-nuova", { a: 1 }, s, t0);
    expect(readStamped("prama-bozza-nuova", s, t0 + LOCAL_TTL_MS - 1)).toEqual({ a: 1 });
    expect(readStamped("prama-bozza-nuova", s, t0 + LOCAL_TTL_MS + 1)).toBeNull();
    expect(s.getItem("prama-bozza-nuova")).toBeNull();
  });

  it("scarta le bozze nel vecchio formato senza data", () => {
    const s = new MemoryStorage();
    s.setItem(`${DRAFT_PREFIX}nuova`, JSON.stringify({ athleteId: "x" }));
    expect(readStamped(`${DRAFT_PREFIX}nuova`, s)).toBeNull();
    expect(s.length).toBe(0);
  });

  it("elimina dalla coda solo le schede più vecchie di 7 giorni", () => {
    const s = new MemoryStorage();
    const now = 10 * LOCAL_TTL_MS;
    writeQueue([item("vecchia-0001", now - LOCAL_TTL_MS - 10), item("recente-0001", now - 1000)], s, now);
    expect(readQueue(s, now).map((i) => i.clientId)).toEqual(["recente-0001"]);
  });

  it("purgeExpired pulisce bozze, elenco atleti e coda scaduti", () => {
    const s = new MemoryStorage();
    const t0 = 5_000_000;
    writeStamped(`${DRAFT_PREFIX}campo`, {}, s, t0);
    writeStamped(FIELD_ATHLETES_KEY, [], s, t0);
    writeStamped("prama-theme-non-toccare", "x", s, t0);
    purgeExpired(s, t0 + LOCAL_TTL_MS + 1);
    expect(s.getItem(`${DRAFT_PREFIX}campo`)).toBeNull();
    expect(s.getItem(FIELD_ATHLETES_KEY)).toBeNull();
    expect(s.getItem("prama-theme-non-toccare")).not.toBeNull();
  });

  it("al logout cancella tutti i dati dell'app ma non le preferenze", () => {
    const s = new MemoryStorage();
    writeStamped(`${DRAFT_PREFIX}abc`, {}, s);
    writeStamped(QUEUE_KEY, [item("coda-00001", Date.now())], s);
    writeStamped(FIELD_ATHLETES_KEY, [], s);
    s.setItem("prama-theme", "dark");
    clearAllLocal(s);
    expect(s.length).toBe(1);
    expect(s.getItem("prama-theme")).toBe("dark");
  });
});
