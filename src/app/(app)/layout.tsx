import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/labels";
import { Shell } from "@/components/Shell";
import { can } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const zone = user.zoneId ? await db.zone.findUnique({ where: { id: user.zoneId } }) : null;
  // Numero di schede da valutare: compare sull'icona dell'app installata (referenti e admin).
  const toReview = can(user, "observation.review")
    ? await db.observation.count({ where: { reviewStatus: "DA_VALUTARE", ...(user.role === "ADMIN" ? {} : { zoneId: user.zoneId ?? "__none__" }) } })
    : null;
  return (
    <Shell
      user={{ name: user.name, roleLabel: ROLE_LABELS[user.role], zone: zone ? `${zone.code} ${zone.name}` : null }}
      isAdmin={user.role === "ADMIN"}
      toReview={toReview}
    >
      {children}
    </Shell>
  );
}
