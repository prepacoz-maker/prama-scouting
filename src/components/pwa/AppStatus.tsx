"use client";

import Link from "next/link";
import { useEffect } from "react";
import { clearAllLocal, readQueue } from "@/lib/pwa/local-data";
import { unsubscribePush } from "./PushToggle";
import { useQueue } from "./useQueue";

/**
 * Logout: avvisa se ci sono schede non inviate, poi cancella dal telefono bozze, coda ed elenco
 * atleti e disattiva le notifiche del dispositivo.
 */
export async function signOutAndClear(signOut: () => unknown) {
  const pending = readQueue().length;
  if (pending > 0) {
    const ok = window.confirm(
      `Hai ${pending} ${pending === 1 ? "scheda non ancora inviata" : "schede non ancora inviate"} su questo telefono. Uscendo verranno cancellate. Vuoi uscire comunque?`,
    );
    if (!ok) return;
  }
  await unsubscribePush();
  clearAllLocal();
  await signOut();
}

/** Avviso delle schede in coda, preparazione della modalità campo e contatore sull'icona dell'app. */
export function AppStatus({ toReview }: { toReview: number | null }) {
  const { items } = useQueue();

  useEffect(() => {
    navigator.serviceWorker?.ready.then((reg) => reg.active?.postMessage({ type: "WARM_FIELD_MODE" })).catch(() => undefined);
  }, []);

  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (toReview === null || !nav.setAppBadge) return;
    (toReview > 0 ? nav.setAppBadge(toReview) : nav.clearAppBadge?.())?.catch(() => undefined);
  }, [toReview]);

  if (items.length === 0) return null;
  const errors = items.filter((i) => i.status === "ERRORE").length;
  return (
    <div className={`mb-4 rounded-lg border px-3 py-2 text-sm ${errors ? "border-amber-300 bg-amber-50 text-amber-950" : "border-prama-200 bg-prama-50 text-prama-900 dark:border-prama-700 dark:bg-prama-800 dark:text-prama-50"}`} role="status">
      {items.length === 1 ? "1 scheda sul telefono" : `${items.length} schede sul telefono`} {errors ? `(${errors} da correggere)` : "in attesa di invio"}.{" "}
      <Link href="/campo" className="font-semibold underline">
        Apri la modalità campo
      </Link>
    </div>
  );
}
