"use client";

import { useCallback, useEffect, useState } from "react";
import { QUEUE_EVENT, readQueue, type QueuedObservation } from "@/lib/pwa/local-data";
import { flushQueue } from "@/lib/pwa/sync";

/** Stato della coda di invio, aggiornato in tempo reale; prova a inviare all'avvio e al ritorno della rete. */
export function useQueue({ autoFlush = true }: { autoFlush?: boolean } = {}) {
  const [items, setItems] = useState<QueuedObservation[]>([]);
  const [needsLogin, setNeedsLogin] = useState(false);
  const refresh = useCallback(() => setItems(readQueue()), []);
  const flush = useCallback(async () => {
    const result = await flushQueue();
    setNeedsLogin(result.needsLogin);
    refresh();
    return result;
  }, [refresh]);

  useEffect(() => {
    refresh();
    const onOnline = () => void flush();
    window.addEventListener(QUEUE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("online", onOnline);
    if (autoFlush && readQueue().length > 0) void flush();
    return () => {
      window.removeEventListener(QUEUE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("online", onOnline);
    };
  }, [refresh, flush, autoFlush]);

  return { items, flush, refresh, needsLogin };
}
