"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BellRing, Check, ChevronRight, Clock3, Wallet } from "lucide-react";
import Image from "next/image";
import { createDebtTask, reviewOldOrders } from "@/app/(app)/negocios/payments-actions";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/dates";
import { formatEUR } from "@/lib/money";
import { AGING_LABEL, agingBucket, type AgingBucket, type Debtor } from "@/lib/orders/payments";
import { Ring } from "./ring";
import { initials, splitEuros } from "./tone";
import { RemindPaymentButton } from "./remind-payment";

const CollectionsChart = dynamic(() => import("./collections-chart"), { ssr: false, loading: () => <div className="skeleton h-60 w-full" aria-hidden /> });

const days = (n: number) => (n === 0 ? "hoy" : n === 1 ? "hace 1 día" : `hace ${n} días`);

export const AGING_TONE: Record<AgingBucket, string> = { "0-7": "#5c9bff", "8-30": "#f5b335", "30+": "#ff6b81" };

/**
 * Fila «Me deben» sobre la lista: el total pendiente, nº de pedidos y la deuda más vieja; lleva a «Quién me debe»
 * (donde está el anillo por antigüedad, pedidos-v2/016). Una sola línea para no competir con la cabecera de pedidos.
 */
export function OwedSummary({ totalCents, count, oldestDays, href }: { totalCents: number; count: number; oldestDays: number; href: string }) {
  return (
    <Link href={href} scroll={false} data-tour="debts" className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-2 transition-colors hover:bg-surface-2">
      {totalCents === 0 ? <Check className="size-5 shrink-0 text-good" aria-hidden /> : <Wallet className="size-5 shrink-0 text-muted" aria-hidden />}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">Me deben <span className={`num font-semibold ${totalCents > 0 ? "text-bad" : "text-good"}`}>{formatEUR(totalCents)}</span></span>
        <span className="block truncate text-xs text-muted">{count === 0 ? "Nada pendiente de cobro" : `${count} ${count === 1 ? "pedido" : "pedidos"} · desde ${days(oldestDays)}`}</span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[var(--accent-text)]">Quién <span className="hidden sm:inline">me debe</span><ChevronRight className="size-4" aria-hidden /></span>
    </Link>
  );
}

/** Aviso de pedidos anteriores a los cobros, con la acción en bloque. */
export function UnreviewedBanner({ businessId, count }: { businessId: string; count: number }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  const run = (mode: "paid" | "pending") => {
    const msg = mode === "paid"
      ? `Se registrará un cobro con la fecha de cada pedido por lo que falte en ${count} pedidos. ¿Seguro?`
      : `Los ${count} pedidos pasarán a contar como pendientes de cobro. ¿Seguro?`;
    if (!confirm(msg)) return;
    start(async () => {
      const r = await reviewOldOrders(businessId, mode);
      toast({ message: r.ok ? `${r.count ?? 0} pedidos revisados` : r.error });
      router.refresh();
    });
  };
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface px-4 py-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2"><Clock3 className="size-4 shrink-0 text-muted" aria-hidden /><span><strong>{count} {count === 1 ? "pedido" : "pedidos"} sin revisar</strong> <span className="text-muted">· no cuentan como deuda</span></span></p>
        <button type="button" onClick={() => setOpen((x) => !x)} aria-expanded={open} className="min-h-11 shrink-0 px-2 text-sm font-semibold text-[var(--accent-text)]">{open ? "Cerrar" : "Revisar"}</button>
      </div>
      {open && (
        <>
          <p className="text-muted">Son pedidos de antes de apuntar cobros. Revísalos uno a uno o márcalos todos de golpe:</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" disabled={busy} onClick={() => run("paid")}>Todos están cobrados</Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => run("pending")}>Todos están sin cobrar</Button>
            <Link href="?pago=unreviewed" className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-[var(--accent-text)]">Ver cuáles son</Link>
          </div>
        </>
      )}
    </div>
  );
}

/** Vista «Quién me debe»: por cliente, de mayor a menor, con gráficos, «Recordar pago» y «Crear tarea para reclamar». */
export function DebtsView({ businessId, debtors, aging, collections, businessName, paymentNote }: {
  businessId: string; debtors: Debtor[]; aging: Record<AgingBucket, number>; collections: { month: string; collected: number; pending: number }[];
  businessName?: string | null; paymentNote?: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  const [done, setDone] = useState<Record<string, string>>({});
  const reclaim = (d: Debtor) => start(async () => {
    const r = await createDebtTask({ businessId, customer: d.customer, dueCents: d.dueCents, orders: d.orders.length });
    if (r.ok) { setDone((x) => ({ ...x, [d.key]: r.href ?? "/tareas" })); toast({ message: "Tarea creada para hoy" }); router.refresh(); }
    else toast({ message: r.error });
  });
  const total = debtors.reduce((t, d) => t + d.dueCents, 0);
  const [eur, cents] = splitEuros(formatEUR(total));
  const buckets = Object.keys(AGING_LABEL) as AgingBucket[];
  const chart = (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h2 className="mb-2 text-sm font-semibold">Cobrado y pendiente por mes</h2>
      <CollectionsChart data={collections} />
    </section>
  );
  if (debtors.length === 0) {
    // Maqueta pedidos-v2/030: anillo verde completo con Buru dentro.
    return (
      <div className="flex flex-col gap-4">
        <section className="ped-rise flex flex-col items-center gap-3 rounded-3xl border border-border bg-surface px-4 py-8 text-center">
          <Ring size={196} stroke={14} empty="var(--good)" segments={[]} label="Todo cobrado">
            <Image src="/brand/buru-128.webp" alt="" width={112} height={112} className="ped-buru size-28" />
          </Ring>
          <h2 className="font-display text-2xl">Nadie te debe <span className="text-good">nada</span></h2>
          <p className="max-w-xs text-sm text-muted">Todos los pedidos revisados están cobrados. Cuando falte un cobro, aparecerá aquí con quién y desde cuándo.</p>
        </section>
        {chart}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="ped-rise flex flex-col items-center gap-4 rounded-3xl border border-border bg-surface p-5" aria-labelledby="debe-title">
          <h2 id="debe-title" className="self-start font-display text-2xl">¿Quién me <span className="text-[var(--accent-text)]">debe</span>?</h2>
          <Ring size={208} stroke={18} segments={buckets.map((b) => ({ value: aging[b], color: AGING_TONE[b] }))} label={`Me deben ${formatEUR(total)}, por antigüedad`}>
            <span className="font-display text-4xl font-semibold tabular-nums tracking-[-0.04em]">{eur}<span className="text-2xl">{cents}</span></span>
            <span className="text-sm text-muted">{debtors.length} {debtors.length === 1 ? "persona" : "personas"}</span>
          </Ring>
          <dl className="grid w-full grid-cols-3 gap-2 text-center">
            {buckets.map((b) => (
              <div key={b}>
                <dt className="flex items-center justify-center gap-1.5 text-xs text-muted"><span className="size-2 rounded-full" style={{ backgroundColor: AGING_TONE[b] }} aria-hidden />{AGING_LABEL[b]}</dt>
                <dd className="num mt-0.5 text-base font-semibold">{formatEUR(aging[b])}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="hidden md:block">{chart}</div>
      </div>
      <section aria-labelledby="debe-lista">
        <h2 id="debe-lista" className="mb-2 text-sm font-semibold">Por persona <span className="font-normal text-muted">· de quien más debe a quien menos</span></h2>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {debtors.map((d) => (
            <li key={d.key} className="flex flex-col gap-2 p-4 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-fill text-sm font-semibold" aria-hidden>{initials(d.customer)}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline justify-between gap-3"><span className="truncate font-medium">{d.customer}</span><span className="num shrink-0 text-base font-semibold text-bad">{formatEUR(d.dueCents)}</span></p>
                  <p className="flex items-center gap-1.5 text-xs text-muted"><span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: AGING_TONE[agingBucket(d.oldestDays)] }} aria-hidden />{d.orders.length} {d.orders.length === 1 ? "pedido" : "pedidos"} · el más antiguo {days(d.oldestDays)}</p>
                  {/* Cada pedido, una cápsula que abre su detalle (antes eran enlaces sueltos con huecos de 44 px entre filas). */}
                  <p className="mt-1 flex flex-wrap gap-x-1.5 text-xs">
                    {d.orders.slice(0, 6).map((o) => <Link key={o.id} href={`?abrir=${o.id}`} className="inline-flex min-h-11 items-center md:min-h-8"><span className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 font-medium"><span className="text-[var(--accent-text)]">{o.order_number ? `nº ${o.order_number}` : formatDate(o.order_date)}</span><span className="tabular-nums text-muted">{formatEUR(o.due_cents)}</span></span></Link>)}
                    {d.orders.length > 6 && <span className="inline-flex min-h-11 items-center px-1 text-muted md:min-h-8">y {d.orders.length - 6} más</span>}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-start gap-2 pl-14 md:pl-0">{/* Recordar y crear tarea en una fila (antes, dos botones de distinto ancho apilados). */}
                <RemindPaymentButton customer={d.customer === "Sin cliente" ? null : d.customer} orders={d.orders} businessName={businessName} paymentNote={paymentNote} />
                {done[d.key]
                  ? <Link href={done[d.key]} className="inline-flex min-h-11 items-center text-sm font-medium text-good">Tarea creada · ver</Link>
                  : <Button type="button" variant="secondary" disabled={busy} onClick={() => reclaim(d)} className="w-11 shrink-0 px-0 md:w-10" aria-label="Crear tarea para reclamar" title="Crear tarea para reclamar"><BellRing className="size-4" aria-hidden /></Button>}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <div className="md:hidden">{chart}</div>
    </div>
  );
}
