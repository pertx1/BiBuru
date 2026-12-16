import { Paywall } from "@/components/billing/paywall";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { ACTIVE_STATUSES, canAddActive, type DealStatus } from "@/lib/collabs/status";
import { listDeals } from "@/lib/creator/data";
import { listBusinesses } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { CollabsBoard } from "./collabs-board";

/** Colaboraciones (Crear › Colaboraciones). Global o dentro de un negocio (`businessId` fijo). */
export async function CollabsView({ businessId, contentHref }: { businessId?: string | null; contentHref: string }) {
  const [deals, businesses, ent] = await Promise.all([listDeals(businessId), listBusinesses(), getEntitlements()]);
  const active = deals.filter((d) => ACTIVE_STATUSES.includes(d.status as DealStatus)).length;
  const canAdd = canAddActive(active, ent.limits.activeCollabs);
  const usable = businesses.filter((b) => !b.is_general);
  return (
    <CollabsBoard deals={deals} today={todayISO()} canAdd={canAdd} contentHref={contentHref}
      businesses={usable.map((b) => ({ id: b.id, name: b.name }))}
      defaultBusinessId={businessId ?? (usable.length === 1 ? usable[0].id : null)}
      limitNode={<Paywall feature="collabs" compact text={`Tu plan lleva ${ent.limits.activeCollabs ?? 0} ${ent.limits.activeCollabs === 1 ? "colaboración activa" : "colaboraciones activas"} a la vez. Cierra una o sube de plan.`} />} />
  );
}
