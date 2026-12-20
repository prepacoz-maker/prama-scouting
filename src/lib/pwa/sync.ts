"use client";
// Invio delle schede in coda (modalità campo). Parte all'avvio, al ritorno della rete e su richiesta.
import { readQueue, writeQueue, type QueuedObservation } from "./local-data";

let running: Promise<FlushResult> | null = null;

export interface FlushResult {
  sent: number;
  failed: number;
  waiting: number;
  needsLogin: boolean;
}

function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError || (typeof navigator !== "undefined" && navigator.onLine === false);
}

function update(clientId: string, patch: Partial<QueuedObservation> | null) {
  const items = readQueue();
  const next = patch === null ? items.filter((i) => i.clientId !== clientId) : items.map((i) => (i.clientId === clientId ? { ...i, ...patch } : i));
  writeQueue(next);
}

async function sendOne(item: QueuedObservation): Promise<"sent" | "failed" | "waiting" | "login"> {
  update(item.clientId, { status: "INVIO", attempts: item.attempts + 1 });
  try {
    const response = await fetch("/api/campo/schede", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      body: JSON.stringify({ clientId: item.clientId, mode: item.mode, values: item.values }),
    });
    // Sessione scaduta: il server risponde 401 oppure rimanda alla pagina di accesso.
    const isJson = (response.headers.get("content-type") ?? "").includes("application/json");
    const data = (isJson ? await response.json().catch(() => ({})) : {}) as { ok?: boolean; error?: string };
    if (response.ok && data.ok) {
      update(item.clientId, null);
      return "sent";
    }
    if (response.status === 401 || response.redirected || (response.ok && !isJson)) {
      update(item.clientId, { status: "IN_ATTESA", error: "Accedi di nuovo per completare l'invio." });
      return "login";
    }
    if (response.status >= 500) {
      update(item.clientId, { status: "IN_ATTESA", error: "Server non raggiungibile: nuovo tentativo più tardi." });
      return "waiting";
    }
    update(item.clientId, { status: "ERRORE", error: data.error || "Scheda non accettata: aprila e correggi." });
    return "failed";
  } catch (error) {
    update(item.clientId, { status: "IN_ATTESA", error: isNetworkError(error) ? undefined : "Invio non riuscito: nuovo tentativo più tardi." });
    return "waiting";
  }
}

/** Invia tutte le schede in attesa, una alla volta. Le schede con errore di contenuto restano ferme finché non vengono corrette. */
export function flushQueue(): Promise<FlushResult> {
  if (running) return running;
  running = (async () => {
    const result: FlushResult = { sent: 0, failed: 0, waiting: 0, needsLogin: false };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      result.waiting = readQueue().filter((i) => i.status !== "ERRORE").length;
      return result;
    }
    for (const item of readQueue()) {
      if (item.status === "ERRORE") {
        result.failed++;
        continue;
      }
      const outcome = await sendOne(item);
      if (outcome === "sent") result.sent++;
      else if (outcome === "failed") result.failed++;
      else if (outcome === "login") {
        result.needsLogin = true;
        result.waiting = readQueue().filter((i) => i.status !== "ERRORE").length;
        break;
      } else result.waiting++;
    }
    return result;
  })().finally(() => {
    running = null;
  });
  return running;
}
