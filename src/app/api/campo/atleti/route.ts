import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { athleteScopeWhere, can } from "@/lib/permissions";

export const dynamic = "force-dynamic";

/**
 * Elenco minimo per la modalità campo (salvato sul telefono dello scout, per 7 giorni al massimo):
 * solo codice, squadra, categoria e reparto. Mai nome, data di nascita o altri dati personali.
 */
export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Accesso richiesto" }, { status: 401 });
  if (!can(user, "observation.create")) return NextResponse.json({ error: "Permesso negato" }, { status: 403 });
  const athletes = await db.athlete.findMany({
    where: { ...athleteScopeWhere(user), anonymizedAt: null, status: { notIn: ["ARCHIVIATO", "DUPLICATO"] } },
    select: { id: true, code: true, team: true, category: true, roleGroup: true },
    orderBy: { code: "asc" },
  });
  return NextResponse.json({ athletes }, { headers: { "Cache-Control": "no-store" } });
}
