import { Paywall } from "@/components/billing/paywall";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { familyOf, listDeals, listIdeas } from "@/lib/creator/data";
import { listBusinesses } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { canAddIdea, FREE_IDEAS_LIMIT, visibleIdeas } from "@/lib/ideas/status";
import { templatesFor } from "@/lib/ideas/templates";
import { IdeasBoard } from "./ideas-board";

/** Ideas y guiones (Crear › Ideas), para todas las cuentas. El plan gratis ve 10 y las plantillas bloqueadas. */
export async function IdeasView({ businessId, contentHref }: { businessId?: string | null; contentHref: string }) {
  const [all, businesses, deals, ent] = await Promise.all([listIdeas(businessId), listBusinesses(), listDeals(businessId).catch(() => []), getEntitlements()]);
  const unlocked = ent.can("ideas");
  const { shown, hidden } = visibleIdeas(all, unlocked);
  // El límite cuenta todas las del espacio (no solo las de este negocio).
  const canAdd = unlocked || canAddIdea(businessId ? (await listIdeas()).length : all.length, false);
  return (
    <IdeasBoard ideas={shown} hidden={hidden} templates={templatesFor(familyOf(businesses, businessId))} templatesUnlocked={unlocked} canAdd={canAdd}
      deals={deals.filter((d) => d.status !== "perdida").map((d) => ({ id: d.id, brand: d.brand }))} businessId={businessId ?? null} contentHref={contentHref} today={todayISO()}
      lockedNode={<Paywall feature="ideas" compact text={hidden > 0 ? `Tienes ${hidden} ${hidden === 1 ? "idea más guardada" : "ideas más guardadas"}. Con Básico las ves todas y desbloqueas las plantillas.` : "Plantillas de guion para tu tipo de negocio, listas para grabar."} />}
      limitNode={<Paywall feature="ideas" compact text={`El plan gratis guarda ${FREE_IDEAS_LIMIT} ideas. Pasa a Básico para apuntar todas las que quieras.`} />} />
  );
}
