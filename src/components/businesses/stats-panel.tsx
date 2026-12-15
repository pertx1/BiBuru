import { ArrowDownRight, ArrowUpRight, AtSign, Globe, ShoppingBag, Store } from "lucide-react";
import { cn, plural } from "@/lib/utils";
import { BarList } from "@/components/ui/bar-list";
import { getChannelStats } from "@/lib/orders/data";
import type { ChannelStat } from "@/lib/orders/channels";
import {
  getExpensesByCategory, getMonthlySeries, getTopProducts, getTotalsWithPrevious,
} from "@/lib/data";
import { PERIOD_LABELS, addMonths, formatDate, previousPeriod, type Period, type PeriodPreset } from "@/lib/dates";
import { formatEUR, marginPct, variationPct } from "@/lib/money";
import { MonthlyChartLazy, YearCompareChartLazy } from "./monthly-chart-lazy";

function Card({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h3 className="mb-3 flex items-baseline justify-between gap-2 text-sm font-semibold">{title}{aside && <span className="text-xs font-normal text-muted">{aside}</span>}</h3>
      {children}
    </section>
  );
}

/** Cifra grande con su variación (pantallas-a/043): los euros enteros grandes y los céntimos pequeños. */
function Kpi({ label, value, variation, goodWhenUp = true, sub }: { label: string; value: string; variation?: number | null; goodWhenUp?: boolean; sub?: string }) {
  const good = variation == null || variation === 0 ? null : (variation > 0) === goodWhenUp;
  const i = value.endsWith("€") ? value.indexOf(",") : -1;
  return (
    <div className="ped-rise rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-1 font-display text-[1.75rem] font-semibold leading-tight tabular-nums tracking-[-0.035em] sm:text-[2rem]">{i < 0 ? value : <>{value.slice(0, i)}<span className="text-lg">{value.slice(i)}</span></>}</p>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
        {variation != null && variation !== 0 && (
          <span className={cn("inline-flex items-center gap-0.5 font-semibold tabular-nums", good ? "text-good" : "text-bad")}>
            {variation > 0 ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
            {variation > 0 ? "+" : "−"}{Math.abs(variation).toLocaleString("es-ES")} %
          </span>
        )}
        {sub && <span className="text-muted">{sub}</span>}
      </div>
    </div>
  );
}

const channelIcon = (name: string) => { const n = name.toLowerCase(); return n.includes("web") || n.includes("tienda online") ? Globe : n.includes("insta") || n.includes("tiktok") || n.includes("@") ? AtSign : n.includes("mercad") || n.includes("tienda") || n.includes("feria") ? Store : ShoppingBag; };
const marginClass = (m: number | null) => m == null ? "bg-fill text-muted" : m >= 60 ? "bg-good/10 text-good" : m >= 40 ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" : "bg-bad/10 text-bad";

/** «¿Dónde ganas más?» (pantallas-a/042): por canal, ventas y coste en barras, margen y beneficio de los pedidos. */
function Channels({ rows }: { rows: ChannelStat[] }) {
  const max = Math.max(...rows.map((r) => r.salesCents), 1);
  return (
    <section className="flex flex-col gap-2" aria-labelledby="canales-t">
      <h3 id="canales-t" className="font-display text-xl">¿Dónde ganas <span className="text-[var(--accent-text)]">más</span>?</h3>
      <ul className="grid gap-2 md:grid-cols-2">
        {rows.slice(0, 8).map((r) => {
          const Icon = channelIcon(r.channel);
          return (
            <li key={r.channel} className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
              <p className="flex items-center gap-2 font-semibold"><Icon className="size-4 text-muted" aria-hidden /><span className="min-w-0 flex-1 truncate">{r.channel}</span>
                <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold", marginClass(r.marginPct))}>{r.marginPct == null ? "Sin ventas" : `Margen ${r.marginPct.toLocaleString("es-ES")} %`}</span></p>
              <div className="flex flex-col gap-1.5" aria-hidden>
                <span className="h-2.5 w-full overflow-hidden rounded-full bg-fill"><span className="block h-full rounded-full bg-[var(--chart-profit)]" style={{ width: `${(r.salesCents / max) * 100}%` }} /></span>
                <span className="h-2.5 w-full overflow-hidden rounded-full bg-fill"><span className="block h-full rounded-full bg-[#ff6b81]" style={{ width: `${(Math.max(r.costCents, 0) / max) * 100}%` }} /></span>
              </div>
              <p className="flex flex-wrap justify-between gap-x-3 text-sm text-muted">
                <span>Ventas <span className="tabular-nums text-foreground">{formatEUR(r.salesCents)}</span> · {plural(r.orders, "pedido", "pedidos")}</span>
                <span>Beneficio <span className={cn("font-semibold tabular-nums", r.profitCents >= 0 ? "text-foreground" : "text-bad")}>{formatEUR(r.profitCents)}</span></span>
              </p>
            </li>
          );
        })}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-[var(--chart-profit)]" aria-hidden />Ventas</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#ff6b81]" aria-hidden />Coste de lo vendido y comisión</span>
        <span>Sin gastos generales: es lo que deja cada pedido.</span>
      </p>
    </section>
  );
}

/** Cifras, comparación con el periodo anterior y rankings de un negocio (o de todos). */
export async function StatsPanel({ period, preset, businessId }: { period: Period; preset: PeriodPreset; businessId?: string }) {
  const yearAgo = { from: addMonths(period.from, -12), to: addMonths(period.to, -12) };
  const [totals, monthly, products, sizes, colors, categories, monthlyBefore, channels] = await Promise.all([
    getTotalsWithPrevious(period, businessId),
    getMonthlySeries(period, businessId),
    getTopProducts(period, "product", businessId),
    getTopProducts(period, "size", businessId),
    getTopProducts(period, "color", businessId),
    getExpensesByCategory(period, businessId),
    getMonthlySeries(yearAgo, businessId).catch(() => []),
    getChannelStats(period, businessId).catch(() => []),
  ]);
  const { current: c, previous: p } = totals;
  const prev = previousPeriod(period);
  const margin = marginPct(c.profit, c.income);
  const prevMargin = marginPct(p.profit, p.income);
  // Beneficio mes a mes frente al mismo mes un año antes (pantallas-a/043).
  const before = new Map(monthlyBefore.map((m) => [m.month.slice(0, 7), m.profit]));
  const yearRows = monthly.map((m) => ({ month: m.month, now: m.profit, before: before.get(addMonths(m.month.slice(0, 7) + "-01", -12).slice(0, 7)) ?? null }));
  const sameYear = period.from.slice(0, 4) === period.to.slice(0, 4);
  const labels: [string, string] = sameYear ? [period.from.slice(0, 4), String(+period.from.slice(0, 4) - 1)] : ["Este periodo", "Un año antes"];

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        {PERIOD_LABELS[preset]}: {formatDate(period.from)} – {formatDate(period.to)} · comparado con {formatDate(prev.from)} – {formatDate(prev.to)}
      </p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Ingresos" value={formatEUR(c.income)} variation={variationPct(c.income, p.income)} sub={plural(c.orders, "pedido", "pedidos")} />
        <Kpi label="Gastos" value={formatEUR(c.expense)} variation={variationPct(c.expense, p.expense)} goodWhenUp={false} />
        <Kpi label="Beneficio" value={formatEUR(c.profit)} variation={variationPct(c.profit, p.profit)} />
        <Kpi
          label="Margen" value={margin === null ? "—" : `${margin.toLocaleString("es-ES")} %`}
          sub={prevMargin === null ? undefined : `antes ${prevMargin.toLocaleString("es-ES")} %`}
        />
      </div>
      <Card title="Ingresos, gastos y beneficio por mes"><MonthlyChartLazy data={monthly} /></Card>
      {channels.length > 0 && <Channels rows={channels} />}
      {/* 043 sin competir con el gráfico de arriba: el beneficio frente al año anterior se abre al pedirlo. */}
      {yearRows.length > 0 && (
        <details className="group rounded-2xl border border-border bg-surface">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-semibold">
            Beneficio frente al año anterior <span className="text-xs font-normal text-muted">{labels[0]} y {labels[1]}</span>
          </summary>
          <div className="px-4 pb-4"><YearCompareChartLazy data={yearRows} labels={labels} /></div>
        </details>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Productos más vendidos (unidades)">
          <BarList rows={products.map((r) => ({ label: r.label, value: r.units, sub: formatEUR(r.revenue) }))} format={(v) => `${v} uds`} />
        </Card>
        <Card title="Gastos por categoría">
          <BarList rows={categories.map((r) => ({ label: r.label, value: r.amount, color: r.color }))} format={formatEUR} />
        </Card>
        {/* Solo si aportan algo: sin tallas, «Producto y talla» repetía la lista de productos; sin colores, era una tarjeta vacía. */}
        {sizes.some((r) => !products.some((p) => p.label === r.label)) && (
          <Card title="Producto y talla">
            <BarList rows={sizes.map((r) => ({ label: r.label, value: r.units }))} format={(v) => `${v} uds`} />
          </Card>
        )}
        {colors.length > 0 && (
          <Card title="Colores">
            <BarList rows={colors.map((r) => ({ label: r.label, value: r.units }))} format={(v) => `${v} uds`} />
          </Card>
        )}
      </div>
    </div>
  );
}
