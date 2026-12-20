import { RetryButton } from "@/components/pwa/RetryButton";

export const metadata = { title: "Senza connessione" };
export const dynamic = "force-static";

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-prama-900 px-4 py-10">
      <div className="panel w-full max-w-sm p-6 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" className="mx-auto mb-4 h-14 w-14 rounded-2xl" />
        <h1 className="text-xl font-bold">Sei senza connessione</h1>
        <p className="muted mt-2 text-sm">
          Questa pagina ha bisogno della rete. Dal campo puoi comunque compilare la scheda: parte da sola appena torna la connessione.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <a href="/campo" className="btn-primary">
            Apri la modalità campo
          </a>
          <RetryButton />
        </div>
      </div>
    </main>
  );
}
