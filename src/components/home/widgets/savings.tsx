import Link from "next/link";
import { Coins, Wallet } from "lucide-react";
import { Odometer } from "@/components/ui/odometer";
import { getContext } from "@/lib/context";
import { nowLocal } from "@/lib/dates";
import { euros, widgetJar } from "@/lib/savings/calc";
import { loadSavings } from "@/lib/savings/service";
import { cn } from "@/lib/utils";

/** € sin decimales si son redondos: 1.234 € / 12,50 €. */
const short = (cents: number) => (cents % 100 === 0 ? euros(cents).replace(/,00(?=\s*€)/, "") : euros(cents));

/** Tarjeta de atrás de la cartera (pantallas-a/012): una franja con etiqueta y cifra; en escritorio, tarjeta entera. */
function Strip({ label, icon, value, sub, className, children }: { label: string; icon: React.ReactNode; value: string; sub: React.ReactNode; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("relative overflow-hidden rounded-[22px] border border-border bg-surface px-4 pb-7 pt-3 md:pb-3", className)}>
      <div className="flex items-center gap-2">
        <span className="flex size-5 shrink-0 items-center justify-center text-muted [&_svg]:size-4" aria-hidden>{icon}</span>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{label}</p>
        <p className="num shrink-0 text-base font-medium">{value}</p>
      </div>
      <p className="mt-0.5 truncate pl-7 text-xs text-muted tabular-nums">{sub}</p>
      {children}
    </div>
  );
}

/**
 * Ahorro como una cartera (pantallas-a/012): detrás asoman «Ahorro» y la hucha más próxima (con su barra); delante, la tarjeta
 * azul con lo Disponible (beneficio − ahorro). En escritorio, las de atrás van a la izquierda. Todo el widget abre /ahorro.
 */
export async function SavingsWidget() {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const today = nowLocal(new Date(), timezone).date;
  const data = await loadSavings({ db: supabase, workspaceId, userId, today });
  const jar = widgetJar(data.jars);
  const live = data.jars.filter((j) => j.status !== "archived").length;
  const perMonth = jar?.perMonth && !jar.late ? Math.ceil(jar.perMonth / 100) * 100 : null;
  return (
    <Link href="/ahorro" aria-label="Ahorro: abrir" className="press flex flex-col md:grid md:grid-cols-2 md:gap-4">
      <div className="flex flex-col md:gap-3">
        <Strip label="Ahorro" icon={<Coins />} value={short(data.totals.saved)} sub={`en ${live} ${live === 1 ? "hucha" : "huchas"}`} />
        {jar ? (
          <Strip className="-mt-5 md:mt-0" label={jar.name} icon={jar.emoji ?? "🐷"} value={short(jar.balance)}
            sub={jar.reached ? "¡Conseguida! 🎉" : <>de {short(jar.target_cents ?? 0)} · {Math.round(jar.pct)} %{perMonth ? <> · {short(perMonth)}/mes</> : null}</>}>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-fill" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(jar.pct)} aria-label={`${jar.name}: ${Math.round(jar.pct)} %`}>
              <span className={cn("anim-grow-x block h-full rounded-full", jar.reached ? "bg-[var(--good)]" : "bg-accent-strong")} style={{ width: `${jar.pct}%` }} />
            </span>
          </Strip>
        ) : (
          <Strip className="-mt-5 md:mt-0" label="Huchas" icon="🐷" value="—" sub="Crea una hucha" />
        )}
      </div>
      {/* Delante: la tarjeta azul, como la de Wallet. */}
      <div className="key-primary relative -mt-5 flex min-h-40 flex-col justify-between overflow-hidden rounded-[24px] p-5 md:mt-0">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-lg font-semibold"><Wallet className="size-5" aria-hidden />Disponible</p>
          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold">para apartar</span>
        </div>
        <div>
          <p className={cn("text-[2.6rem] font-semibold leading-none tabular-nums tracking-[-0.04em]", data.totals.available < 0 && "text-white/80")}><Odometer value={short(data.totals.available)} /></p>
          <p className="mt-1 text-sm text-white/90">beneficio − ahorro</p>
        </div>
      </div>
    </Link>
  );
}
