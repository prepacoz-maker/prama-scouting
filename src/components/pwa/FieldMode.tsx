"use client";

import { useEffect, useState } from "react";
import { ObservationForm } from "@/components/ObservationForm";
import { Alert } from "@/components/ui";
import { emptyObservation, type AthleteOption } from "@/lib/observation-form";
import type { RoleGroup } from "@/lib/rating";
import { DRAFT_PREFIX, FIELD_ATHLETES_KEY, readQueue, readStamped, writeQueue, writeStamped, type FieldAthlete } from "@/lib/pwa/local-data";
import { useOnline } from "./useOnline";
import { useQueue } from "./useQueue";

const STATUS_LABEL = { IN_ATTESA: "In attesa di rete", INVIO: "Invio in corso", ERRORE: "Da correggere" } as const;

function toOptions(list: FieldAthlete[]): AthleteOption[] {
  return list.map((a) => ({
    id: a.id,
    label: `${a.code} · ${a.team} · ${a.category}`,
    team: a.team,
    category: a.category,
    roleGroup: a.roleGroup as RoleGroup,
  }));
}

export function FieldMode() {
  const online = useOnline();
  const { items, flush, needsLogin } = useQueue();
  const [mounted, setMounted] = useState(false);
  const [athletes, setAthletes] = useState<AthleteOption[] | null>(null);
  const [listInfo, setListInfo] = useState<string | null>(null);
  const [loginRequired, setLoginRequired] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setMounted(true);
    const cached = readStamped<FieldAthlete[]>(FIELD_ATHLETES_KEY);
    if (cached) setAthletes(toOptions(cached));
    if (!navigator.onLine) {
      setListInfo(cached ? "Elenco atleti salvato sul telefono (aggiornato all'ultimo accesso con rete)." : null);
      return;
    }
    fetch("/api/campo/atleti", { credentials: "same-origin", cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401 || r.redirected || !(r.headers.get("content-type") ?? "").includes("application/json")) {
          if (cached) setListInfo("Elenco atleti salvato sul telefono. Accedi di nuovo per aggiornarlo e inviare le schede.");
          else setLoginRequired(true);
          return;
        }
        if (!r.ok) throw new Error();
        const data = (await r.json()) as { athletes: FieldAthlete[] };
        writeStamped(FIELD_ATHLETES_KEY, data.athletes);
        setAthletes(toOptions(data.athletes));
        setListInfo("Elenco atleti aggiornato e pronto anche senza rete per 7 giorni.");
        navigator.serviceWorker?.ready.then((reg) => reg.active?.postMessage({ type: "WARM_FIELD_MODE" })).catch(() => undefined);
      })
      .catch(() => setListInfo(cached ? "Elenco atleti salvato sul telefono." : null));
  }, []);

  const sendNow = async () => {
    setSending(true);
    await flush();
    setSending(false);
  };

  const remove = (clientId: string) => {
    if (!window.confirm("Eliminare questa scheda dal telefono? Non è stata ancora inviata e andrà persa.")) return;
    writeQueue(readQueue().filter((i) => i.clientId !== clientId));
  };

  const fix = (clientId: string) => {
    const item = readQueue().find((i) => i.clientId === clientId);
    if (!item) return;
    writeStamped(`${DRAFT_PREFIX}campo`, item.values);
    writeQueue(readQueue().filter((i) => i.clientId !== clientId));
    setFormKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-prama-50 dark:bg-prama-950">
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 bg-prama-900 px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))] text-white">
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="h-8 w-8" />
          <div>
            <p className="font-display text-sm font-bold leading-none tracking-[0.16em]">PRAMA</p>
            <p className="text-xs text-white/70">Modalità campo</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${online ? "bg-emerald-500/20 text-emerald-200" : "bg-amber-500/25 text-amber-100"}`} aria-live="polite">
            {online ? "Online" : "Senza rete"}
          </span>
          <a href="/" className="rounded-lg border border-white/25 px-2.5 py-1 text-xs font-semibold">
            Gestionale
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 pb-6 pt-4">
        <div>
          <h1 className="text-2xl font-bold text-prama-900 dark:text-white">Scheda dal campo</h1>
          <p className="muted mt-1 text-sm">
            Funziona anche senza rete: la scheda resta sul telefono e parte da sola appena torna la connessione. Dopo l&apos;invio viene cancellata dal telefono.
          </p>
        </div>

        {items.length > 0 ? (
          <section className="panel p-4" aria-labelledby="coda-titolo">
            <div className="flex items-center justify-between gap-2">
              <h2 id="coda-titolo" className="text-base font-semibold">
                Schede sul telefono ({items.length})
              </h2>
              <button type="button" className="btn-secondary btn-sm" onClick={sendNow} disabled={!online || sending}>
                {sending ? "Invio…" : "Invia ora"}
              </button>
            </div>
            {needsLogin ? (
              <div className="mt-2">
                <Alert tone="warn">
                  La sessione è scaduta.{" "}
                  <a href="/login?callbackUrl=/campo" className="font-semibold underline">
                    Accedi di nuovo
                  </a>{" "}
                  e le schede partiranno da sole.
                </Alert>
              </div>
            ) : null}
            <ul className="mt-3 divide-y divide-prama-100 dark:divide-prama-800">
              {items.map((item) => (
                <li key={item.clientId} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <p className="font-medium">{item.athleteLabel}</p>
                    <p className="muted text-xs">
                      {item.mode === "submit" ? "Da inviare al referente" : "Bozza"} · {STATUS_LABEL[item.status]}
                      {item.error ? ` · ${item.error}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {item.status === "ERRORE" ? (
                      <button type="button" className="btn-secondary btn-sm" onClick={() => fix(item.clientId)}>
                        Correggi
                      </button>
                    ) : null}
                    <button type="button" className="btn-secondary btn-sm" onClick={() => remove(item.clientId)}>
                      Elimina
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {!mounted ? (
          <p className="muted text-sm">Caricamento…</p>
        ) : loginRequired ? (
          <Alert tone="warn">
            Per preparare la modalità campo serve un accesso con rete.{" "}
            <a href="/login?callbackUrl=/campo" className="font-semibold underline">
              Accedi
            </a>
          </Alert>
        ) : athletes === null ? (
          <Alert tone="warn">
            Elenco atleti non disponibile su questo telefono. Apri questa pagina una volta con la rete, prima di andare al campo.
          </Alert>
        ) : athletes.length === 0 ? (
          <Alert tone="info">Nessun atleta nella tua zona. Crea il profilo dal gestionale quando sei online.</Alert>
        ) : (
          <>
            {listInfo ? <p className="muted text-xs">{listInfo}</p> : null}
            <ObservationForm key={formKey} athletes={athletes} initial={emptyObservation()} fieldMode />
          </>
        )}
      </main>
    </div>
  );
}
