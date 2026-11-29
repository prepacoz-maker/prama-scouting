"use client";

import { useEffect, useState } from "react";
import { INSTALL_EVENT } from "./ServiceWorkerRegister";

type Platform = "ios" | "android" | "desktop";

function detect(): Platform {
  const ua = navigator.userAgent;
  const iPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(ua) || iPadOS) return "ios";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

const ShareIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="inline h-5 w-5 align-text-bottom text-sky-600" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v12M8 7l4-4 4 4M5 11v9h14v-9" />
  </svg>
);
const PlusSquare = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="inline h-5 w-5 align-text-bottom" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M12 8v8M8 12h8" />
  </svg>
);
const Dots = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="inline h-5 w-5 align-text-bottom" fill="currentColor">
    <circle cx="12" cy="5" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="12" cy="19" r="1.8" />
  </svg>
);

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-prama-900 text-sm font-bold text-white dark:bg-accent-500 dark:text-prama-950">{n}</span>
      <span className="pt-0.5">{children}</span>
    </li>
  );
}

export function InstallGuide({ initialPlatform }: { initialPlatform?: Platform }) {
  const [platform, setPlatform] = useState<Platform | null>(initialPlatform ?? null);
  const [installed, setInstalled] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);
  const [notSafari, setNotSafari] = useState(false);

  useEffect(() => {
    if (!initialPlatform) setPlatform(detect());
    setInstalled(isStandalone());
    setNotSafari(/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent));
    const update = () => setCanPrompt(!!window.__pramaInstallPrompt);
    update();
    window.addEventListener(INSTALL_EVENT, update);
    const onInstalled = () => setInstalled(true);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener(INSTALL_EVENT, update);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [initialPlatform]);

  const install = async () => {
    const prompt = window.__pramaInstallPrompt;
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    window.__pramaInstallPrompt = null;
    setCanPrompt(false);
    if (choice.outcome === "accepted") setInstalled(true);
  };

  if (installed) {
    return (
      <section className="panel p-5">
        <h1 className="text-xl font-bold">App installata</h1>
        <p className="muted mt-1 text-sm">Apri PRAMA dall&apos;icona sulla schermata Home. Al campo usa la modalità campo: funziona anche senza rete.</p>
      </section>
    );
  }

  return (
    <section className="panel p-5">
      <h1 className="text-xl font-bold">Installa l&apos;app sul telefono</h1>
      <p className="muted mt-1 text-sm">Un minuto, una volta sola. Non serve lo store: l&apos;app è il gestionale PRAMA, con l&apos;icona sulla schermata Home.</p>

      <div role="tablist" aria-label="Telefono" className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-prama-50 p-1 text-sm font-semibold dark:bg-prama-800">
        {(["ios", "android"] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={platform === p || (p === "android" && platform === "desktop")}
            onClick={() => setPlatform(p)}
            className={`rounded-md px-3 py-2 ${platform === p || (p === "android" && platform === "desktop") ? "bg-white shadow-sm dark:bg-prama-950" : "text-prama-500 dark:text-prama-300"}`}
          >
            {p === "ios" ? "iPhone" : "Android"}
          </button>
        ))}
      </div>

      {platform === "ios" ? (
        <>
          {notSafari ? <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">Per installare usa Safari: copia il link e aprilo lì.</p> : null}
          <ol className="mt-4 space-y-3 text-sm">
            <Step n={1}>
              Apri questa pagina con <strong>Safari</strong> e tocca <strong>Condividi</strong> <ShareIcon /> nella barra in basso.
            </Step>
            <Step n={2}>
              Scorri e tocca <strong>Aggiungi alla schermata Home</strong> <PlusSquare />.
            </Step>
            <Step n={3}>
              Tocca <strong>Aggiungi</strong> in alto a destra. Trovi l&apos;icona PRAMA tra le app.
            </Step>
          </ol>
        </>
      ) : platform ? (
        <>
          {canPrompt ? (
            <button type="button" className="btn-primary mt-4 w-full" onClick={install}>
              Installa l&apos;app
            </button>
          ) : null}
          <ol className="mt-4 space-y-3 text-sm">
            <Step n={1}>
              Apri questa pagina con <strong>Chrome</strong> e tocca il menu <Dots /> in alto a destra.
            </Step>
            <Step n={2}>
              Tocca <strong>Installa app</strong> (o <strong>Aggiungi a schermata Home</strong>).
            </Step>
            <Step n={3}>
              Conferma con <strong>Installa</strong>. Trovi l&apos;icona PRAMA tra le app.
            </Step>
          </ol>
          {platform === "desktop" ? <p className="muted mt-3 text-xs">Sul computer il gestionale si usa dal browser; l&apos;app è pensata per il telefono.</p> : null}
        </>
      ) : (
        <p className="muted mt-4 text-sm">Caricamento…</p>
      )}
    </section>
  );
}
