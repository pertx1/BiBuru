import Link from "next/link";
import { getContext } from "@/lib/context";
import { nowLocal } from "@/lib/dates";
import { euros, widgetJar } from "@/lib/savings/calc";
import { loadSavings } from "@/lib/savings/service";
import { cn } from "@/lib/utils";
import type { WidgetProps } from "../types";

/** € sin decimales si son redondos (cabe en el widget pequeño): 1.234 € / 12,50 €. */
const short = (cents: number) => (cents % 100 === 0 ? euros(cents).replace(/,00(?=\s*€)/, "") : euros(cents));

/** Ahorro: disponible, ahorrado y la hucha activa más próxima. Toda la tarjeta abre /ahorro. */
export async function SavingsWidget({ w }: WidgetProps) {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const today = nowLocal(new Date(), timezone).date;
  const data = await loadSavings({ db: supabase, workspaceId, userId, today });
  const jar = widgetJar(data.jars);
  const small = w.size === "s";
  return (
    <Link href="/ahorro" aria-label="Abrir Ahorro" className="flex h-full min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 transition-colors hover:bg-fill/40">
      <h2 className="text-[13px] font-medium text-muted">Ahorro</h2>
      {!data.totals.hasOpening && <p className="text-xs text-accent">Pon tu saldo inicial →</p>}
      <div className={cn("grid gap-3", small ? "grid-cols-1" : "grid-cols-2")}>
        <div className="min-w-0">
          <p className="text-xs text-muted">💶 Disponible</p>
          <p className={cn("truncate text-xl font-bold tabular-nums", data.totals.available < 0 && "text-bad")}>{short(data.totals.available)}</p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted">🐷 Ahorro</p>
          <p className="truncate text-xl font-bold tabular-nums">{short(data.totals.saved)}</p>
        </div>
      </div>
      {jar && (
        <div className="mt-auto min-w-0">
          <p className="text-sm">
            <span className="font-medium">{jar.emoji ? `${jar.emoji} ` : ""}{jar.name}</span>
            <span className="tabular-nums text-muted"> · {short(jar.balance).replace(/\s*€$/, "")}/{short(jar.target_cents)}</span>
          </p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-fill" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(jar.pct)} aria-label={`${jar.name}: ${Math.round(jar.pct)} %`}>
            <div className={cn("h-full rounded-full", jar.reached ? "bg-[var(--good)]" : "bg-accent")} style={{ width: `${Math.max(jar.pct > 0 ? 3 : 0, jar.pct)}%` }} />
          </div>
          <p className="mt-1 text-xs tabular-nums text-muted">
            {jar.reached ? "¡Conseguida! 🎉" : `faltan ${short(jar.remaining)}${jar.perMonth && !jar.late ? ` · ~${short(Math.ceil(jar.perMonth / 100) * 100)}/mes` : ""}`}
          </p>
        </div>
      )}
    </Link>
  );
}
