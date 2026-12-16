import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/landing/chrome";
import { getLaunch } from "@/lib/launch/server";
import { launchDay } from "@/lib/launch/phase";
import { ctaPrimary } from "@/components/landing/ui";
import { landingMetadata } from "@/components/landing/piece-page";
import { Container, Faq, Kicker } from "@/components/landing/ui";
import { PricingTable } from "@/components/billing/pricing-table";
import { pricingOffer } from "@/lib/billing/offer-server";
import { BILLING_FAQ, euros } from "@/lib/billing/pricing";
import { FOUNDER, PAID_TRIAL_DAYS, PLANS } from "@/lib/billing/plans";
import { trialChargeDay } from "@/lib/billing/trial";

export const metadata = landingMetadata({
  title: "Precios · BiBuru",
  description: `Empieza gratis y sin tarjeta. Básico desde ${euros(PLANS.basico.monthCents)} al mes, sin permanencia.`,
  path: "/precios",
});

/** Se regenera cada 5 min: las plazas de Fundador que quedan, la fase del lanzamiento y si ya se puede pagar. */
export const revalidate = 300;

/** Precios públicos: la misma tabla que /planes, con todos los botones a crear la cuenta. */
export default async function PreciosPage() {
  const [offer, launch] = await Promise.all([pricingOffer(), getLaunch()]);
  const prelaunch = launch.phase === "prelaunch";
  const day = launchDay(launch.launchAt);
  // Con pagos: prueba con tarjeta al elegir un plan de pago (la regenera cada 5 min, así el día del cobro va al día).
  const trial = offer.enabled ? { days: PAID_TRIAL_DAYS, chargeDay: trialChargeDay(new Date(), PAID_TRIAL_DAYS) } : null;
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader />
      <main>
        <Container className="pt-10 md:pt-16">
          <Kicker>Precios</Kicker>
          <h1 className="mt-3 max-w-[18ch] font-display text-[2.5rem] leading-[1.02] md:text-[3.5rem]">Empieza gratis. Paga cuando te compense.</h1>
          <p className="mt-4 max-w-[46ch] text-lg text-muted">{prelaunch
            ? `El plan Gratis no pide tarjeta y es para siempre. Los de pago llegan ${day ? `el ${day}` : "muy pronto"}: apúntate a la lista y tendrás prioridad para el precio fundador (−${FOUNDER.percentOff} % el primer año con pago anual).`
            : trial
              ? `El plan Gratis no pide tarjeta. Los de pago empiezan con ${trial.days} días gratis: si cancelas antes, no se te cobra nada.`
              : "El plan Gratis no pide tarjeta. Sin permanencia: cancelas cuando quieras."}</p>
          {prelaunch && <Link href="/lista" className={`${ctaPrimary} mt-6`}>Apúntate a la lista</Link>}
          <div className="mt-10"><PricingTable mode="public" checkout={offer.checkout} founder={offer.founder} trial={trial} soon={prelaunch ? (day ? `Disponible el ${day}` : "Muy pronto") : null} /></div>
        </Container>
        <Container className="grid gap-8 py-16 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16">
          <h2 className="font-display text-[2.25rem] leading-[1.02] md:text-[3rem]">Lo que te estarás preguntando.</h2>
          <Faq items={BILLING_FAQ} />
        </Container>
      </main>
      <SiteFooter line="Tus pedidos, tu contenido y tu dinero en un sitio." sub="Crea tu cuenta gratis y elige plan cuando lo necesites." />
    </div>
  );
}
