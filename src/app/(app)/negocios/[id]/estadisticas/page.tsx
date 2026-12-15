import { PeriodSelector } from "@/components/businesses/period-selector";
import { IncomesView } from "@/components/businesses/simple-lists";
import { StatsPanel } from "@/components/businesses/stats-panel";
import { ShareNumbers } from "@/components/ruta/share-numbers";
import { getBusiness, listIncomes } from "@/lib/data";
import { getFeatures } from "@/lib/features-server";
import { todayISO } from "@/lib/dates";
import { periodFromParams, type PeriodSearchParams } from "@/lib/period-params";

export const metadata = { title: "Estadísticas" };

/** Estadísticas del negocio («Compartir mis números» arriba, con las mismas cifras; no para el dueño) y, al final, los ingresos sueltos (antes en la pestaña Ingresos). */
export default async function EstadisticasPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<PeriodSearchParams> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { preset, period } = periodFromParams(sp);
  const [incomes, business, features] = await Promise.all([listIncomes(id), getBusiness(id), getFeatures()]);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PeriodSelector basePath={`/negocios/${id}/estadisticas`} preset={preset} from={period.from} to={period.to} />
        {features.ruta && <ShareNumbers businessId={id} businessName={business?.name ?? null} />}
      </div>
      <StatsPanel period={period} preset={preset} businessId={id} />
      <section id="ingresos" className="scroll-mt-20">
        <h2 className="mb-1 text-base font-semibold">Ingresos sueltos</h2>
        <p className="mb-3 text-sm text-muted">Lo que entra sin ser un pedido (subvenciones, ventas en mano…). Suman en el Resumen y en estas estadísticas.</p>
        <IncomesView businessId={id} incomes={incomes} today={todayISO()} />
      </section>
    </div>
  );
}
