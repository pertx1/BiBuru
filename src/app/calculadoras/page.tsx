import { CalcCards } from "@/components/calculators/calc-page";
import { SiteFooter, SiteHeader } from "@/components/landing/chrome";
import { landingMetadata } from "@/components/landing/piece-page";
import { Container, Kicker } from "@/components/landing/ui";

export const metadata = landingMetadata({
  title: "Calculadoras para vender en redes · BiBuru",
  description: "Gratis y sin registro: cuánto ganas por venta, a cuánto vender con comisiones y cuánto cobrar por una colaboración o un UGC.",
  path: "/calculadoras",
});

/** Se regenera cada 5 min: la franja del lanzamiento (cuenta atrás) de la cabecera. */
export const revalidate = 300;

export default function CalculadorasPage() {
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader campaign="calculadoras" />
      <main>
        <Container id="lp-hero" className="pb-10 pt-8 md:pb-14 md:pt-14">
          <Kicker>Gratis y sin registro</Kicker>
          <h1 className="max-w-[16ch] font-display text-[2.75rem] leading-[1] md:text-[4.25rem]">Las cuentas, antes de vender.</h1>
          <p className="mt-5 max-w-[46ch] text-xl text-muted">Tres calculadoras para saber lo que ganas, a cuánto vender y cuánto cobrar. Cada resultado se comparte con un enlace.</p>
        </Container>
        <Container className="pb-10"><CalcCards /></Container>
      </main>
      <SiteFooter line="De la calculadora a tus números reales." sub="En BiBuru cada pedido lleva su coste y su comisión, y ves cuánto ganas de verdad." campaign="calculadoras" secondary={{ href: "/test", label: "Haz el test (1 min)" }} />
    </div>
  );
}
