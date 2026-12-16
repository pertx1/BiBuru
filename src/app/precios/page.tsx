import { SiteFooter, SiteHeader } from "@/components/landing/chrome";
import { landingMetadata } from "@/components/landing/piece-page";
import { Container, Faq, Kicker } from "@/components/landing/ui";
import { PricingTable } from "@/components/billing/pricing-table";
import { pricingOffer } from "@/lib/billing/offer-server";
import { BILLING_FAQ, euros } from "@/lib/billing/pricing";
import { PLANS } from "@/lib/billing/plans";

export const metadata = landingMetadata({
  title: "Precios · BiBuru",
  description: `Empieza gratis. Básico desde ${euros(PLANS.basico.monthCents)} al mes, sin permanencia. Si empiezas de cero, todo Max gratis hasta tu primera venta.`,
  path: "/precios",
});

/** Se regenera cada 5 min: las plazas de Fundador que quedan y si ya se puede pagar (claves de Stripe). */
export const revalidate = 300;

/** Precios públicos: la misma tabla que /planes, con todos los botones a crear la cuenta. */
export default async function PreciosPage() {
  const offer = await pricingOffer();
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader />
      <main>
        <Container className="pt-10 md:pt-16">
          <Kicker>Precios</Kicker>
          <h1 className="mt-3 max-w-[18ch] font-display text-[2.5rem] leading-[1.02] md:text-[3.5rem]">Empieza gratis. Paga cuando te compense.</h1>
          <p className="mt-4 max-w-[46ch] text-lg text-muted">Si empiezas de cero, tienes todo Max gratis hasta tu primera venta. Sin permanencia: cancelas cuando quieras.</p>
          <div className="mt-10"><PricingTable mode="public" checkout={offer.checkout} founder={offer.founder} /></div>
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
