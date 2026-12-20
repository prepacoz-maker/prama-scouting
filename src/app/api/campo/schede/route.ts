import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { saveObservation } from "@/app/actions/observations";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  clientId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/),
  mode: z.enum(["draft", "submit"]),
  values: z.record(z.unknown()),
});

/** Invio delle schede rimaste in coda sul telefono (modalità campo). Idempotente sul clientId. */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sessione scaduta: accedi di nuovo per inviare.", auth: true }, { status: 401 });
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Dati della scheda non leggibili." }, { status: 400 });
  }
  const result = await saveObservation(body.values, body.mode, null, body.clientId);
  return NextResponse.json(result, { status: result.ok ? 200 : 422, headers: { "Cache-Control": "no-store" } });
}
