import { CreateTabs } from "@/components/layout/create-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { getFeatures } from "@/lib/features-server";
import { MarketNav } from "./market-nav";

/** Cabecera común de Marcas: en la barra simple es «Crear» (con sus pestañas); el dueño la ve como sección propia («Más»). */
export async function OfertasHeader({ active, subtitle, extra }: { active: Parameters<typeof MarketNav>[0]["active"]; subtitle?: string; extra?: { href: string; label: string } }) {
  const f = await getFeatures();
  return (
    <>
      {f.simpleNav
        ? <PageHeader title="Crear" subtitle={subtitle ?? "Marcas que buscan creadores: publicidad y UGC pagados."} />
        : <PageHeader title="Marcas" subtitle={subtitle ?? "Ofertas de publicidad y UGC de marcas."} />}
      <CreateTabs active="ofertas" />
      <MarketNav active={active} extra={f.owner ? extra ?? { href: "/ofertas/moderar", label: "Moderar" } : undefined} />
    </>
  );
}
