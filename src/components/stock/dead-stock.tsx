import { Hourglass } from "lucide-react";
import Link from "next/link";
import { formatEUR } from "@/lib/money";
import { DEAD_WINDOWS, idleLabel, type DeadSummary } from "@/lib/stock/dead";
import { GROUP_LABEL } from "@/lib/stock/shortage";
import { cn } from "@/lib/utils";
import { CostEditor } from "./cost-editor";

/**
 * «Sin moverse»: artículos con existencias que no han salido en 30 / 60 / 90 días (periodo en la URL, `?parado=`),
 * con unidades, valor inmovilizado y una sugerencia por artículo. Total inmovilizado arriba.
 */
export function DeadStockPanel({ businessId, summary, hrefFor }: { businessId: string; summary: DeadSummary; hrefFor: (days: number) => string }) {
  const { lines, days } = summary;
  return (
    <section id="sin-moverse" aria-labelledby="sin-moverse-title" className="flex scroll-mt-20 flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="sin-moverse-title" className="flex items-center gap-2 font-display text-lg"><Hourglass className="size-4 text-muted" aria-hidden /> Sin moverse</h2>
        <nav aria-label="Días sin salir" className="flex gap-1.5">
          {DEAD_WINDOWS.map((d) => (
            <Link key={d} href={hrefFor(d)} scroll={false} aria-current={d === days ? "page" : undefined}
              className={cn("flex min-h-11 items-center rounded-full border border-border bg-surface px-3.5 text-sm md:min-h-9", d === days && "border-accent bg-accent text-accent-foreground")}>
              {d} días
            </Link>
          ))}
        </nav>
      </header>

      {lines.length === 0 ? (
        <p className="text-sm text-muted">Nada parado: todo lo que tienes ha salido en los últimos {days} días. 🎉</p>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <p className="font-display text-[2.25rem] leading-none tabular-nums tracking-[-0.035em]">{formatEUR(summary.valueCents)}</p>
            <p className="text-sm text-muted">
              inmovilizado en {summary.units} {summary.units === 1 ? "unidad" : "unidades"} · {lines.length} {lines.length === 1 ? "artículo" : "artículos"}
              {summary.unpriced > 0 && ` · ${summary.unpriced} sin coste (no suman)`}
            </p>
          </div>
          <ul className="flex flex-col divide-y divide-border">
            {lines.map((l) => (
              <li key={l.key} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{l.label}</p>
                  <p className="text-xs text-muted">{GROUP_LABEL[l.group]} · {idleLabel(l)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="stk-cell stk-low num rounded-full px-2.5 py-0.5 text-sm font-semibold">{l.quantity} u.</span>
                  <span className="num text-sm font-semibold">{l.valueCents == null ? "—" : formatEUR(l.valueCents)}</span>
                  <CostEditor businessId={businessId} itemKey={l.key} label={l.label} cost={l.unitCost} fromProduct={l.unitCostCents == null && l.unitCost != null} />
                  <span title={l.suggestion.hint} className="rounded-full border border-accent/40 px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">{l.suggestion.label}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
