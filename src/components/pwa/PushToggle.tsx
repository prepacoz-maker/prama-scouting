"use client";

import { useEffect, useState } from "react";

type State = "loading" | "unsupported" | "install-first" | "denied" | "off" | "on" | "not-configured";

function keyToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export async function unsubscribePush(): Promise<void> {
  try {
    if (!("serviceWorker" in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    await fetch(`/api/push/subscription?endpoint=${encodeURIComponent(sub.endpoint)}`, { method: "DELETE", credentials: "same-origin" }).catch(() => undefined);
    await sub.unsubscribe();
  } catch {}
}

/** Notifiche di nuove schede da valutare, per referenti e admin. Una scelta per ogni dispositivo. */
export function PushToggle({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!publicKey) return setState("not-configured");
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return setState(ios && !standalone ? "install-first" : "unsupported");
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, [publicKey]);

  const enable = async () => {
    if (!publicKey) return;
    setBusy(true);
    setError(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) });
      const response = await fetch("/api/push/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(sub.toJSON()),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        await sub.unsubscribe();
        throw new Error(data.error || "Attivazione non riuscita.");
      }
      setState("on");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Attivazione non riuscita.");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    await unsubscribePush();
    setBusy(false);
    setState("off");
  };

  const text: Record<State, string> = {
    loading: "Verifica in corso…",
    unsupported: "Questo browser non supporta le notifiche. Usa l'app installata con Chrome (Android) o Safari (iPhone, iOS 16.4 o successivo).",
    "install-first": "Su iPhone le notifiche funzionano solo dall'app installata: installala, aprila dall'icona e torna qui.",
    denied: "Le notifiche sono bloccate per PRAMA. Riattivale dalle impostazioni del telefono (Notifiche → PRAMA).",
    off: "Ricevi un avviso quando arriva una nuova scheda da valutare nella tua zona. L'avviso non contiene nomi né dati degli atleti.",
    on: "Notifiche attive su questo telefono. L'avviso non contiene nomi né dati degli atleti.",
    "not-configured": "Le notifiche non sono ancora attive sul server.",
  };

  return (
    <section className="panel p-5">
      <h2 className="text-base font-semibold">Notifiche delle nuove schede</h2>
      <p className="muted mt-1 text-sm">{text[state]}</p>
      {error ? <p className="error mt-2">{error}</p> : null}
      {state === "off" ? (
        <button type="button" className="btn-primary mt-3 w-full" onClick={enable} disabled={busy}>
          {busy ? "Attivazione…" : "Attiva le notifiche"}
        </button>
      ) : null}
      {state === "on" ? (
        <button type="button" className="btn-secondary mt-3 w-full" onClick={disable} disabled={busy}>
          Disattiva su questo telefono
        </button>
      ) : null}
    </section>
  );
}
