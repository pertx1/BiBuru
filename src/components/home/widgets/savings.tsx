import Link from "next/link";
import { Coins, Wallet } from "lucide-react";
import { getContext } from "@/lib/context";
import { nowLocal } from "@/lib/dates";
import { euros, widgetJar } from "@/lib/savings/calc";
import { loadSavings } from "@/lib/savings/service";
import { cn } from "@/lib/utils";

/** € sin decimales si son redondos o pasan de 1.000 € (en tres tarjetas en fila no caben): 14.094 € / 12,50 €. La cifra exacta, en /ahorro. */
const short = (cents: number) => (cents % 100 === 0 || Math.abs(cents) >= 100_000 ? euros(Math.round(cents / 100) * 100).replace(/,00(?=\s*€)/, "") : euros(cents));

/** Tarjeta como las del Resumen financiero (etiqueta, icono, cifra y una línea), pero más fina. */
function Card({ label, icon, tone, value, sub, valueClass, children, className }: { label: string; icon: React.ReactNode; tone: string; value: string; sub: React.ReactNode; valueClass?: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative min-w-0 overflow-hidden rounded-xl border border-border bg-surface px-3 py-2.5 sm:px-4 sm:py-3", className)}>
      <div className="flex items-start justify-between gap-1 sm:gap-1.5">
        <p className="truncate text-xs font-medium text-muted sm:text-sm">{label}</p>
        <span className={cn("hidden size-5 shrink-0 items-center justify-center text-xs text-muted sm:flex sm:text-sm [&_svg]:size-3.5 sm:[&_svg]:size-4", tone)} aria-hidden>{icon}</span>
      </div>
      <p className={cn("truncate text-lg font-semibold tabular-nums tracking-[-0.035em] sm:text-xl", valueClass)}>{value}</p>
      <p className="truncate text-[11px] text-muted tabular-nums sm:text-xs">{sub}</p>
      {children}
    </div>
  );
}

/** Ahorro: tres tarjetas finas en fila (Disponible, Ahorro y la hucha más próxima con su barra; en móvil sin el €/mes). Todo el widget abre /ahorro. */
export async function SavingsWidget() {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const today = nowLocal(new Date(), timezone).date;
  const data = await loadSavings({ db: supabase, workspaceId, userId, today });
  const jar = widgetJar(data.jars);
  const live = data.jars.filter((j) => j.status !== "archived").length;
  const perMonth = jar?.perMonth && !jar.late ? Math.ceil(jar.perMonth / 100) * 100 : null;
  return (
    <Link href="/ahorro" aria-label="Ahorro: abrir" className="grid grid-cols-3 gap-2 rounded-xl transition-opacity hover:opacity-90 sm:gap-3">
      <Card label="Disponible" icon={<Wallet className="size-4" />} tone="" value={short(data.totals.available)} valueClass={data.totals.available < 0 ? "text-bad" : undefined}
        sub={<><span className="sm:hidden">para apartar</span><span className="hidden sm:inline">beneficio − ahorro</span></>} />
      <Card label="Ahorro" icon={<Coins className="size-4" />} tone="" value={short(data.totals.saved)} sub={`en ${live} ${live === 1 ? "hucha" : "huchas"}`} />
      {jar ? (
        <Card label={jar.name} icon={jar.emoji ?? "🐷"} tone="bg-fill" value={short(jar.balance)}
          sub={jar.reached ? "¡Conseguida! 🎉" : <>de {short(jar.target_cents ?? 0)}{perMonth ? <span className="hidden sm:inline"> · {short(perMonth)}/mes</span> : null}</>}>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-fill" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(jar.pct)} aria-label={`${jar.name}: ${Math.round(jar.pct)} %`}>
            <span className={cn("block h-full", jar.reached ? "bg-[var(--good)]" : "bg-accent-strong")} style={{ width: `${jar.pct}%` }} />
          </span>
        </Card>
      ) : (
        <Card label="Huchas" icon="🐷" tone="bg-fill" value="—" sub="Crea una hucha" />
      )}
    </Link>
  );
}
