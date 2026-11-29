import { FieldMode } from "@/components/pwa/FieldMode";

export const metadata = { title: "Modalità campo" };
// Pagina statica senza dati: è l'unica pagina del gestionale salvata sul telefono per l'uso senza rete.
// Gli atleti (solo codice, squadra, categoria) arrivano dall'API e restano sul telefono al massimo 7 giorni.
export const dynamic = "force-static";

export default function FieldModePage() {
  return <FieldMode />;
}
