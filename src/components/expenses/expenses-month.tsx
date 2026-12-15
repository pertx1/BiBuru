import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatEUR } from "@/lib/money";
import { splitEuros } from "@/components/orders/tone";

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const monthName = (iso: string) => `${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;

/** Tonos de la barra de categorías (de la más grande a la más pequeña), como en la maqueta pantallas-a/036. */
export const CATEGORY_TONES = ["#1951fc", "#3781fc", "#5ac8fa", "#9aa8ff", "#7dd3c0", "#c4b5fd", "#93c5fd", "#cbd5e1"];

/**
 * Cabecera de Gastos (pantallas-a/036): el gasto del mes en grande (el de `stats_totals`, con comisiones y repartos,
 * igual que Estadísticas), flechas de mes (ponen los filtros «desde/hasta» de ese mes) y la barra por categorías.
 */
export function ExpensesMonth({ month, totalCents, categories, prevHref, nextHref }: {
  month: string; totalCents: number; categories: { label: string; amount: number }[]; prevHref: string; nextHref: string | null;
}) {
  const sum = categories.reduce((s, c) => s + Math.max(c.amount, 0), 0);
  const [eur, cents] = splitEuros(formatEUR(totalCents));
  const arrow = "flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface transition-transform active:scale-95";
  return (
    <section className="ped-rise flex flex-col gap-4 rounded-3xl border border-border bg-surface p-4" aria-label={`Gastos de ${monthName(month)}`}>
      <div className="flex items-center gap-2">
        <Link href={prevHref} scroll={false} className={arrow} aria-label="Mes anterior"><ChevronLeft className="size-5" aria-hidden /></Link>
        <div className="min-w-0 flex-1 text-center">
          <p className="text-sm text-muted">{monthName(month)}</p>
          <p className="font-display text-4xl font-semibold tabular-nums tracking-[-0.04em]">{eur}<span className="text-2xl">{cents}</span></p>
        </div>
        {nextHref ? <Link href={nextHref} scroll={false} className={arrow} aria-label="Mes siguiente"><ChevronRight className="size-5" aria-hidden /></Link> : <span className="size-11 shrink-0" aria-hidden />}
      </div>
      {sum > 0 ? (
        <>
          <div className="flex h-3 w-full gap-1" aria-hidden>
            {categories.map((c, i) => c.amount > 0 && <span key={c.label} className="ped-split-seg h-full rounded-full" style={{ flexGrow: c.amount, backgroundColor: CATEGORY_TONES[i % CATEGORY_TONES.length], ["--i" as string]: i }} />)}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
            {categories.map((c, i) => c.amount > 0 && (
              <li key={c.label} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ backgroundColor: CATEGORY_TONES[i % CATEGORY_TONES.length] }} aria-hidden />{c.label} <span className="tabular-nums text-muted">{Math.round((c.amount / sum) * 100)} %</span></li>
            ))}
          </ul>
        </>
      ) : <p className="text-center text-sm text-muted">Sin gastos este mes.</p>}
    </section>
  );
}
