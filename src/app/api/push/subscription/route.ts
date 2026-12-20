import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { pushEnabled } from "@/lib/push";

export const dynamic = "force-dynamic";

const subSchema = z.object({
  endpoint: z.string().url().max(1000).startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});

/** Attiva le notifiche su questo dispositivo (solo referenti e admin, che valutano le schede). */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ ok: false, error: "Accesso richiesto" }, { status: 401 });
  if (!can(user, "observation.review")) return NextResponse.json({ ok: false, error: "Notifiche riservate a referenti e admin." }, { status: 403 });
  if (!pushEnabled()) return NextResponse.json({ ok: false, error: "Notifiche non ancora configurate sul server." }, { status: 503 });
  let sub: z.infer<typeof subSchema>;
  try {
    sub = subSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Dispositivo non valido." }, { status: 400 });
  }
  await db.pushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    create: { userId: user.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    update: { userId: user.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
  });
  await audit(user.id, "PUSH_SUBSCRIBE", "User", user.id);
  return NextResponse.json({ ok: true });
}

/** Disattiva le notifiche su questo dispositivo (anche al logout). */
export async function DELETE(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ ok: true });
  const endpoint = new URL(request.url).searchParams.get("endpoint");
  if (endpoint) await db.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } });
  return NextResponse.json({ ok: true });
}
