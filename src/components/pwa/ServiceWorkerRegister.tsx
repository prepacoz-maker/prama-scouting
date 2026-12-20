"use client";

import { useEffect } from "react";
import { purgeExpired } from "@/lib/pwa/local-data";

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __pramaInstallPrompt?: InstallPromptEvent | null;
  }
}

export const INSTALL_EVENT = "prama-installabile";

/** Registra il service worker, conserva l'invito di installazione (Android) e pulisce i dati locali scaduti. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    purgeExpired();
    const onPrompt = (event: Event) => {
      event.preventDefault();
      window.__pramaInstallPrompt = event as InstallPromptEvent;
      window.dispatchEvent(new Event(INSTALL_EVENT));
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    }
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  return null;
}
