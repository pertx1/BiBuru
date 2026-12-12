import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Scale } from "lucide-react";
import { getFinanceSummary, resolveChartMonths } from "@/lib/home/data";
import { formatEUR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { FinanceChartLazy } from "../charts/lazy";
import { businessOf, type WidgetProps } from "../types";

function Kpi({ label, value, month, icon, tone, valueClass }: { label: string; value: number; month: number; icon: React.ReactNode; tone: string; valueClass?: string }) {
  return (
    <div className="min-w-[78%] snap-start rounded-xl border border-border bg-surface p-4 sm:min-w-0">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-muted">{label}</p>
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", tone)} aria-hidden>{icon}</span>
      </div>
      <p className={cn("mt-1 text-[1.65rem] font-black tabular-nums tracking-[-0.03em]", valueClass)}>{formatEUR(value)}</p>
      <p className="mt-0.5 text-xs text-muted tabular-nums">{formatEUR(month)} este mes</p>
    </div>
  );
}

/** Resumen financiero: totales de siempre (con lo del mes debajo) y el área de ingresos/gastos de los últimos meses. */
export async function FinanceSummaryWidget({ w, ctx }: WidgetProps) {
  const biz = businessOf(w, ctx);
  const { months, all } = await resolveChartMonths(w.settings.months, ctx.today, biz?.id);
  const { total, month, series, period } = await getFinanceSummary(ctx.today, months, biz?.id);
  const title = all && months > 6 && series[0] ? `Desde ${new Date(`${series[0].month.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" })} (${months} meses)` : `Últimos ${months} meses`;
  return (
    <section className="flex flex-col gap-3" aria-label={`Resumen financiero${biz ? ` de ${biz.name}` : ""}`}>
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible [scrollbar-width:none]">
        <Kpi label="Ingresos totales" value={total.income} month={month.income} tone="bg-accent text-accent-foreground" icon={<ArrowUpRight className="size-5" />} />
        <Kpi label="Gastos totales" value={total.expense} month={month.expense} tone="bg-[var(--chart-expense)]/12 text-expense" icon={<ArrowDownRight className="size-5" />} />
        <Kpi label="Beneficio" value={total.profit} month={month.profit} tone="bg-nav text-[var(--accent)]" icon={<Scale className="size-5" />} valueClass={total.profit >= 0 ? "text-good" : "text-bad"} />
      </div>
      <div className="rounded-xl border border-border bg-surface p-4">
        {/* El gráfico no es un enlace: tocarlo muestra el detalle del mes. Las estadísticas se abren desde el título. */}
        <Link href={biz ? `/negocios/${biz.id}/estadisticas` : "/negocios"} className="mb-3 flex min-h-11 md:min-h-9 items-center justify-between gap-2 font-semibold">
          <span>{title}{biz ? ` · ${biz.name}` : ""}</span><ChevronRight className="size-4 text-muted" aria-hidden />
        </Link>
        <dl className="mb-3 grid grid-cols-3 gap-2 text-sm">
          <div><dt className="text-xs text-muted">Ingresos</dt><dd className="font-semibold tabular-nums text-income">{formatEUR(period.income)}</dd></div>
          <div><dt className="text-xs text-muted">Gastos</dt><dd className="font-semibold tabular-nums text-expense">{formatEUR(period.expense)}</dd></div>
          <div><dt className="text-xs text-muted">Beneficio</dt><dd className={cn("font-semibold tabular-nums", period.profit >= 0 ? "text-good" : "text-bad")}>{formatEUR(period.profit)}</dd></div>
        </dl>
        <FinanceChartLazy data={series} />
      </div>
    </section>
  );
}
