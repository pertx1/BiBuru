"use client";

import { Box, Check, CheckSquare, ChevronDown, CircleCheck, Euro, ListChecks, Plus, Shirt, Truck, Wallet, X } from "lucide-react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { restoreOrdersStatus, setOrderStatus, setOrdersStatus } from "@/app/(app)/negocios/actions";
import { markOrderPaid, markOrderUnpaid, markOrdersPaid, restorePayments } from "@/app/(app)/negocios/payments-actions";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { SwipeRow } from "@/components/ui/swipe-row";
import type { Order, Product } from "@/lib/data";
import { diffDays, formatDate } from "@/lib/dates";
import { formatEUR } from "@/lib/money";
import type { OrderWithPayments } from "@/lib/orders/data";
import { PAY_CLASS, PAY_LABEL, payStatus } from "@/lib/orders/payments";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/constants";
import type { StockLinkContext } from "@/lib/stock/link";
import type { FeeRule } from "@/lib/orders/fees";
import type { Contact } from "@/lib/orders/reminder";
import { cn } from "@/lib/utils";
import { OrderForm } from "./order-form";
import { PaymentForm } from "./order-payments";
import { ORDER_ICON, ORDER_TONE, dayLabel, initials, toneFill, toneText } from "./tone";

function summary(o: Order) {
  return o.order_items.map((i) => `${i.quantity}× ${i.product_name}${i.color ? ` ${i.color}` : ""}${i.size ? ` ${i.size}` : ""}${i.garment === "sudadera" || i.garment === "camiseta" ? ` (${i.garment})` : ""}`).join(" · ");
}

/**
 * Lista de pedidos: estado del pedido + estado de pago al lado, acciones rápidas de cobro y botón «Nuevo pedido»
 * (en móvil, flotante sobre la barra inferior). El formulario se abre aparte (pantalla completa / panel lateral).
 * El detalle se abre con `?abrir=<id>` (lo carga el servidor con sus cobros); el pedido recién creado llega en `?nuevo=<id>`.
 */
export function OrdersView({ businessId, orders, products, today, openOrder, highlightId, hideList = false, prefill, stock = null, feeRules = null, business = null, openContact = null, showFees = false, channels = [], filtered = false, aiPaste, sourcePosts = null }: {
  /** «¿De qué publicación vino?» (null = el plan no incluye atribución). */
  sourcePosts?: { id: string; title: string; scheduled_at: string | null; code: string | null }[] | null;
  /** Hay filtros puestos: sin resultados no es «aún no hay pedidos». */
  filtered?: boolean;
  businessId: string; orders: Order[]; products: Product[]; today: string; openOrder?: OrderWithPayments | null; highlightId?: string | null; hideList?: boolean;
  /** Artículos del inventario para vincular cada línea (y descontarla del stock). */
  stock?: StockLinkContext | null;
  /** «Crear pedido» desde la Bandeja de Redes: abre el alta con el cliente y el canal rellenados. */
  prefill?: { customer?: string; channel?: string } | null;
  /** Comisiones por canal del negocio (vista previa de la comisión en el formulario). */
  feeRules?: FeeRule[] | null;
  /** Nombre y «Cómo pagarme» del negocio (para «Recordar pago»). */
  business?: { name: string; paymentNote: string | null } | null;
  /** Contacto más reciente del cliente del pedido abierto (si el pedido no tiene el suyo, para «Recordar pago»). */
  openContact?: Contact | null;
  /** El negocio tiene comisiones por canal: cada pedido con comisión la muestra en la lista. */
  showFees?: boolean;
  /** Canales sugeridos en el formulario (usados en el negocio + los de su tipo). */
  channels?: string[];
  /** «Pegar conversación» en Nuevo pedido: true = incluido; false = muro de pago. */
  aiPaste?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [creating, setCreating] = useState(!!prefill);
  const [paying, setPaying] = useState<Order | null>(null);
  const [busy, start] = useTransition();
  const toast = useToast();
  // Edición masiva: con «Seleccionar» cada fila lleva una casilla y abajo sale la barra de acciones.
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const visibleIds = orders.map((o) => o.id);
  const chosen = visibleIds.filter((id) => selected.has(id));
  const allOn = chosen.length === visibleIds.length && visibleIds.length > 0;
  const toggle = (id: string) => setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const stopSelecting = () => { setSelecting(false); setSelected(new Set()); };
  const plural = (n: number) => `${n} pedido${n === 1 ? "" : "s"}`;

  const bulkStatus = (status: string) => start(async () => {
    const r = await setOrdersStatus(chosen, status);
    if (!r.ok) { toast({ message: r.error }); return; }
    const prev = r.previous ?? [];
    if (status === "enviado") flash(chosen, "van");
    toast({
      message: prev.length ? `${plural(prev.length)} → ${ORDER_STATUS_LABEL[status as OrderStatus]}` : `Ya estaban en ${ORDER_STATUS_LABEL[status as OrderStatus]}`,
      ...(prev.length ? { actionLabel: "Deshacer", onAction: () => void restoreOrdersStatus(prev).then(() => router.refresh()) } : {}),
    });
    stopSelecting();
    router.refresh();
  });
  const bulkPaid = () => start(async () => {
    if (!confirm(`¿Marcar ${plural(chosen.length)} como pagados? Se apunta un cobro con fecha de hoy por lo que falte en cada uno (los cancelados se saltan).`)) return;
    const r = await markOrdersPaid(chosen);
    if (r.ok) flash(chosen, "coin");
    toast({ message: r.ok ? `${plural(r.changed ?? 0)} marcados como pagados` : r.error });
    stopSelecting();
    router.refresh();
  });

  /** Cambiar el estado de pago desde la lista: «Pagado» apunta un cobro por lo que falte; «Pendiente» quita los cobros (con «Deshacer»). */
  const setPay = (o: Order, to: "paid" | "pending") => start(async () => {
    if (to === "paid") { const r = await markOrderPaid(o.id); if (r.ok) flash([o.id], "coin"); toast({ message: r.ok ? "Marcado como pagado" : r.error }); }
    else {
      const r = await markOrderUnpaid(o.id);
      if (r.ok) toast({ message: "Marcado como no pagado", actionLabel: "Deshacer", onAction: () => void restorePayments(o.id, (r.removed ?? []) as never).then(() => router.refresh()) });
      else toast({ message: r.error });
    }
    router.refresh();
  });

  const go = (set: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(set)) { if (v) next.set(k, v); else next.delete(k); }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  const open = (o: Order) => go({ abrir: o.id, nuevo: null });
  const closeDetail = () => go({ abrir: null });

  // El pedido nuevo se destaca un momento y se lleva a la vista.
  useEffect(() => {
    if (!highlightId) return;
    document.getElementById(`pedido-${highlightId}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [highlightId]);

  // Animaciones (pack 31): la furgoneta al pasar a «Enviado» (a/042) y la moneda al cobrar (a/043), un momento por pedido.
  const [moving, setMoving] = useState<Record<string, "van" | "coin">>({});
  const flash = (ids: string[], kind: "van" | "coin") => {
    setMoving((m) => ({ ...m, ...Object.fromEntries(ids.map((id) => [id, kind])) }));
    setTimeout(() => setMoving((m) => { const n = { ...m }; for (const id of ids) if (n[id] === kind) delete n[id]; return n; }), 1400);
  };
  // Menú del estado de pago (pedidos-v2/015): fijo en pantalla para que no lo recorte la lista.
  const [menu, setMenu] = useState<{ order: Order; top: number | null; bottom: number | null; right: number } | null>(null);
  const [statusSheet, setStatusSheet] = useState(false);
  const chosenTotal = orders.filter((o) => selected.has(o.id)).reduce((t, o) => t + (o.status === "cancelado" ? 0 : o.total_cents), 0);
  const changeStatus = (o: Order, status: string, undo = false) => start(async () => {
    const r = await setOrderStatus(o.id, status);
    if (r.ok && status === "enviado") flash([o.id], "van");
    if (r.ok && r.warning) toast({ message: r.warning });
    // Al deslizar se puede hacer sin querer: aviso con «Deshacer» (vuelve al estado anterior).
    else if (r.ok && undo) toast({ message: `${o.customer ?? "Pedido"} → ${ORDER_STATUS_LABEL[status as OrderStatus]}`, actionLabel: "Deshacer", onAction: () => void setOrderStatus(o.id, o.status).then(() => router.refresh()) });
    router.refresh();
  });
  const quickPaid = (o: Order) => start(async () => {
    const r = await markOrderPaid(o.id);
    if (r.ok) flash([o.id], "coin");
    toast({ message: r.ok ? `${o.customer ?? "Pedido"}: marcado como pagado` : r.error });
    router.refresh();
  });

  // Lista por días (pedidos-v2/001): cabecera con la fecha y lo vendido ese día.
  const days: { day: string; orders: Order[]; total: number }[] = [];
  for (const o of orders) {
    const last = days[days.length - 1];
    if (last && last.day === o.order_date) last.orders.push(o);
    else days.push({ day: o.order_date, orders: [o], total: 0 });
    days[days.length - 1].total += o.status === "cancelado" ? 0 : o.total_cents;
  }

  const row = (o: Order, i: number) => {
    const st = payStatus(o);
    const left = Math.max(o.total_cents - o.paid_cents, 0);
    const status = o.status as OrderStatus;
    const anim = moving[o.id];
    const content = (
      <div id={`pedido-${o.id}`} className={cn("relative flex w-full flex-col gap-1.5 pb-3 pl-1 md:flex-row md:items-center md:gap-2 md:pb-0 md:pr-3", highlightId === o.id && "ped-pop bg-accent/10 ring-2 ring-inset ring-accent", selecting && selected.has(o.id) && "bg-accent/10")}>
        <span className="absolute inset-y-2 left-0 w-1 rounded-r-full" style={{ backgroundColor: ORDER_TONE[status] }} aria-hidden />
        <div className="flex min-w-0 flex-1 items-stretch">
          {selecting && (
            <label className="flex min-h-14 w-12 shrink-0 cursor-pointer items-center justify-center pl-2">
              <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggle(o.id)} aria-label={`Seleccionar ${o.customer ?? o.order_number ?? "pedido"}`} className="size-5 accent-[var(--accent)]" />
            </label>
          )}
          <button type="button" onClick={() => (selecting ? toggle(o.id) : open(o))} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-fill text-sm font-semibold" aria-hidden>{initials(o.customer ?? (o.channel?.toLowerCase().includes("web") ? "Web" : null))}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-medium">{o.customer ?? (o.order_number ? `Pedido ${o.order_number}` : "Sin cliente")}</span>
                <span className={cn("num shrink-0 text-base font-semibold", o.status === "cancelado" && "text-muted line-through")}>{formatEUR(o.total_cents)}</span>
              </span>
              <span className="truncate text-sm text-muted">{o.order_number && o.customer ? `#${o.order_number} · ` : ""}{summary(o)}</span>
              {(st === "partial" || st === "pending") && <span className="text-xs font-medium text-bad">Falta cobrar {formatEUR(left)}</span>}
              {showFees && Number(o.fee_cents ?? 0) > 0 && o.status !== "cancelado" && <span className="text-xs text-muted tabular-nums">Comisión −{formatEUR(Number(o.fee_cents))} · neto {formatEUR(o.total_cents - Number(o.fee_cents))}</span>}
            </span>
          </button>
        </div>
        {!selecting && <div className="flex items-center gap-1.5 pl-16 pr-3 md:w-[15.5rem] md:shrink-0 md:flex-nowrap md:justify-end md:pl-0 md:pr-0 lg:w-[21rem]">
          {o.channel && <span className="hidden rounded-full bg-fill px-2.5 py-1 text-xs font-medium text-muted lg:inline">{o.channel}</span>}
          {/* El estado ocupa lo que deja el pago: con «Pago parcial» ya no salta a otra línea en móvil. */}
          <span className="relative inline-flex min-w-0 flex-1 md:flex-none">
            <select
              aria-label="Estado del pedido" value={o.status}
              onChange={(e) => changeStatus(o, e.target.value)}
              className="min-h-11 w-full min-w-0 rounded-full md:w-auto border-0 py-0 pl-3 pr-8 text-base font-semibold md:min-h-9 md:text-xs"
              // El texto se mezcla con el color de texto del tema: legible (≥ 4,5:1) en claro y en oscuro.
              style={{ backgroundColor: toneFill(status, 18), color: toneText(status) }}
            >
              {ORDER_STATUSES.map((x) => <option key={x} value={x}>{ORDER_STATUS_LABEL[x]}</option>)}
            </select>
          </span>
          {st !== "cancelled" && (
            <span className="relative inline-flex [perspective:300px]">
              <button type="button" disabled={busy} aria-haspopup="menu" aria-label={`Estado de pago: ${PAY_LABEL[st]}`} data-pay={st} aria-expanded={menu?.order.id === o.id}
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  // Sin sitio debajo (fila al pie de la pantalla): el menú se abre hacia arriba.
                  const up = r.bottom + 170 > window.innerHeight;
                  setMenu(menu?.order.id === o.id ? null : { order: o, top: up ? null : r.bottom + 6, bottom: up ? window.innerHeight - r.top + 6 : null, right: Math.max(window.innerWidth - r.right, 12) });
                }}
                key={st} className={cn("ped-flip inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-base font-semibold md:min-h-9 md:text-xs", PAY_CLASS[st])}>
                {st === "paid" && <Check className="size-3.5" aria-hidden />}{PAY_LABEL[st]}<ChevronDown className="size-3.5 opacity-70" aria-hidden />
              </button>
            </span>
          )}
        </div>}
        {anim === "van" && <span className="ped-van pointer-events-none absolute inset-x-0 bottom-1 h-4" aria-hidden><Truck className="size-4 text-[var(--accent-text)]" /></span>}
        {anim === "coin" && <span className="ped-coin pointer-events-none absolute right-4 top-2 flex size-7 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-sm font-bold text-[var(--color-accent-text)] shadow" aria-hidden>€</span>}
      </div>
    );
    const canPay = st !== "paid" && st !== "cancelled";
    const canSend = o.status !== "enviado" && o.status !== "cancelado";
    return selecting || (!canPay && !canSend)
      ? <li key={o.id} className="ped-row" style={{ ["--i" as string]: i }}>{content}</li>
      : <SwipeRow key={o.id} className="ped-row" onRight={canPay ? () => quickPaid(o) : undefined} onLeft={canSend ? () => changeStatus(o, "enviado", true) : undefined}
          rightLabel={<span className="inline-flex items-center gap-1"><Euro className="size-4" aria-hidden />Cobrar</span>} leftLabel={<span className="inline-flex items-center gap-1">Enviado<Truck className="size-4" aria-hidden /></span>}>
          {content}
        </SwipeRow>;
  };

  return (
    <>
      {!hideList && <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button className="hidden md:inline-flex" data-tour="new-order" onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> Nuevo pedido</Button>
        {orders.length > 0 && !selecting && <p className="min-w-0 flex-1 text-xs text-muted md:hidden">Desliza: → cobrar · ← enviado</p>}
        {orders.length > 0 && (selecting
          ? <>
              <Button type="button" variant="secondary" onClick={() => setSelected(allOn ? new Set() : new Set(visibleIds))}>{allOn ? "Quitar todos" : `Seleccionar todos (${visibleIds.length})`}</Button>
              <Button type="button" variant="secondary" onClick={stopSelecting}><X className="size-4" aria-hidden /> Cancelar</Button>
            </>
          : <Button type="button" variant="secondary" onClick={() => setSelecting(true)} className="ml-auto md:ml-0"><CheckSquare className="size-4" aria-hidden /> Seleccionar</Button>)}
      </div>
      {orders.length === 0 ? (
        filtered ? <p className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-muted">No hay pedidos con estos filtros. Prueba a quitar alguno o pulsa «Nuevo pedido».</p> : (
          // Maqueta pedidos-v2/028: Buru grande y qué podrás hacer.
          <section className="ped-rise flex flex-col items-center gap-3 rounded-3xl border border-border bg-surface px-5 py-8 text-center">
            <Image src="/brand/buru-128.webp" alt="" width={128} height={128} className="ped-buru size-32" />
            <h2 className="font-display text-2xl">Aún no hay <span className="text-[var(--accent-text)]">pedidos</span></h2>
            <p className="max-w-xs text-sm text-muted">Tus pedidos de todos los chats, en un sitio. Apunta tu primera venta y aquí verás qué falta, quién te debe y cuánto llevas.</p>
            <Button type="button" data-tour="new-order" onClick={() => setCreating(true)} className="min-h-12"><Plus className="size-4" aria-hidden /> Apuntar el primer pedido</Button>
            <ul className="mt-2 flex w-full max-w-sm flex-col gap-2 text-left text-sm">
              <li className="flex items-center gap-3 rounded-2xl bg-fill px-3 py-2.5"><Shirt className="size-4 shrink-0 text-muted" aria-hidden />Qué hay que hacer y en qué estado está cada pedido</li>
              <li className="flex items-center gap-3 rounded-2xl bg-fill px-3 py-2.5"><Euro className="size-4 shrink-0 text-muted" aria-hidden />Quién te debe y desde cuándo</li>
              <li className="flex items-center gap-3 rounded-2xl bg-fill px-3 py-2.5"><Box className="size-4 shrink-0 text-muted" aria-hidden />El stock se descuenta solo</li>
            </ul>
          </section>
        )
      ) : (
        <div className={cn("flex flex-col gap-4", selecting && "mb-44 md:mb-0")}>
          {days.map((d) => (
            <section key={d.day} aria-label={formatDate(d.day)}>
              <h3 className="mb-1.5 flex items-baseline justify-between px-1 text-sm">
                <span className="font-semibold">{dayLabel(d.day, today, diffDays, formatDate)}</span>
                <span className="num text-xs text-muted">{[dayLabel(d.day, today, diffDays, formatDate) !== formatDate(d.day) ? formatDate(d.day) : null, d.orders.length > 1 ? formatEUR(d.total) : null].filter(Boolean).join(" · ")}</span>
              </h3>
              <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
                {d.orders.map((o, i) => row(o, i))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {selecting && (
        <div role="toolbar" aria-label="Acciones con los pedidos seleccionados"
          className="glass ped-rise fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 flex flex-col gap-2 rounded-3xl p-3 md:sticky md:inset-x-auto md:bottom-4 md:mt-3 md:flex-row md:items-center">
          <span className="flex items-baseline justify-between gap-2 px-1 text-sm font-medium md:mr-auto md:flex-col md:items-start md:gap-0">
            <span className="tabular-nums">{chosen.length ? `${plural(chosen.length)} seleccionado${chosen.length === 1 ? "" : "s"}` : "Elige pedidos"}</span>
            {chosen.length > 0 && <span className="num text-xs text-muted">{formatEUR(chosenTotal)}</span>}
          </span>
          <div className="grid grid-cols-3 gap-2 md:flex">
            <button type="button" disabled={busy || !chosen.length} onClick={() => bulkStatus("enviado")} className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl bg-fill px-3 text-xs font-semibold disabled:opacity-50 md:min-h-11 md:flex-row md:gap-1.5 md:text-sm"><Truck className="size-5 md:size-4" aria-hidden />Enviados</button>
            <button type="button" disabled={busy || !chosen.length} onClick={bulkPaid} className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl bg-fill px-3 text-xs font-semibold disabled:opacity-50 md:min-h-11 md:flex-row md:gap-1.5 md:text-sm"><Euro className="size-5 md:size-4" aria-hidden />Pagados</button>
            <button type="button" disabled={busy || !chosen.length} onClick={() => setStatusSheet(true)} className="key-primary flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-3 text-xs font-semibold disabled:opacity-50 md:min-h-11 md:flex-row md:gap-1.5 md:text-sm"><ListChecks className="size-5 md:size-4" aria-hidden />Estado…</button>
          </div>
        </div>
      )}
      <Sheet open={statusSheet} onClose={() => setStatusSheet(false)} title={`¿A qué estado pasan ${chosen.length === 1 ? "este" : `estos ${chosen.length}`}?`}>
        {/* Maqueta pedidos-v2/020: los estados en grande; el stock se ajusta solo con cada cambio. */}
        <p className="mb-3 text-sm text-muted">El stock se ajusta solo con cada cambio. Podrás deshacerlo.</p>
        <ul className="flex flex-col gap-2">
          {ORDER_STATUSES.map((x) => {
            const Icon = ORDER_ICON[x];
            return (
              <li key={x}>
                <button type="button" disabled={busy || !chosen.length} onClick={() => { setStatusSheet(false); bulkStatus(x); }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-surface px-4 text-left font-medium transition-transform active:scale-[0.98]">
                  <span className="flex size-9 items-center justify-center rounded-xl" style={{ backgroundColor: toneFill(x, 22), color: toneText(x) }}><Icon className="size-5" aria-hidden /></span>
                  {ORDER_STATUS_LABEL[x]}
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
      </>}

      {menu && (() => {
        const o = menu.order;
        const st = payStatus(o);
        const item = "flex min-h-11 items-center gap-2 rounded-xl px-3 text-left font-medium hover:bg-fill";
        return (
          <>
            <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label="Cerrar menú" onClick={() => setMenu(null)} />
            <div role="menu" aria-label="Estado de pago" className="ped-menu fixed z-50 flex w-60 flex-col rounded-2xl border border-border bg-[var(--color-sheet)] p-1.5 text-sm shadow-xl" style={{ top: menu.top ?? undefined, bottom: menu.bottom ?? undefined, right: menu.right }}>
              {st !== "paid" && <button type="button" role="menuitem" className={item} onClick={() => { setMenu(null); setPay(o, "paid"); }}><CircleCheck className="size-4 text-good" aria-hidden />Marcar como pagado</button>}
              {st !== "paid" && <button type="button" role="menuitem" className={item} onClick={() => { setMenu(null); setPaying(o); }}><Wallet className="size-4 text-muted" aria-hidden />Apuntar otro cobro</button>}
              {st !== "pending" && <button type="button" role="menuitem" className={cn(item, "text-bad")} onClick={() => { setMenu(null); setPay(o, "pending"); }}><X className="size-4" aria-hidden />Marcar no pagado</button>}
            </div>
          </>
        );
      })()}

      {/* Móvil: siempre a mano, encima de la barra inferior. */}
      {!selecting && <button type="button" onClick={() => setCreating(true)} aria-label="Nuevo pedido" data-tour="new-order"
        className="key-primary fixed right-4 z-30 inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold shadow-lg transition-transform active:scale-95 md:hidden"
        style={{ bottom: "calc(5rem + env(safe-area-inset-bottom))" }}>
        <Plus className="size-5" aria-hidden /> Nuevo pedido
      </button>}

      <Sheet open={creating} onClose={() => setCreating(false)} title="Nuevo pedido" variant="panel">
        {creating && (
          <OrderForm key="new" businessId={businessId} order={null} products={products} stock={stock} feeRules={feeRules} channels={channels} aiPaste={aiPaste} sourcePosts={sourcePosts} today={today} prefill={prefill ?? undefined}
            onDone={(id) => { setCreating(false); if (id) go({ nuevo: id, abrir: null }); router.refresh(); }} />
        )}
      </Sheet>
      <Sheet open={!!openOrder} onClose={closeDetail} title="Detalle del pedido" variant="panel">
        {openOrder && <OrderForm key={openOrder.id} businessId={businessId} order={openOrder} products={products} stock={stock} feeRules={feeRules} channels={channels} sourcePosts={sourcePosts} business={business} contact={openContact} today={today} onDone={() => { closeDetail(); router.refresh(); }} />}
      </Sheet>
      <Sheet open={!!paying} onClose={() => setPaying(null)} title={`Cobro de ${paying?.customer ?? (paying?.order_number ? `pedido ${paying.order_number}` : "este pedido")}`}>
        {paying && <PaymentForm order={paying} today={today} onDone={() => { setPaying(null); router.refresh(); }} />}
      </Sheet>
    </>
  );
}
