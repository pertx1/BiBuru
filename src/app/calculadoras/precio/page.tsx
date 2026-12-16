import { CalcPage } from "@/components/calculators/calc-page";
import { PriceCalculator } from "@/components/calculators/price-calculator";
import { landingMetadata } from "@/components/landing/piece-page";
import { param } from "@/lib/calculators/common";

export const metadata = landingMetadata({
  title: "¿A cuánto vendo? · Calculadora de precio con comisiones",
  description: "Tus costes y el margen que quieres: te dice el precio mínimo con la comisión de Vinted, Wallapop, Etsy, Shopify o Instagram ya descontada.",
  path: "/calculadoras/precio",
});

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function PrecioPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const keys = ["c", "e", "m", "a", "canal", "pct", "fijo", "modo", "margen", "gana"] as const;
  const initial = Object.fromEntries(keys.map((k) => [k, param(sp, k, 14)])) as Record<(typeof keys)[number], string>;
  if (!initial.canal) initial.canal = "vinted";
  if (!initial.margen && initial.modo !== "euros") initial.margen = "30";
  return (
    <CalcPage id="precio" title="¿A cuánto vendo?" closing="Pon precio una vez. Mira si funciona cada mes."
      lead="Pon lo que te cuesta y el margen que quieres. Te decimos el precio mínimo con la comisión del canal ya dentro, y uno redondeado."
      how={<>
        <p>Buscamos el precio más bajo que, después de la <strong>comisión del canal</strong> (porcentaje redondeado al céntimo + fijo) y de tus <strong>costes</strong> (producto, envío, embalaje y anuncios), deja el margen que pides sobre el precio, o los euros que pides por venta.</p>
        <p>Con margen: precio = (costes + fijo de la comisión) ÷ (1 − % de comisión − margen), y luego se ajusta céntimo a céntimo por el redondeo. Si la comisión y el margen suman el 100 % o más, no hay precio posible.</p>
        <p>El redondeado sube al siguiente precio acabado en ,90 (o al euro siguiente). Las comisiones son orientativas (12/2026): compruébalas en cada plataforma. Sin impuestos.</p>
      </>}>
      <PriceCalculator initial={initial} />
    </CalcPage>
  );
}
