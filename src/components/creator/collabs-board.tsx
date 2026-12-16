"use client";

import { CalendarPlus, Check, ChevronRight, ExternalLink, Handshake, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  addDealPayment, addDeliverable, advanceDeal, deleteDeal, deleteDealPayment, deleteDeliverable, saveDeal, setDealStatus, setDeliverableDone,
  type DealInput,
} from "@/app/(app)/redes/collab-actions";
import { EmptyState } from "@/components/empty/empty-state";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { SwipeRow } from "@/components/ui/swipe-row";
import { useToast } from "@/components/ui/toast";
import { Paywall } from "@/components/billing/paywall";
import type { PaidFeature } from "@/lib/billing/plans";
import {
  ACTIVE_STATUSES, ADVANCE_LABELS, brandDebts, DEAL_LABELS, DEAL_NETWORKS, DEAL_STATUSES, DELIVERABLE_KINDS, DELIVERABLE_LABELS, dueLabel,
  groupBoard, NETWORK_LABELS, nextStatus, PAYMENT_METHOD_LABELS, PAYMENT_METHODS, payState, type DealStatus,
} from "@/lib/collabs/status";
import { formatDate } from "@/lib/dates";
import { formatDecimal, formatEUR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { BrandRemindButton } from "./brand-remind";

type Deliverable = { id: string; kind: string; due_on: string | null; status: string; post_id: string | null; social_posts: { id: string; status: string; scheduled_at: string | null } | null };
type Payment = { id: string; paid_on: string; amount_cents: number; method: string; note: string | null };
export type DealRow = {
  id: string; business_id: string | null; brand: string; contact_name: string | null; contact_email: string | null; contact_instagram: string | null; contact_phone: string | null;
  amount_cents: number; expected_pay_date: string | null; status: string; networks: string[]; notes: string | null; paid_cents: number; due_cents: number;
  last_reminder_at: string | null; status_changed_at: string; updated_at: string;
  brand_deal_deliverables: Deliverable[]; brand_deal_payments: Payment[];
};

const STATUS_TONE: Record<DealStatus, string> = {
  propuesta: "border-border text-muted", aceptada: "border-accent/50 text-[var(--accent-text)]", entregada: "border-accent/50 text-[var(--accent-text)]",
  facturada: "border-bad/40 text-bad", cobrada: "border-good/50 text-good", perdida: "border-border text-muted line-through",
};
const POST_LABEL: Record<string, string> = { borrador: "Borrador", programada: "Programada", publicando: "Publicando", publicada: "Publicada", error: "Con error" };

/**
 * Colaboraciones con marcas: «Me deben las marcas» arriba (solo si deben algo), tablero por estado con deslizar para avanzar
 * y el detalle en un panel (entregables que crean borradores, cobros parciales y recordar pago). Solo seguimiento.
 */
export function CollabsBoard({ deals, businesses, today, canAdd, limitNode, contentHref, defaultBusinessId }: {
  deals: DealRow[]; businesses: { id: string; name: string }[]; today: string; canAdd: boolean;
  /** Muro de pago (cuando no caben más activas en el plan). */
  limitNode?: React.ReactNode;
  /** Dónde abrir un borrador: `${contentHref}?abrir=<id>` (o con `&` si ya lleva parámetros). */
  contentHref: string; defaultBusinessId: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<string | "new" | null>(null);
  const [filter, setFilter] = useState<DealStatus | null>(null);
  const board = groupBoard(deals.map((d) => ({ ...d, status: d.status as DealStatus })));
  const debts = brandDebts(deals.map((d) => ({ ...d, status: d.status as DealStatus })), today);
  const closed = [...board.cobrada, ...board.perdida];
  const current = deals.find((d) => d.id === open) ?? null;

  const advance = (d: DealRow) => start(async () => {
    const r = await advanceDeal(d.id);
    if (!r.ok) { toast({ message: r.error }); return; }
    router.refresh();
    toast({
      message: r.status === "cobrada" ? `${d.brand}: cobrada${r.paymentId ? " (apuntado el cobro)" : ""}` : `${d.brand}: ${DEAL_LABELS[r.status].toLowerCase()}`,
      actionLabel: "Deshacer", onAction: () => void setDealStatus(d.id, r.previous, r.paymentId).then(() => router.refresh()),
    });
  });

  const Row = ({ d }: { d: DealRow }) => {
    const st = d.status as DealStatus;
    const next = nextStatus(st);
    const due = dueLabel(d.expected_pay_date, today);
    const delivered = d.brand_deal_deliverables.filter((x) => x.status === "hecho").length;
    return (
      <SwipeRow onRight={next ? () => advance(d) : undefined} rightLabel={next ? `${ADVANCE_LABELS[st]} →` : ""} leftLabel="" className="rounded-2xl border border-border">
        <button type="button" onClick={() => setOpen(d.id)} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{d.brand}</span>
            <span className="mt-0.5 block truncate text-xs text-muted">
              {[d.brand_deal_deliverables.length ? `${delivered}/${d.brand_deal_deliverables.length} entregables` : null, due, d.networks.map((n) => NETWORK_LABELS[n as keyof typeof NETWORK_LABELS] ?? n).join(", ") || null].filter(Boolean).join(" · ") || "Sin entregables"}
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <span className="num text-sm font-semibold">{d.amount_cents > 0 ? formatEUR(d.amount_cents) : "—"}</span>
            {d.due_cents > 0 ? <span className="text-xs font-semibold text-bad">Debe {formatEUR(d.due_cents)}</span>
              : <span className={cn("rounded-full border px-2 py-0.5 text-xs font-semibold", STATUS_TONE[st])}>{DEAL_LABELS[st]}</span>}
          </span>
        </button>
        {next && (
          <button type="button" disabled={pending} onClick={() => advance(d)} aria-label={`Pasar ${d.brand} a ${DEAL_LABELS[next]}`} title={`Pasar a ${DEAL_LABELS[next]}`}
            className="flex w-11 shrink-0 items-center justify-center border-l border-border text-muted hover:text-foreground">
            <ChevronRight className="size-5" strokeWidth={1.75} aria-hidden />
          </button>
        )}
      </SwipeRow>
    );
  };

  const shownStatuses = filter ? [filter] : ACTIVE_STATUSES;
  const anyActive = ACTIVE_STATUSES.some((s) => board[s].length);

  return (
    <div className="flex flex-col gap-6">
      {debts.count > 0 && (
        <section aria-labelledby="owed-title" className="rounded-[20px] border border-border bg-surface p-4">
          <h2 id="owed-title" className="text-sm font-semibold">Me deben las marcas</h2>
          <p className="font-display text-[2rem] leading-tight font-semibold tabular-nums tracking-[-0.035em] text-bad">{formatEUR(debts.total)}</p>
          <p className="text-xs text-muted">{debts.count} {debts.count === 1 ? "colaboración" : "colaboraciones"}{debts.overdue ? ` · ${debts.overdue} ${debts.overdue === 1 ? "atrasada" : "atrasadas"}` : ""}</p>
          <ul className="mt-2 flex flex-col divide-y divide-border">
            {debts.items.slice(0, 5).map(({ deal, dueCents, overdueDays }) => (
              <li key={deal.id} className="flex items-center gap-1">
                <button type="button" onClick={() => setOpen(deal.id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left text-sm">
                  <span className="min-w-0 flex-1 truncate">{deal.brand}</span>
                  {overdueDays != null && <span className="shrink-0 text-xs text-bad">{overdueDays} d</span>}
                  <span className="w-24 shrink-0 text-right tabular-nums">{formatEUR(dueCents)}</span>
                </button>
                <BrandRemindButton compact deal={deal} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-2xl">Tus <span className="text-accent">colaboraciones</span></h2>
        {canAdd && deals.length > 0 && <Button onClick={() => setOpen("new")}><Plus className="size-4" strokeWidth={1.75} aria-hidden /> Nueva</Button>}
      </div>
      {!canAdd && limitNode}

      {deals.length === 0 ? (
        <EmptyState size="inline" buru="breathe" title="Lleva tus marcas" highlight="sin perder un euro"
          text="Apunta cada colaboración: qué entregas y cuándo, cuánto te pagan y si ya te han pagado. Aquí no se cobra nada: solo lo sigues."
          primary={canAdd ? { label: "Apuntar la primera", onClick: () => setOpen("new"), icon: <Handshake className="size-4" strokeWidth={1.75} aria-hidden /> } : undefined} />
      ) : (
        <>
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0" role="group" aria-label="Filtrar por estado">
            {ACTIVE_STATUSES.map((s) => (
              <button key={s} type="button" onClick={() => setFilter(filter === s ? null : s)} aria-pressed={filter === s}
                className={cn("flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-sm md:min-h-9", filter === s && "border-accent bg-accent text-accent-foreground")}>
                {DEAL_LABELS[s]} <span className="tabular-nums opacity-80">{board[s].length}</span>
              </button>
            ))}
          </div>
          {anyActive ? shownStatuses.map((s) => board[s].length > 0 && (
            <section key={s} aria-label={DEAL_LABELS[s]} className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">{DEAL_LABELS[s]} <span className="font-normal text-muted">· {board[s].length}</span></h3>
              <ul className="flex flex-col gap-2">{board[s].map((d) => <Row key={d.id} d={d} />)}</ul>
            </section>
          )) : <p className="text-sm text-muted">Nada en marcha ahora mismo.</p>}
          {filter && !board[filter].length && <p className="text-sm text-muted">Ninguna en «{DEAL_LABELS[filter]}».</p>}
          {anyActive && <p className="-mt-3 text-xs text-muted md:hidden">Desliza a la derecha para pasarla al siguiente paso.</p>}
          {closed.length > 0 && (
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <ChevronRight className="size-4 transition-transform group-open:rotate-90" strokeWidth={1.75} aria-hidden /> Cerradas <span className="font-normal text-muted">· {closed.length}</span>
              </summary>
              <ul className="mt-2 flex flex-col gap-2">{closed.map((d) => <Row key={d.id} d={d} />)}</ul>
            </details>
          )}
        </>
      )}

      {open && (
        <DealSheet key={open} deal={open === "new" ? null : current} businesses={businesses} today={today} contentHref={contentHref} defaultBusinessId={defaultBusinessId}
          onCreated={(id) => setOpen(id)} onClose={() => { setOpen(null); router.refresh(); }} />
      )}
    </div>
  );
}

function DealSheet({ deal, businesses, today, contentHref, defaultBusinessId, onClose, onCreated }: {
  deal: DealRow | null; businesses: { id: string; name: string }[]; today: string; contentHref: string; defaultBusinessId: string | null;
  onClose: () => void; onCreated: (id: string) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [upgrade, setUpgrade] = useState<PaidFeature | null>(null);
  const [f, setF] = useState({
    brand: deal?.brand ?? "", contactName: deal?.contact_name ?? "", contactEmail: deal?.contact_email ?? "", contactInstagram: deal?.contact_instagram ? `@${deal.contact_instagram}` : "",
    contactPhone: deal?.contact_phone ?? "", amount: deal && deal.amount_cents > 0 ? formatDecimal(deal.amount_cents) : "", expectedPayDate: deal?.expected_pay_date ?? "",
    status: (deal?.status ?? "propuesta") as DealStatus, networks: deal?.networks ?? [], businessId: deal ? deal.business_id ?? "" : defaultBusinessId ?? "", notes: deal?.notes ?? "",
  });
  const [del, setDel] = useState({ kind: "reel", dueOn: "" });
  const [pay, setPay] = useState({ amount: deal && deal.amount_cents > deal.paid_cents ? formatDecimal(deal.amount_cents - deal.paid_cents) : "", paidOn: today, method: "transferencia" });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const open = (postId: string) => `${contentHref}${contentHref.includes("?") ? "&" : "?"}abrir=${postId}`;

  const save = () => start(async () => {
    setError(null);
    const r = await saveDeal({ id: deal?.id, ...f, networks: f.networks as DealInput["networks"] });
    if (!r.ok) { setError(r.error); setUpgrade(r.upgrade ?? null); return; }
    setUpgrade(null);
    if (!deal && r.id) { toast({ message: "Colaboración apuntada. Añade lo que tienes que entregar." }); router.refresh(); onCreated(r.id); return; }
    toast({ message: "Guardado" });
    onClose();
  });
  const run = (fn: () => Promise<{ ok: boolean; error?: string; upgrade?: PaidFeature }>, ok?: string) => start(async () => {
    const r = await fn();
    if (!r.ok) {
      const up = r.upgrade;
      toast(up ? { message: r.error ?? "No se pudo", actionLabel: "Ver planes", onAction: () => router.push(`/planes?f=${up}`) } : { message: r.error ?? "No se pudo" });
      return;
    }
    if (ok) toast({ message: ok });
    router.refresh();
  });

  const st = payState({ amount_cents: deal?.amount_cents ?? 0, paid_cents: deal?.paid_cents ?? 0 });
  return (
    <Sheet open onClose={onClose} title={deal ? deal.brand : "Nueva colaboración"} variant="panel">
      <div className="flex flex-col gap-5 text-sm">
        {deal && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-border bg-surface p-3">
            <div><p className="text-xs text-muted">Pactado</p><p className="num text-base font-semibold">{formatEUR(deal.amount_cents)}</p></div>
            <div><p className="text-xs text-muted">Cobrado</p><p className="num text-base font-semibold text-income">{formatEUR(deal.paid_cents)}</p></div>
            {deal.due_cents > 0 && <div><p className="text-xs text-muted">Te debe</p><p className="num text-base font-semibold text-bad">{formatEUR(deal.due_cents)}</p></div>}
            {st === "cobrada" && <p className="text-xs font-semibold text-good">Cobrada entera ✔</p>}
            {deal.due_cents > 0 && <BrandRemindButton deal={deal} className="ml-auto" />}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Marca" htmlFor="cd-brand" className="col-span-2"><Input id="cd-brand" value={f.brand} maxLength={80} onChange={(e) => set("brand", e.target.value)} placeholder="Nombre de la marca" autoComplete="off" /></Field>
          <Field label="Importe pactado (€)" htmlFor="cd-amount"><Input id="cd-amount" inputMode="decimal" value={f.amount} onChange={(e) => set("amount", e.target.value)} placeholder="0,00" /></Field>
          <Field label="Cobro previsto" htmlFor="cd-pay"><Input id="cd-pay" type="date" value={f.expectedPayDate} onChange={(e) => set("expectedPayDate", e.target.value)} /></Field>
          <Field label="Estado" htmlFor="cd-status"><Select id="cd-status" value={f.status} onChange={(e) => set("status", e.target.value as DealStatus)}>{DEAL_STATUSES.map((s) => <option key={s} value={s}>{DEAL_LABELS[s]}</option>)}</Select></Field>
          <Field label="Cuenta en el negocio" htmlFor="cd-biz"><Select id="cd-biz" value={f.businessId} onChange={(e) => set("businessId", e.target.value)}><option value="">Ninguno</option>{businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        </div>
        {!f.businessId && businesses.length > 0 && <p className="-mt-3 text-xs text-muted">Elige un negocio para que lo cobrado sume en tus ingresos y en Estadísticas.</p>}
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Redes</legend>
          <div className="flex flex-wrap gap-1.5">
            {DEAL_NETWORKS.map((n) => {
              const on = f.networks.includes(n);
              return <button key={n} type="button" aria-pressed={on} onClick={() => set("networks", on ? f.networks.filter((x) => x !== n) : [...f.networks, n])}
                className={cn("min-h-11 rounded-full border px-3.5 text-sm md:min-h-9", on ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface")}>{NETWORK_LABELS[n]}</button>;
            })}
          </div>
        </fieldset>
        <details className="rounded-2xl border border-border px-3 [&[open]]:pb-3" open={!deal || !!(f.contactEmail || f.contactPhone || f.contactInstagram)}>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">Contacto <span className="ml-1 font-normal text-muted">(para recordar el pago)</span></summary>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Persona" htmlFor="cd-cname"><Input id="cd-cname" value={f.contactName} maxLength={80} onChange={(e) => set("contactName", e.target.value)} autoComplete="off" /></Field>
            <Field label="Correo" htmlFor="cd-email"><Input id="cd-email" type="email" autoCapitalize="none" value={f.contactEmail} maxLength={254} onChange={(e) => set("contactEmail", e.target.value)} autoComplete="off" /></Field>
            <Field label="Instagram" htmlFor="cd-ig"><Input id="cd-ig" autoCapitalize="none" value={f.contactInstagram} maxLength={31} onChange={(e) => set("contactInstagram", e.target.value)} placeholder="@marca" autoComplete="off" /></Field>
            <Field label="Teléfono" htmlFor="cd-phone"><Input id="cd-phone" type="tel" inputMode="tel" value={f.contactPhone} maxLength={20} onChange={(e) => set("contactPhone", e.target.value)} autoComplete="off" /></Field>
          </div>
        </details>
        <Field label="Notas (condiciones, briefing, derechos de uso…)" htmlFor="cd-notes"><Textarea id="cd-notes" value={f.notes} maxLength={2000} rows={3} onChange={(e) => set("notes", e.target.value)} /></Field>
        {error && (upgrade ? <Paywall feature={upgrade} variant="compact" reason={error} /> : <p role="alert" className="text-sm text-bad">{error}</p>)}
        <Button disabled={pending} onClick={save}>{deal ? "Guardar" : "Apuntar colaboración"}</Button>

        {deal && (
          <>
            <section aria-labelledby="cd-deliv" className="flex flex-col gap-2 border-t border-border pt-4">
              <h3 id="cd-deliv" className="font-display text-lg">Entregables</h3>
              <p className="text-xs text-muted">Cada uno crea un borrador en tu calendario con su fecha: así llena tu colchón y no se te pasa.</p>
              {deal.brand_deal_deliverables.length > 0 && (
                <ul className="flex flex-col gap-1.5">
                  {deal.brand_deal_deliverables.map((x) => (
                    <li key={x.id} className="flex items-center gap-2 rounded-2xl border border-border bg-surface pl-1">
                      <button type="button" role="checkbox" aria-checked={x.status === "hecho"} aria-label={`Marcar ${DELIVERABLE_LABELS[x.kind as keyof typeof DELIVERABLE_LABELS]} como hecho`}
                        onClick={() => run(() => setDeliverableDone(x.id, x.status !== "hecho"))}
                        className="flex size-11 shrink-0 items-center justify-center">
                        <span className={cn("flex size-6 items-center justify-center rounded-full border", x.status === "hecho" ? "border-good bg-good text-white" : "border-border")}>{x.status === "hecho" && <Check className="size-4" aria-hidden />}</span>
                      </button>
                      <span className="min-w-0 flex-1">
                        <span className={cn("block font-medium", x.status === "hecho" && "text-muted line-through")}>{DELIVERABLE_LABELS[x.kind as keyof typeof DELIVERABLE_LABELS] ?? x.kind}</span>
                        <span className="block text-xs text-muted">{[x.due_on ? formatDate(x.due_on) : "Sin fecha", x.social_posts ? POST_LABEL[x.social_posts.status] ?? x.social_posts.status : null].filter(Boolean).join(" · ")}</span>
                      </span>
                      {x.post_id && <Link href={open(x.post_id)} className="flex size-11 shrink-0 items-center justify-center text-[var(--accent-text)]" aria-label="Abrir la publicación"><ExternalLink className="size-4" strokeWidth={1.75} aria-hidden /></Link>}
                      <button type="button" aria-label="Quitar entregable" onClick={() => { if (confirm("¿Quitar este entregable? Si su publicación sigue en borrador y sin archivos, se borra también.")) run(() => deleteDeliverable(x.id)); }}
                        className="flex size-11 shrink-0 items-center justify-center text-muted hover:text-bad"><Trash2 className="size-4" strokeWidth={1.75} aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 [&>*]:min-w-0">
                <Field label="Tipo" htmlFor="cd-dk"><Select id="cd-dk" value={del.kind} onChange={(e) => setDel({ ...del, kind: e.target.value })}>{DELIVERABLE_KINDS.map((k) => <option key={k} value={k}>{DELIVERABLE_LABELS[k]}</option>)}</Select></Field>
                <Field label="Fecha" htmlFor="cd-dd"><Input id="cd-dd" type="date" value={del.dueOn} min={today} onChange={(e) => setDel({ ...del, dueOn: e.target.value })} /></Field>
                <Button variant="secondary" aria-label="Añadir entregable" disabled={pending} onClick={() => run(() => addDeliverable({ dealId: deal.id, kind: del.kind, dueOn: del.dueOn || null }), "Entregable añadido y borrador creado")}>
                  <CalendarPlus className="size-4" strokeWidth={1.75} aria-hidden />
                </Button>
              </div>
            </section>

            <section aria-labelledby="cd-pays" className="flex flex-col gap-2 border-t border-border pt-4">
              <h3 id="cd-pays" className="font-display text-lg">Cobros</h3>
              {deal.brand_deal_payments.length > 0 ? (
                <ul className="flex flex-col divide-y divide-border">
                  {deal.brand_deal_payments.map((p) => (
                    <li key={p.id} className="flex min-h-11 items-center gap-2">
                      <span className="num w-24 shrink-0">{formatDate(p.paid_on)}</span>
                      <span className="min-w-0 flex-1 truncate text-muted">{PAYMENT_METHOD_LABELS[p.method as keyof typeof PAYMENT_METHOD_LABELS] ?? p.method}{p.note ? ` · ${p.note}` : ""}</span>
                      <span className="num shrink-0 font-semibold">{formatEUR(p.amount_cents)}</span>
                      <button type="button" aria-label="Borrar cobro" onClick={() => { if (confirm("¿Borrar este cobro? Deja de contar como ingreso.")) run(() => deleteDealPayment(p.id)); }}
                        className="flex size-11 shrink-0 items-center justify-center text-muted hover:text-bad"><Trash2 className="size-4" strokeWidth={1.75} aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-xs text-muted">Aún sin cobros. Lo cobrado cuenta como ingreso del negocio elegido.</p>}
              <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_1fr_1fr_auto] [&>*]:min-w-0">
                <Field label="Importe (€)" htmlFor="cd-pa"><Input id="cd-pa" inputMode="decimal" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} placeholder="0,00" /></Field>
                <Field label="Fecha" htmlFor="cd-pd"><Input id="cd-pd" type="date" value={pay.paidOn} max={today} onChange={(e) => setPay({ ...pay, paidOn: e.target.value })} /></Field>
                <Field label="Cómo" htmlFor="cd-pm"><Select id="cd-pm" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>)}</Select></Field>
                <Button variant="secondary" disabled={pending || !pay.amount} onClick={() => run(() => addDealPayment({ dealId: deal.id, amount: pay.amount, paidOn: pay.paidOn, method: pay.method as "otro" }), "Cobro apuntado")}>Apuntar</Button>
              </div>
            </section>

            <Button variant="ghost" className="self-start text-bad" disabled={pending} onClick={() => { if (confirm(`¿Borrar la colaboración con ${deal.brand}? Se borran también sus cobros (y dejan de contar como ingreso).`)) run(async () => { const r = await deleteDeal(deal.id); if (r.ok) onClose(); return r; }); }}>
              <Trash2 className="size-4" strokeWidth={1.75} aria-hidden /> Borrar colaboración
            </Button>
          </>
        )}
      </div>
    </Sheet>
  );
}
