import Link from "next/link";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { pushPublicKey } from "@/lib/push";
import { InstallGuide } from "@/components/pwa/InstallGuide";
import { PushToggle } from "@/components/pwa/PushToggle";

export const metadata = { title: "Installa l'app" };
export const dynamic = "force-dynamic";

// Pagina pubblica (si può mandare il link agli scout prima del primo accesso): nessun dato riservato.
export default async function InstallPage() {
  const user = await getUser();
  const reviewer = !!user && can(user, "observation.review");
  return (
    <main className="min-h-screen bg-prama-900 px-4 pb-10 pt-[calc(2rem+env(safe-area-inset-top))]">
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="flex items-center gap-3 text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" className="h-14 w-14 rounded-2xl" />
          <div>
            <p className="font-display text-2xl font-bold leading-none tracking-[0.2em]">PRAMA</p>
            <p className="text-sm text-white/70">Scouting · app per il telefono</p>
          </div>
        </div>
        <InstallGuide />
        {reviewer ? <PushToggle publicKey={pushPublicKey()} /> : null}
        <section className="panel p-5 text-sm">
          <h2 className="text-base font-semibold">Cosa resta sul telefono</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>La struttura dell&apos;app e il modulo vuoto della scheda, per usarlo senza rete.</li>
            <li>Le schede non ancora inviate e l&apos;elenco atleti della tua zona (solo codice, squadra e categoria).</li>
            <li>Tutto si cancella dopo l&apos;invio, quando esci dall&apos;app e comunque dopo 7 giorni.</li>
          </ul>
          <p className="muted mt-2">Profili, Player Card, report, foto e video non vengono mai salvati sul telefono.</p>
        </section>
        <div className="flex justify-center gap-3 text-sm">
          <Link href={user ? "/" : "/login"} className="font-semibold text-white underline">
            {user ? "Torna al gestionale" : "Vai all'accesso"}
          </Link>
          {user ? (
            <Link href="/campo" className="font-semibold text-white underline">
              Modalità campo
            </Link>
          ) : null}
        </div>
      </div>
    </main>
  );
}
