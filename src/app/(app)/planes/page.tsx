import { CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PricingTable } from "@/components/billing/pricing-table";
import { planStatusLine } from "@/components/billing/plan-status";
import { Faq } from "@/components/landing/ui";
import { getBilling } from "@/lib/billing/entitlements-server";
import { pricingOffer } from "@/lib/billing/offer-server";
import { BILLING_FAQ, FEATURE_LABELS } from "@/lib/billing/pricing";
import { FEATURE_MIN_PLAN, PLANS, type PaidFeature } from "@/lib/billing/plans";
import { trialChargeDay } from "@/lib/billing/trial";

export const metadata = { title: "Planes" };

/** Planes dentro de la app: plan actual, tabla con pago por Stripe (o «Muy pronto» sin claves), banda Fundador y preguntas. */
export default async function PlanesPage({ searchParams }: { searchParams: Promise<{ f?: string; pago?: string }> }) {
  const sp = await searchParams;
  const [billing, offer] = await Promise.all([getBilling(), pricingOffer()]);
  const wanted = sp.f && sp.f in FEATURE_MIN_PLAN ? (sp.f as PaidFeature) : null;
  // Prueba con tarjeta (una por persona; la decide el servidor): días y día del primer cobro si empieza hoy.
  const trial = offer.enabled && billing.trialOffer && billing.source !== "subscription"
    ? { days: billing.trialOffer, chargeDay: trialChargeDay(new Date(), billing.trialOffer) } : null;
  return (
    <>
      <PageHeader title="Planes" subtitle={billing.source === "unbilled" ? "Ahora: todo incluido." : `Ahora: ${PLANS[billing.plan].name}. ${planStatusLine(billing)}`} />
      <div className="flex flex-col gap-5">
        {sp.pago === "ok" && (
          <p role="status" className="flex items-center gap-2 rounded-2xl border border-border bg-surface px-4 py-3 text-[15px]">
            <CheckCircle2 className="size-5 shrink-0 text-good" aria-hidden />¡Gracias! En cuanto Stripe confirme el pago, tu plan se activa (suele tardar segundos).
          </p>
        )}
        {sp.pago === "cancelado" && <p role="status" className="rounded-2xl border border-border bg-surface px-4 py-3 text-[15px]">No se ha cobrado nada. Puedes volver cuando quieras.</p>}
        {wanted && !billing.owner && <p className="text-[15px]"><span className="font-semibold">{FEATURE_LABELS[wanted]}</span> viene con {PLANS[FEATURE_MIN_PLAN[wanted]].name} y los planes de encima.</p>}
        {!offer.enabled && !billing.owner && (
          <p className="rounded-2xl border border-border bg-surface px-4 py-3 text-[15px]">Los pagos llegan muy pronto. Mientras tanto tienes todo incluido, sin límites ni anuncios.</p>
        )}
        <PricingTable mode="app" current={billing.owner || billing.source === "trial" || billing.source === "unbilled" ? null : billing.plan} checkout={offer.checkout} founder={billing.everSubscribed || billing.owner ? null : offer.founder} trial={trial} />
        <section className="mt-4">
          <h2 className="mb-2 font-display text-2xl">Preguntas</h2>
          <Faq items={BILLING_FAQ} />
        </section>
      </div>
    </>
  );
}
