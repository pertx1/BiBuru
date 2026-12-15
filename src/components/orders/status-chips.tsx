import Link from "next/link";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/schemas";
import { formatEUR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ORDER_ICON, ORDER_TONE, splitEuros, toneFill } from "./tone";

/** «pedidos sin hacer», «pedido enviado», «pedidos cancelados»: el estado concuerda con el número. */
function stateWord(status: string, n: number) {
  const w = (ORDER_STATUS_LABEL[status as OrderStatus] ?? status).toLowerCase();
  return n !== 1 && /(ado|ido)$/.test(w) ? `${w}s` : w;
}

/**
 * Cabecera de la lista (maqueta pedidos-v2/002): cuántos pedidos y por cuánto en grande y una
 * casilla por estado con su número que filtra (como en PROFITY). Un toque filtra; otro toque en el activo lo quita.
 * Se combinan con los demás filtros (los números ya cuentan con ellos).
 */
export function StatusChips({ counts, statuses, current, hrefFor, amountCents = null }: {
  counts: Record<string, number>; statuses: readonly OrderStatus[]; current: string | undefined; hrefFor: (status: string | null) => string;
  /** Importe de los pedidos que se ven (con los filtros), si se ha calculado. */
  amountCents?: number | null;
}) {
  const total = statuses.reduce((s, x) => s + (counts[x] ?? 0), 0);
  const shown = current ? counts[current] ?? 0 : total;
  const [eur, cents] = amountCents != null ? splitEuros(formatEUR(amountCents)) : ["", ""];
  return (
    <section aria-label="Pedidos por estado" className="flex flex-col gap-3">
      <Link href={hrefFor(null)} scroll={false} className="flex items-end gap-3 self-start rounded-2xl pr-2" aria-label={current ? "Ver todos los estados" : undefined}>
        <span className="font-display text-6xl leading-none tabular-nums tracking-[-0.04em] md:text-7xl">{shown}</span>
        <span className="pb-1 leading-tight">
          <span className="block text-sm text-muted">{shown === 1 ? "pedido" : "pedidos"}{current ? ` ${stateWord(current, shown)}` : ""}{amountCents != null ? " por" : ""}</span>
          {amountCents != null && <span className="block font-display text-2xl font-semibold tabular-nums tracking-[-0.03em]">{eur}<span className="text-lg">{cents}</span></span>}
        </span>
      </Link>
      <nav aria-label="Filtrar por estado" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-7 md:overflow-visible md:px-0">
        <Link href={hrefFor(null)} scroll={false} aria-current={!current ? "page" : undefined}
          className={cn("flex min-h-16 min-w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-2xl border px-2 py-2 text-center transition-transform active:scale-95",
            !current ? "key-primary border-transparent" : "border-border bg-surface")}>
          <span className="text-sm font-semibold">Todos</span>
        </Link>
        {statuses.map((s) => {
          const on = current === s;
          const Icon = ORDER_ICON[s];
          return (
            <Link key={s} href={hrefFor(on ? null : s)} scroll={false} aria-current={on ? "page" : undefined}
              className={cn("relative flex min-h-16 min-w-[4.75rem] shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border bg-surface px-2 py-2 text-center transition-transform active:scale-95",
                on ? "border-transparent ring-2" : "border-border")}
              style={on ? { backgroundColor: toneFill(s, 22), ["--tw-ring-color" as string]: ORDER_TONE[s] } : undefined}>
              <span className="absolute inset-x-3 top-0 h-[3px] rounded-b-full" style={{ backgroundColor: ORDER_TONE[s] }} aria-hidden />
              <span className="font-display text-xl font-semibold tabular-nums leading-none">{counts[s] ?? 0}</span>
              <span className="mt-1 flex items-center gap-1 whitespace-nowrap text-xs font-medium"><Icon className="size-3 text-muted" aria-hidden />{ORDER_STATUS_LABEL[s]}</span>
            </Link>
          );
        })}
      </nav>
    </section>
  );
}
