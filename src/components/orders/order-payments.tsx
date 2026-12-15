"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Banknote, CalendarDays, CircleCheck, Coins, CreditCard, Euro, Landmark, Smartphone, Trash2, type LucideIcon } from "lucide-react";
import { addPayment, deletePayment, markOrderUnpaid } from "@/app/(app)/negocios/payments-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/dates";
import { formatDecimal, formatEUR, toCents } from "@/lib/money";
import { METHOD_LABEL, PAY_CLASS, PAY_LABEL, PAYMENT_METHODS, payStatus, type PaymentMethod } from "@/lib/orders/payments";
import type { Payment } from "@/lib/orders/data";
import type { Contact } from "@/lib/orders/reminder";
import { cn } from "@/lib/utils";
import { RemindPaymentButton } from "./remind-payment";
import { Ring } from "./ring";
import { splitEuros } from "./tone";

type OrderLite = {
  id: string; status: string; payment_reviewed: boolean; total_cents: number; paid_cents: number; order_payments?: Payment[];
  customer?: string | null; order_number?: string | null; order_date?: string;
  customer_phone?: string | null; customer_instagram?: string | null; customer_email?: string | null; last_reminder_at?: string | null;
};

const METHOD_ICON: Record<PaymentMethod, LucideIcon> = { bizum: Smartphone, efectivo: Banknote, transferencia: Landmark, tarjeta: CreditCard, otro: Coins };

/**
 * Apuntar un cobro (maqueta pedidos-v2/013): importe enorme y editable, «Todo / La mitad / Otra cantidad», el método en
 * losetas, la fecha y cómo quedará el pedido. En el detalle del pedido y en «Apuntar otro cobro» de la lista.
 */
export function PaymentForm({ order, today, onDone }: { order: OrderLite; today: string; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const left = Math.max(order.total_cents - order.paid_cents, 0);
  const half = Math.round(left / 2);
  const [amount, setAmount] = useState(left ? formatDecimal(left) : "");
  const [method, setMethod] = useState<PaymentMethod>("bizum");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const amountRef = useRef<HTMLInputElement>(null);
  const cents = toCents(amount);
  const preset = cents === left && left > 0 ? "all" : cents === half && half > 0 ? "half" : "other";
  const after = cents == null ? null : left - cents;
  const seg = (on: boolean) => cn("min-h-11 flex-1 rounded-full px-2 text-sm font-medium transition-colors md:min-h-10", on ? "key-primary font-semibold" : "text-muted hover:text-foreground");
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await addPayment({ orderId: order.id, paidOn: date, amount, method, note }); if (r.ok) onDone(); else setError(r.error); }); }}>
      <label className="flex flex-col items-center gap-1 pt-1 text-center">
        <span className="sr-only">Importe (€)</span>
        <span className="flex items-baseline justify-center gap-1">
          <input ref={amountRef} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required aria-label="Importe (€)"
            className="w-[7ch] min-w-0 bg-transparent text-right font-display text-5xl font-semibold tabular-nums tracking-[-0.04em] outline-none focus-visible:underline md:text-6xl" style={{ width: `${Math.max(amount.length, 4) + 0.5}ch` }} />
          <span className="font-display text-3xl font-semibold">€</span>
        </span>
        <span className="text-xs text-muted">Debe <span className="num">{formatEUR(left)}</span> de <span className="num">{formatEUR(order.total_cents)}</span></span>
      </label>
      {left > 0 && (
        <div role="group" aria-label="Cuánto cobras" className="flex gap-1 rounded-full border border-border bg-surface p-1">
          <button type="button" aria-pressed={preset === "all"} className={seg(preset === "all")} onClick={() => setAmount(formatDecimal(left))}>Todo</button>
          {half > 0 && half < left && <button type="button" aria-pressed={preset === "half"} className={seg(preset === "half")} onClick={() => setAmount(formatDecimal(half))}>La mitad</button>}
          <button type="button" aria-pressed={preset === "other"} className={seg(preset === "other")} onClick={() => { amountRef.current?.focus(); amountRef.current?.select(); }}>Otra cantidad</button>
        </div>
      )}
      <div role="radiogroup" aria-label="Método" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {PAYMENT_METHODS.map((m) => {
          const Icon = METHOD_ICON[m];
          return (
            <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
              className={cn("flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border px-1 text-xs font-medium transition-transform active:scale-95",
                method === m ? "key-primary border-transparent font-semibold" : "border-border bg-surface text-muted hover:text-foreground")}>
              <Icon className="size-5" aria-hidden />{METHOD_LABEL[m]}
            </button>
          );
        })}
      </div>
      <label className="flex min-h-12 items-center gap-2 rounded-2xl border border-border bg-surface px-3 text-sm">
        <CalendarDays className="size-4 shrink-0 text-muted" aria-hidden /><span className="flex-1">Fecha</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="min-h-11 bg-transparent text-right text-base font-semibold tabular-nums outline-none md:text-sm" aria-label="Fecha del cobro" />
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted">Nota (opcional)<Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></label>
      {after != null && cents != null && cents > 0 && (
        <p className={cn("flex items-center gap-1.5 text-sm", after <= 0 ? "text-good" : "text-muted")}>
          <CircleCheck className="size-4 shrink-0" aria-hidden />{after <= 0 ? (after < 0 ? `Quedará pagado (cobras ${formatEUR(-after)} de más).` : "Quedará pagado del todo.") : `Quedarán ${formatEUR(after)} por cobrar.`}
        </p>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={pending} className="min-h-12 w-full text-base">{pending ? "Guardando…" : cents ? `Apuntar ${formatEUR(cents)}` : "Guardar cobro"}</Button>
    </form>
  );
}

/** Cobros de un pedido: estado, lista, pendiente, «Recordar pago» y alta. */
export function OrderPayments({ order, today, business = null, contact = null }: {
  order: OrderLite; today: string; business?: { name: string; paymentNote: string | null } | null;
  /** Contacto más reciente del cliente en sus otros pedidos: rellena lo que este pedido no tenga. */
  contact?: Contact | null;
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [pending, start] = useTransition();
  const st = payStatus(order);
  const left = Math.max(order.total_cents - order.paid_cents, 0);
  const due = st === "cancelled" || st === "unreviewed" ? 0 : left;
  const [eur, cents] = splitEuros(formatEUR(st === "cancelled" ? 0 : left));
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4" aria-label="Cobros">
      <div className="flex items-center gap-4">
        <Ring size={112} stroke={11} empty={st === "paid" ? "var(--good)" : undefined} label={`Cobrado ${formatEUR(order.paid_cents)}, falta ${formatEUR(due)}`}
          segments={st === "paid" ? [] : [{ value: order.paid_cents, color: "#5ac8fa" }, { value: due, color: "#ff6b81" }]}>
          {st === "paid" ? <CircleCheck className="size-8 text-good" aria-hidden />
            : <><span className="font-display text-xl font-semibold leading-none tabular-nums tracking-[-0.03em]">{eur}<span className="text-sm">{cents}</span></span><span className="text-[11px] text-muted">{st === "unreviewed" ? "sin revisar" : "falta"}</span></>}
        </Ring>
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Cobros</h3>
            <span key={st} className={cn("ped-flip rounded-full px-2.5 py-0.5 text-xs font-semibold", PAY_CLASS[st])}>{PAY_LABEL[st]}</span>
          </div>
          <dl className="flex flex-col gap-1 text-sm">
            <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-1.5 text-muted"><span className="size-2 rounded-full bg-[#5ac8fa]" aria-hidden />Cobrado</dt><dd className="num font-semibold">{formatEUR(order.paid_cents)}</dd></div>
            <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-1.5 text-muted"><span className="size-2 rounded-full bg-[#ff6b81]" aria-hidden />Pendiente</dt><dd className={cn("num font-semibold", left > 0 && st !== "unreviewed" && "text-bad")}>{formatEUR(st === "cancelled" ? 0 : left)}</dd></div>
          </dl>
        </div>
      </div>
      {(st === "pending" || st === "partial") && left > 0 && order.order_date && (
        <RemindPaymentButton customer={order.customer ?? null} businessName={business?.name} paymentNote={business?.paymentNote}
          orders={[{ id: order.id, order_number: order.order_number ?? null, order_date: order.order_date, due_cents: left,
            customer_phone: order.customer_phone?.trim() || contact?.phone, customer_instagram: order.customer_instagram?.trim() || contact?.instagram,
            customer_email: order.customer_email?.trim() || contact?.email, last_reminder_at: order.last_reminder_at }]} />
      )}
      {st === "unreviewed" && <p className="text-xs text-muted">Pedido anterior a los cobros: no cuenta como deuda hasta que lo revises (añade un cobro o márcalo en la lista).</p>}
      {(order.order_payments ?? []).length > 0 && (
        <ul className="divide-y divide-border rounded-xl bg-fill px-3 text-sm">
          {order.order_payments!.sort((a, b) => a.paid_on.localeCompare(b.paid_on)).map((p) => (
            <li key={p.id} className="flex items-center gap-2 py-1.5">
              <span className="w-20 shrink-0 text-xs tabular-nums text-muted">{formatDate(p.paid_on)}</span>
              <span className="min-w-0 flex-1 truncate">{METHOD_LABEL[p.method as PaymentMethod] ?? p.method}{p.note ? ` · ${p.note}` : ""}</span>
              <span className="num font-semibold text-good">{formatEUR(p.amount_cents)}</span>
              <button type="button" className="flex size-10 items-center justify-center text-muted hover:text-danger" disabled={pending} aria-label="Borrar cobro"
                onClick={() => { if (confirm("¿Borrar este cobro?")) start(async () => { await deletePayment(p.id); router.refresh(); }); }}><Trash2 className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      {(st === "paid" || st === "partial") && !adding && (
        <Button type="button" variant="ghost" disabled={pending} onClick={() => { if (confirm("¿Marcar como no pagado? Se quitan los cobros apuntados de este pedido.")) start(async () => { await markOrderUnpaid(order.id); router.refresh(); }); }}>Marcar como no pagado</Button>
      )}
      {st !== "cancelled" && (adding
        ? <PaymentForm order={order} today={today} onDone={() => { setAdding(false); router.refresh(); }} />
        : <Button type="button" onClick={() => setAdding(true)} className="min-h-12"><Euro className="size-4" aria-hidden /> {left > 0 ? `Cobrar ${formatEUR(left)}` : "Añadir cobro"}</Button>)}
    </section>
  );
}
