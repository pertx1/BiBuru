import Link from "next/link";
import { ChevronRight, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { Odometer } from "@/components/ui/odometer";
import { ProgressRing } from "@/components/ui/progress-ring";
import { addMonths, startOfMonth } from "@/lib/dates";
import { getFinanceSummary, resolveChartMonths } from "@/lib/home/data";
import { monthForecast, monthProgress, ringPct } from "@/lib/home/greeting";
import { formatEUR } from "@/lib/money";
import { goalLike, listGoals } from "@/lib/tasks/data";
import { progressPct } from "@/lib/tasks/goals";
import { cn } from "@/lib/utils";
import { FinanceChartLazy } from "../charts/lazy";
import { businessOf, type WidgetProps } from "../types";

/** € sin decimales si son redondos (cifras grandes de la maqueta: «1.486 €»). */
const short = (c: number) => formatEUR(c).replace(/,00(?=\s*€)/, "");

/** Tarjeta fina del mes (pantallas-a/006): icono, etiqueta, cifra con rodillo y el total de siempre debajo. */
function Tile({ label, icon, value, sub }: { label: string; icon: React.ReactNode; value: number; sub: string }) {
  return (
    <div className="min-w-0 rounded-[22px] border border-border bg-surface p-4">
      <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted [&_svg]:size-4" >{icon}{label}</p>
      <p className="mt-1 truncate text-[1.6rem] font-semibold leading-tight tabular-nums tracking-[-0.035em] md:text-3xl"><Odometer value={short(value)} /></p>
      <p className="truncate text-xs text-muted tabular-nums">{sub}</p>
    </div>
  );
}

/**
 * Resumen financiero (pantallas-a/006 «anillo» + el resumen de siempre): el beneficio del mes en un anillo hacia el objetivo
 * de beneficio (o, si no hay, hacia lo del mes pasado), con días que quedan y previsión de cierre; ingresos y gastos del mes
 * con los totales de siempre; y el gráfico de los últimos meses. Mismas cifras que Estadísticas (`stats_*`).
 */
export async function FinanceSummaryWidget({ w, ctx }: WidgetProps) {
  const biz = businessOf(w, ctx);
  const { months, all } = await resolveChartMonths(w.settings.months, ctx.today, biz?.id);
  const [{ total, month, series, period }, goals] = await Promise.all([
    getFinanceSummary(ctx.today, months, biz?.id),
    listGoals({ status: "active" }).catch(() => []),
  ]);
  const title = all && months > 6 && series[0] ? `Desde ${new Date(`${series[0].month.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" })} (${months} meses)` : `Últimos ${months} meses`;

  // Objetivo del anillo: un objetivo activo de beneficio de este negocio (o de todos); si no hay, el mes pasado.
  const goal = goals.find((g) => g.auto_source === "profit" && (g.business_id ?? null) === (biz?.id ?? null));
  const prevKey = startOfMonth(addMonths(ctx.today, -1));
  const prevProfit = series.find((m) => m.month.slice(0, 10) === prevKey)?.profit ?? null;
  const { left } = monthProgress(ctx.today);
  const forecast = monthForecast(month.profit, ctx.today);
  let ring: { pct: number; value: number; caption: string };
  if (goal) {
    const p = progressPct(goalLike(goal), goal.live);
    ring = { pct: p.pct, value: p.value, caption: `de ${short(p.target)} de objetivo` };
  } else if (prevProfit && prevProfit > 0) {
    ring = { pct: ringPct(month.profit, prevProfit), value: month.profit, caption: `de ${short(prevProfit)} del mes pasado` };
  } else {
    ring = { pct: 0, value: month.profit, caption: "de beneficio este mes" };
  }
  const monthName = new Date(`${ctx.today}T12:00:00Z`).toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
  /** En el anillo, euros redondos (como en la maqueta); el valor exacto va en la etiqueta accesible y en Estadísticas. */
  const round = (c: number) => formatEUR(Math.round(c / 100) * 100).replace(/,00(?=\s*€)/, "");
  const statsHref = biz ? `/negocios/${biz.id}/estadisticas` : "/negocios";

  return (
    <section className="grid gap-3 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-4" aria-label={`Resumen financiero${biz ? ` de ${biz.name}` : ""}`}>
      {/* Anillo del mes. */}
      <Link href={goal ? `/objetivos/${goal.id}` : statsHref} className="press flex flex-col items-center gap-3 rounded-[26px] border border-border bg-surface p-5 md:row-span-2 md:justify-center">
        <div className="flex w-full items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted first-letter:uppercase">{monthName}{biz ? ` · ${biz.name}` : ""}</p>
            <h2 className="text-2xl font-semibold">Beneficio</h2>
          </div>
          <ChevronRight className="mt-1 size-5 shrink-0 text-muted" aria-hidden />
        </div>
        <ProgressRing pct={ring.pct} size={228} stroke={16} label={`Beneficio de ${monthName}: ${formatEUR(ring.value)}, ${Math.round(ring.pct)} % ${ring.caption}${goal ? ` (${goal.title})` : ""}`}>
          <span className={cn("text-[2.6rem] font-semibold leading-none tabular-nums tracking-[-0.04em]", ring.value < 0 && "text-bad")}><Odometer value={round(ring.value)} /></span>
          <span className="mt-1.5 max-w-40 text-[13px] leading-snug text-muted">{ring.caption}</span>
          <span className="mt-2 rounded-full bg-[color-mix(in_oklab,var(--good)_14%,transparent)] px-2.5 py-0.5 text-xs font-semibold text-good tabular-nums">
            {goal || (prevProfit ?? 0) > 0 ? `${Math.round(ring.pct).toLocaleString("es-ES")} % · ` : ""}{left === 0 ? "último día" : `quedan ${left} ${left === 1 ? "día" : "días"}`}
          </span>
        </ProgressRing>
        <p className="text-xs text-muted tabular-nums">Beneficio total: <span className={cn("font-semibold", total.profit >= 0 ? "text-good" : "text-bad")}>{formatEUR(total.profit)}</span></p>
      </Link>

      <div className="flex flex-col gap-3 md:gap-4">
        <div className="grid grid-cols-2 gap-3 md:gap-4">
          <Tile label="Ingresos" icon={<TrendingUp />} value={month.income} sub={`${formatEUR(total.income)} en total`} />
          <Tile label="Gastos" icon={<TrendingDown />} value={month.expense} sub={`${formatEUR(total.expense)} en total`} />
        </div>
        {forecast != null && (
          <Link href={statsHref} className="press flex min-h-14 items-center gap-3 rounded-[22px] border border-border bg-surface px-4 py-3">
            <Sparkles className="size-5 shrink-0 text-[var(--accent-text)]" aria-hidden />
            <span className="min-w-0 flex-1 text-[15px] leading-snug">Si sigues así, cierras el mes en <strong className={cn("font-semibold tabular-nums", forecast < 0 ? "text-bad" : "text-[var(--accent-text)]")}>{short(forecast)}</strong></span>
            <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
          </Link>
        )}
      </div>

      <div className="rounded-[22px] border border-border bg-surface p-4 sm:p-5">
        {/* El gráfico no es un enlace: tocarlo muestra el detalle del mes. Las estadísticas se abren desde el título. */}
        <Link href={statsHref} className="mb-3 flex min-h-11 md:min-h-9 items-center justify-between gap-2 font-semibold">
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
