import Link from "next/link";
import { PiggyBank, Wallet } from "lucide-react";
import { getContext } from "@/lib/context";
import { nowLocal } from "@/lib/dates";
import { euros, widgetJar } from "@/lib/savings/calc";
import { loadSavings } from "@/lib/savings/service";
import { cn } from "@/lib/utils";

/** € sin decimales si son redondos: 1.234 € / 12,50 €. */
const short = (cents: number) => (cents % 100 === 0 ? euros(cents).replace(/,00(?=\s*€)/, "") : euros(cents));

/** Tarjeta como las del Resumen financiero (etiqueta, icono en su cuadro, cifra y una línea), pero más fina. */
function Card({ label, icon, tone, value, sub, valueClass, children }: { label: string; icon: React.ReactNode; tone: string; value: string; sub: React.ReactNode; valueClass?: string; children?: React.ReactNode }) {
  return (
    <div className="relative min-w-0 overflow-hidden rounded-xl border border-border bg-surface px-2.5 py-2.5 sm:px-4 sm:py-3">
      <div className="flex items-start justify-between gap-1 sm:gap-1.5">
        <p className="truncate text-xs text-muted sm:text-sm">{label}</p>
        <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-md text-xs sm:size-7 sm:rounded-lg sm:text-sm [&_svg]:size-3.5 sm:[&_svg]:size-4", tone)} aria-hidden>{icon}</span>
      </div>
      <p className={cn("truncate text-lg font-bold tabular-nums tracking-tight sm:text-xl", valueClass)}>{value}</p>
      <p className="truncate text-[11px] text-muted tabular-nums sm:text-xs">{sub}</p>
      {children}
    </div>
  );
}

/** Ahorro: tres tarjetas finas (Disponible, Ahorro y la hucha más próxima con su barra). Todo el widget abre /ahorro. */
export async function SavingsWidget() {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const today = nowLocal(new Date(), timezone).date;
  const data = await loadSavings({ db: supabase, workspaceId, userId, today });
  const jar = widgetJar(data.jars);
  const live = data.jars.filter((j) => j.status !== "archived").length;
  const perMonth = jar?.perMonth && !jar.late ? Math.ceil(jar.perMonth / 100) * 100 : null;
  return (
    <Link href="/ahorro" aria-label="Ahorro: abrir" className="grid grid-cols-3 gap-2 rounded-xl transition-opacity hover:opacity-90 sm:gap-3">
      <Card label="Disponible" icon={<Wallet className="size-4" />} tone="bg-green-500/15 text-good" value={short(data.totals.available)} valueClass={data.totals.available < 0 ? "text-bad" : undefined}
        sub={<><span className="sm:hidden">para gastar</span><span className="hidden sm:inline">beneficio − ahorro</span></>} />
      <Card label="Ahorro" icon={<PiggyBank className="size-4" />} tone="bg-pink-500/15 text-pink-500" value={short(data.totals.saved)} sub={`en ${live} ${live === 1 ? "hucha" : "huchas"}`} />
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
