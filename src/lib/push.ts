// Notifiche push ai dispositivi (app installata). Il contenuto non include mai nomi o dati
// degli atleti: passa dai server di Apple, Google o Mozilla. Solo un avviso generico e un link.
import webpush from "web-push";
import { db } from "./db";

let configured: boolean | null = null;

export function pushPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY || null;
}

function configure(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (configured = false);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:privacy@pramatalent.com", pub, priv);
  return (configured = true);
}

export function pushEnabled(): boolean {
  return configure();
}

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
  count?: number;
}

/** Invia una notifica a tutti i dispositivi degli utenti indicati. Non blocca mai l'operazione principale. */
export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<number> {
  if (!configure() || userIds.length === 0) return 0;
  const subs = await db.pushSubscription.findMany({ where: { userId: { in: userIds } } });
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), {
          TTL: 60 * 60 * 24,
          urgency: "normal",
          timeout: 5000,
        });
        sent++;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        // Dispositivo non più valido (app disinstallata o permesso revocato): si elimina.
        if (status === 404 || status === 410) await db.pushSubscription.delete({ where: { id: s.id } }).catch(() => undefined);
      }
    }),
  );
  return sent;
}

/** Avvisa i referenti della zona (e gli admin) che c'è una nuova scheda da valutare. */
export async function notifyNewObservation(zoneId: string, authorId: string): Promise<void> {
  try {
    if (!configure()) return;
    const reviewers = await db.user.findMany({
      where: {
        active: true,
        id: { not: authorId },
        OR: [{ role: "ADMIN" }, { role: "REFERENTE", zoneId }],
      },
      select: { id: true, role: true, zoneId: true },
    });
    for (const r of reviewers) {
      const count = await db.observation.count({
        where: { reviewStatus: "DA_VALUTARE", ...(r.role === "ADMIN" ? {} : { zoneId: r.zoneId ?? "__none__" }) },
      });
      await sendPushToUsers([r.id], {
        title: "PRAMA Scouting",
        body: count > 1 ? `Nuova scheda da valutare (${count} in attesa)` : "Nuova scheda da valutare",
        url: "/",
        tag: "schede-da-valutare",
        count,
      });
    }
  } catch (error) {
    console.error("Notifica push non inviata", error);
  }
}
