import Link from "next/link";
import { BrandRemindButton } from "@/components/creator/brand-remind";
import { brandDebts, type DealStatus } from "@/lib/collabs/status";
import { listDueDeals } from "@/lib/creator/data";
import { formatEUR } from "@/lib/money";
import { BigNum, WidgetCard } from "../widget-card";
import type { WidgetProps } from "../types";

/** «Colaboraciones por cobrar»: lo que deben las marcas por lo ya entregado o facturado, las atrasadas y recordar el pago. */
export async function CollabsDueWidget({ w, ctx }: WidgetProps) {
  const deals = await listDueDeals();
  const r = brandDebts(deals.map((d) => ({ ...d, status: d.status as DealStatus })), ctx.today);
  const href = "/redes?vista=colaboraciones";
  const rows = r.items.slice(0, w.size === "l" ? 6 : 3);
  return (
    <WidgetCard title="Colaboraciones por cobrar" href={href}>
      <BigNum value={formatEUR(r.total).replace(/,00(?=\s*€)/, "")} className={r.total > 0 ? "text-bad" : undefined} />
      <p className="mt-1 text-xs text-muted">
        {r.count === 0 ? "Ninguna marca te debe nada." : `${r.count} ${r.count === 1 ? "marca" : "marcas"}${r.overdue ? ` · ${r.overdue} ${r.overdue === 1 ? "atrasada" : "atrasadas"}` : ""}`}
      </p>
      {w.size !== "s" && rows.length > 0 && (
        <ul className="mt-2 flex flex-col divide-y divide-border">
          {rows.map(({ deal, dueCents, overdueDays }) => (
            <li key={deal.id} className="flex items-center gap-1">
              <Link href={href} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{deal.brand}</span>
                {overdueDays != null && <span className="shrink-0 text-xs text-bad">{overdueDays} d</span>}
                <span className="w-20 shrink-0 text-right tabular-nums">{formatEUR(dueCents)}</span>
              </Link>
              <BrandRemindButton compact deal={deal} />
            </li>
          ))}
        </ul>
      )}
    </WidgetCard>
  );
}
