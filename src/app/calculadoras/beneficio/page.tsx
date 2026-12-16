import { CalcPage } from "@/components/calculators/calc-page";
import { ProfitCalculator } from "@/components/calculators/profit-calculator";
import { landingMetadata } from "@/components/landing/piece-page";
import { param } from "@/lib/calculators/common";

export const metadata = landingMetadata({
  title: "¿Cuánto ganas de verdad por cada venta? · Calculadora gratis",
  description: "Precio menos coste, envío, comisión de Vinted, Wallapop, Etsy, Shopify o Instagram, embalaje y anuncios. Beneficio, margen y ventas que necesitas al mes.",
  path: "/calculadoras/beneficio",
});

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function BeneficioPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const keys = ["p", "c", "e", "m", "a", "canal", "pct", "fijo", "meta"] as const;
  const initial = Object.fromEntries(keys.map((k) => [k, param(sp, k, 14)])) as Record<(typeof keys)[number], string>;
  if (!initial.canal) initial.canal = "vinted";
  return (
    <CalcPage id="beneficio" title="¿Cuánto ganas de verdad por cada venta?" closing="Mira lo que ganas en cada pedido, no solo en la calculadora."
      lead="Vender a 30 € no es ganar 30 €. Pon tu precio y tus costes y mira lo que te queda después de la comisión, el envío y los anuncios."
      how={<>
        <p><strong>Beneficio por venta</strong> = precio − lo que te cuesta − comisión del canal − envío que pagas − embalaje − anuncios por venta.</p>
        <p><strong>Margen</strong> = beneficio ÷ precio. <strong>Ventas al mes</strong> = lo que quieres ganar ÷ beneficio por venta, redondeado hacia arriba.</p>
        <p>La comisión es la misma que usa BiBuru en cada pedido: un porcentaje del precio redondeado al céntimo más un fijo por venta. Las de cada canal son orientativas (12/2026) y cambian según país, plan y forma de pago: compruébalas en la web de cada plataforma.</p>
        <p>No incluye impuestos: si cobras IVA, pon el precio sin IVA.</p>
      </>}>
      <ProfitCalculator initial={initial} />
    </CalcPage>
  );
}
