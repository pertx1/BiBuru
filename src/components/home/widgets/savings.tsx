import Link from "next/link";
import { getContext } from "@/lib/context";
import { nowLocal } from "@/lib/dates";
import { euros, widgetJar } from "@/lib/savings/calc";
import { loadSavings } from "@/lib/savings/service";
import { cn } from "@/lib/utils";

/** € sin decimales si son redondos: 1.234 € / 12,50 €. */
const short = (cents: number) => (cents % 100 === 0 ? euros(cents).replace(/,00(?=\s*€)/, "") : euros(cents));

/**
 * Ahorro: una línea fina de lado a lado (a petición). 💶 disponible · 🐷 ahorrado · la hucha activa más próxima,
 * con su progreso como raya en el borde de abajo. Toda la franja abre /ahorro.
 */
export async function SavingsWidget() {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const today = nowLocal(new Date(), timezone).date;
  const data = await loadSavings({ db: supabase, workspaceId, userId, today });
  const jar = widgetJar(data.jars);
  const perMonth = jar?.perMonth && !jar.late ? Math.ceil(jar.perMonth / 100) * 100 : null;
  return (
    <Link href="/ahorro" className="relative flex min-h-11 min-w-0 items-center gap-2.5 overflow-hidden sm:gap-3 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm tabular-nums transition-colors hover:bg-fill/40">
      <span className="sr-only">Ahorro: </span>
      <span className="shrink-0"><span aria-hidden>💶 </span><span className="sr-only">Disponible </span><strong className={cn(data.totals.available < 0 && "text-bad")}>{short(data.totals.available)}</strong></span>
      <span className="shrink-0"><span aria-hidden>🐷 </span><span className="sr-only">Ahorro </span><strong>{short(data.totals.saved)}</strong></span>
      {!data.totals.hasOpening ? (
        <span className="min-w-0 flex-1 truncate text-right text-xs text-accent">Pon tu saldo inicial →</span>
      ) : jar ? (
        <span data-jar className="min-w-0 flex-1 truncate text-right text-[13px] text-muted sm:text-sm">
          <span aria-hidden>{jar.emoji ?? "🐷"} </span><span className="hidden text-foreground sm:inline">{jar.name} · </span><span className="sr-only sm:hidden">{jar.name} </span>
          {short(jar.balance).replace(/\s*€$/, "")}/{short(jar.target_cents)}
          {jar.reached ? " · 🎉" : <><span className="hidden sm:inline"> · faltan {short(jar.remaining)}</span>{perMonth ? ` · ${short(perMonth)}/mes` : ""}</>}
        </span>
      ) : <span className="flex-1" />}
      {jar && (
        <span className="absolute inset-x-0 bottom-0 h-[3px] bg-fill" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(jar.pct)} aria-label={`${jar.name}: ${Math.round(jar.pct)} %`}>
          <span className={cn("block h-full", jar.reached ? "bg-[var(--good)]" : "bg-accent")} style={{ width: `${jar.pct}%` }} />
        </span>
      )}
    </Link>
  );
}
