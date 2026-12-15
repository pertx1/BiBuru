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

/** Bloque «Me deben» (pedidos-v2/016 en pequeño): total pendiente con su anillo por antigüedad, nº de pedidos y la deuda más vieja. */
export function OwedSummary({ totalCents, count, oldestDays, href, active, aging }: { totalCents: number; count: number; oldestDays: number; href: string; active: boolean; aging?: Record<AgingBucket, number> }) {
  const [eur, cents] = splitEuros(formatEUR(totalCents));
  return (
    <Link href={href} scroll={false} className="ped-rise flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 transition-transform hover:bg-surface-2 active:scale-[0.99]" aria-current={active ? "page" : undefined}>
      <Ring size={56} stroke={7} empty={totalCents === 0 ? "var(--good)" : undefined}
        segments={aging ? (Object.keys(AGING_TONE) as AgingBucket[]).map((b) => ({ value: aging[b], color: AGING_TONE[b] })) : [{ value: totalCents, color: AGING_TONE["30+"] }]}>
        {totalCents === 0 ? <Check className="size-5 text-good" aria-hidden /> : <Wallet className="size-5 text-muted" aria-hidden />}
      </Ring>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-muted">Me deben</p>
        <p className={`font-display text-3xl font-semibold leading-tight tabular-nums tracking-[-0.035em] ${totalCents > 0 ? "text-bad" : ""}`}>{eur}<span className="text-xl">{cents}</span></p>
        <p className="text-xs text-muted">{count === 0 ? "Nada pendiente de cobro" : `${count} ${count === 1 ? "pedido" : "pedidos"} · la más antigua de ${days(oldestDays)}`}</p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[var(--accent-text)]">{active ? "Ver pedidos" : <>Quién <span className="hidden sm:inline">me debe</span></>}<ChevronRight className="size-4" aria-hidden /></span>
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
          {debtors.map((d, i) => (
            <li key={d.key} className="ped-row flex flex-col gap-2 p-4 md:flex-row md:items-center" style={{ ["--i" as string]: i }}>
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-fill text-sm font-semibold" aria-hidden>{initials(d.customer)}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline justify-between gap-3"><span className="truncate font-medium">{d.customer}</span><span className="num shrink-0 text-base font-semibold text-bad">{formatEUR(d.dueCents)}</span></p>
                  <p className="flex items-center gap-1.5 text-xs text-muted"><span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: AGING_TONE[agingBucket(d.oldestDays)] }} aria-hidden />{d.orders.length} {d.orders.length === 1 ? "pedido" : "pedidos"} · el más antiguo {days(d.oldestDays)}</p>
                  <p className="mt-1 flex flex-wrap gap-x-3 text-xs">
                    {d.orders.slice(0, 6).map((o) => <Link key={o.id} href={`?abrir=${o.id}`} className="inline-flex min-h-11 items-center text-[var(--accent-text)] md:min-h-8">{o.order_number ? `nº ${o.order_number}` : formatDate(o.order_date)} · {formatEUR(o.due_cents)}</Link>)}
                    {d.orders.length > 6 && <span className="inline-flex min-h-11 items-center text-muted md:min-h-8">y {d.orders.length - 6} más</span>}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-start gap-2 pl-14 md:pl-0">
                <RemindPaymentButton customer={d.customer === "Sin cliente" ? null : d.customer} orders={d.orders} businessName={businessName} paymentNote={paymentNote} />
                {done[d.key]
                  ? <Link href={done[d.key]} className="inline-flex min-h-11 items-center text-sm font-medium text-good">Tarea creada · ver</Link>
                  : <Button type="button" variant="secondary" disabled={busy} onClick={() => reclaim(d)} className="shrink-0"><BellRing className="size-4" aria-hidden /> Crear tarea para reclamar</Button>}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <div className="md:hidden">{chart}</div>
    </div>
  );
}
