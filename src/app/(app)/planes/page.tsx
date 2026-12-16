import { CheckCircle2, Rocket } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PricingTable } from "@/components/billing/pricing-table";
import { planStatusLine } from "@/components/billing/plan-status";
import { Faq } from "@/components/landing/ui";
import { getBilling } from "@/lib/billing/entitlements-server";
import { pricingOffer } from "@/lib/billing/offer-server";
import { BILLING_FAQ, FEATURE_LABELS } from "@/lib/billing/pricing";
import { FEATURE_MIN_PLAN, PLANS, type PaidFeature } from "@/lib/billing/plans";
import { trialChargeDay } from "@/lib/billing/trial";
import { LaunchCountdown } from "@/components/launch/countdown";
import { UpgradeCta } from "@/components/launch/upgrade-cta";
import { founderAllowed, launchDay } from "@/lib/launch/phase";
import { getLaunch } from "@/lib/launch/server";
import { getContext } from "@/lib/context";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Planes" };

/**
 * Planes dentro de la app: plan actual, tabla con pago por Stripe, banda Fundador y preguntas. En prelanzamiento, la cuenta
 * atrás y la lista de espera (un toque) en vez de pagar; la tabla dice «Disponible el dd/mm/aaaa».
 */
export default async function PlanesPage({ searchParams }: { searchParams: Promise<{ f?: string; pago?: string }> }) {
  const sp = await searchParams;
  const [billing, offer, launch] = await Promise.all([getBilling(), pricingOffer(), getLaunch()]);
  const prelaunch = launch.phase === "prelaunch" && !billing.owner;
  const day = launchDay(launch.launchAt);
  // Precio fundador: las primeras 72 h tras lanzar, solo para los 100 primeros de la lista (no se enseña a quien no le toca).
  let founder = billing.everSubscribed || billing.owner ? null : offer.founder;
  if (founder && launch.phase === "live" && !founderAllowed({ launchAt: launch.launchAt, now: new Date(), priority: false })) {
    const { userId, email } = await getContext();
    const { data } = await createAdminClient().rpc("waitlist_founder_priority", { p_user: userId, p_email: email ?? "" }).then((r) => r, () => ({ data: false }));
    if (data !== true) founder = null;
  }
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
        {billing.source === "unbilled" && (
          <p className="rounded-2xl border border-border bg-surface px-4 py-3 text-[15px]">Ahora mismo tienes todo incluido, sin límites ni anuncios.</p>
        )}
        {prelaunch && (
          <section className="lch-band flex flex-col gap-3 rounded-[22px] border border-accent bg-surface p-5" aria-label="Lanzamiento">
            <p className="flex items-center gap-2 font-display text-2xl"><Rocket className="size-6 shrink-0 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden /><LaunchCountdown launchAt={launch.launchAt} /></p>
            <p className="text-[15px] text-muted">Hasta el lanzamiento puedes usar el plan Gratis. Apúntate a la lista y tendrás prioridad para el precio fundador: −40 % el primer año con pago anual (100 plazas).</p>
            <UpgradeCta />
          </section>
        )}
        <PricingTable mode="app" current={billing.owner || billing.source === "trial" || billing.source === "unbilled" ? null : billing.plan} checkout={offer.checkout} founder={founder} trial={trial}
          soon={prelaunch ? (day ? `Disponible el ${day}` : "Muy pronto") : null} />
        <section className="mt-4">
          <h2 className="mb-2 font-display text-2xl">Preguntas</h2>
          <Faq items={BILLING_FAQ} />
        </section>
      </div>
    </>
  );
}
