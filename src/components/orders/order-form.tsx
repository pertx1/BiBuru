"use client";

import { Link2, Link2Off, Plus, Shirt, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteOrder, saveOrder, type OrderPayload } from "@/app/(app)/negocios/actions";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { Order, Product } from "@/lib/data";
import { formatDecimal, formatEUR, orderTotals, toCents } from "@/lib/money";
import { ORDER_STATUSES, ORDER_STATUS_LABEL } from "@/lib/constants";
import type { OrderWithPayments } from "@/lib/orders/data";
import type { Contact } from "@/lib/orders/reminder";
import { describeFee, feeFor, matchFeeRule, type FeeRule } from "@/lib/orders/fees";
import { effectsText, resolveLineStock, type StockLinkContext } from "@/lib/stock/link";
import { GARMENT_KINDS, GARMENT_KIND_LABEL, isHoodieModel, type Catalog } from "@/lib/production/catalog";
import { resolveStockEffect } from "@/lib/production/stock";
import { cn } from "@/lib/utils";
import { OrderPayments } from "./order-payments";
import { PasteOrder } from "./paste-order";
import type { PasteResult } from "@/lib/orders/paste";
import { ORDER_ICON, initials } from "./tone";
import { formatDate } from "@/lib/dates";
import { Paywall } from "@/components/billing/paywall";
import type { PaidFeature } from "@/lib/billing/plans";

type Line = { key: string; product_id: string | null; stock_key: string; product_name: string; color: string; size: string; garment: string; quantity: string; unit_price: string; unit_cost: string };

const newLine = (): Line => ({ key: crypto.randomUUID(), product_id: null, stock_key: "", product_name: "", color: "", size: "", garment: "", quantity: "1", unit_price: "", unit_cost: "" });

/** Líneas guardadas antes de marcar la prenda: se propone lo que se deducía (sudadera / camiseta), o nada si no había prenda. */
function guessGarment(i: { product_name: string; color: string | null; size: string | null; stock_key?: string | null }, catalog: Catalog | null): string {
  if (!catalog) return "";
  const [kind, model] = (i.stock_key ?? "").split("|");
  const m = kind === "tshirt" ? model : resolveStockEffect({ product_name: i.product_name, color: i.color, size: i.size ?? "M" }, catalog, { shirt: [], design: [] }).tshirt?.model;
  return m ? (isHoodieModel(m) ? "sudadera" : "camiseta") : "";
}

/** Borrador del pedido nuevo (si sales a medias se conserva en este dispositivo). */
type Draft = { fields: Record<string, string>; lines: Line[]; paste?: { paid: boolean; warnings: string[] } };
export const draftKey = (businessId: string) => `biburu:pedido-borrador:${businessId}`;
function readDraft(businessId: string): Draft | null {
  try { const d = JSON.parse(localStorage.getItem(draftKey(businessId)) ?? "null") as Draft | null; return d && Array.isArray(d.lines) ? d : null; } catch { return null; }
}
/** Pedido propuesto por la IA desde un chat pegado → borrador del formulario (se revisa y se guarda a mano). */
function pasteToDraft(r: PasteResult, today: string): Draft {
  return {
    fields: { ...r.fields, order_date: today, status: "sin_hacer", order_number: "" },
    lines: (r.lines.length ? r.lines : [{ product_id: null, product_name: "", color: "", size: "", garment: "", quantity: "1", unit_price: "", unit_cost: "" }]).map((l) => ({ ...l, key: crypto.randomUUID(), stock_key: "" })),
    paste: { paid: r.paid, warnings: r.warnings },
  };
}
export function clearDraft(businessId: string) { try { localStorage.removeItem(draftKey(businessId)); } catch { /* sin almacenamiento */ } }

export function orderToPayload(o: Order): OrderPayload {
  return {
    id: o.id, business_id: o.business_id, order_date: o.order_date, order_number: o.order_number ?? undefined,
    customer: o.customer ?? undefined, channel: o.channel ?? undefined, status: o.status as OrderPayload["status"], notes: o.notes ?? undefined,
    customer_phone: o.customer_phone ?? undefined, customer_instagram: o.customer_instagram ?? undefined, customer_email: o.customer_email ?? undefined,
    source_post_id: o.source_post_id ?? undefined,
    items: o.order_items.map((i) => ({
      product_id: i.product_id, stock_key: i.stock_key, product_name: i.product_name, color: i.color ?? undefined, size: i.size ?? undefined, garment: i.garment ?? undefined,
      quantity: i.quantity, unit_price: formatDecimal(i.unit_price_cents), unit_cost: formatDecimal(i.unit_cost_cents),
    })),
  };
}

type FormProps = {
  businessId: string; order: (Order & Partial<Pick<OrderWithPayments, "order_payments">>) | null; products: Product[]; today: string; onDone: (savedId?: string) => void;
  prefill?: { customer?: string; channel?: string };
  /** Inventario del negocio: cada línea se elige de aquí (y descuenta del stock). null = sin inventario. */
  stock?: StockLinkContext | null;
  /** Comisiones por canal del negocio: vista previa de la comisión (la que cuenta la calcula la base de datos al guardar). */
  feeRules?: FeeRule[] | null;
  /** Nombre y «Cómo pagarme» del negocio, para «Recordar pago». */
  business?: { name: string; paymentNote: string | null } | null;
  /** Contacto más reciente del cliente en otros pedidos (para «Recordar pago» si este no tiene el suyo). */
  contact?: Contact | null;
  /** Canales sugeridos: los usados en el negocio y los típicos de su tipo. */
  channels?: string[];
  /** «Pegar conversación» (IA): true = el plan lo incluye; false = se enseña el muro de pago; undefined = no se ofrece. */
  aiPaste?: boolean;
  /** «¿De qué publicación vino?»: publicaciones recientes (con su código). null = sin atribución en el plan (no se enseña). */
  sourcePosts?: { id: string; title: string; scheduled_at: string | null; code: string | null }[] | null;
};

/** «Descartar» el borrador vuelve a montar el formulario en blanco. */
export function OrderForm(props: FormProps) {
  const [k, setK] = useState(0);
  const onPasted = (r: PasteResult) => {
    try { localStorage.setItem(draftKey(props.businessId), JSON.stringify(pasteToDraft(r, props.today))); } catch { /* sin almacenamiento */ }
    setK((n) => n + 1);
  };
  return <OrderFormInner key={k} {...props} onPasted={onPasted} onDiscard={() => { clearDraft(props.businessId); setK((n) => n + 1); }} />;
}

function OrderFormInner({ businessId, order, products, today, onDone, onDiscard, onPasted, prefill, stock = null, feeRules = null, business = null, contact = null, channels = [], aiPaste, sourcePosts = null }: FormProps & { onDiscard: () => void; onPasted: (r: PasteResult) => void }) {
  const toast = useToast();
  const [draft] = useState<Draft | null>(() => (order ? null : readDraft(businessId)));
  const v = (k: string, fallback: string) => draft?.fields[k] ?? fallback;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [upgrade, setUpgrade] = useState<PaidFeature | null>(null);
  const [garmentErr, setGarmentErr] = useState<string | null>(null);
  const catalog = stock?.production?.catalog ?? null;
  // Negocio con prendas: en cada línea hay que marcar camiseta, sudadera u otro.
  const askGarment = !!catalog?.models.length;
  const [lines, setLines] = useState<Line[]>(
    draft ? draft.lines.map((l) => ({ ...l, stock_key: l.stock_key ?? "", garment: l.garment ?? "" })) : order && order.order_items.length
      ? order.order_items.map((i) => ({
          key: i.id, product_id: i.product_id, stock_key: i.stock_key ?? "", product_name: i.product_name, color: i.color ?? "", size: i.size ?? "",
          garment: i.garment ?? guessGarment(i, catalog),
          quantity: String(i.quantity), unit_price: formatDecimal(i.unit_price_cents), unit_cost: formatDecimal(i.unit_cost_cents),
        }))
      : [newLine()],
  );

  const [channel, setChannel] = useState(() => v("channel", order?.channel ?? prefill?.channel ?? ""));
  const totals = orderTotals(
    lines.map((l) => ({ quantity: Math.max(parseInt(l.quantity, 10) || 0, 0), unitPriceCents: toCents(l.unit_price) ?? 0, unitCostCents: toCents(l.unit_cost) ?? 0 })),
  );

  // Comisión del canal: en vivo con las reglas del negocio; sin reglas cargadas, la guardada en el pedido.
  const feeRule = feeRules ? matchFeeRule(channel, feeRules) : null;
  const fee = feeRules ? feeFor(totals.totalCents, feeRule) : order && order.channel === channel ? Number(order.fee_cents ?? 0) : 0;
  const hasContact = !!(order?.customer_phone || order?.customer_instagram || order?.customer_email || draft?.fields.customer_phone || draft?.fields.customer_instagram || draft?.fields.customer_email);

  const setLine = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  // Pedido anterior al descuento automático: solo descuentan las líneas a las que elijas un artículo (ver `saveOrder`).
  const legacy = !!order && order.order_items.length > 0 && order.order_items.every((i) => i.stock_effects == null && i.stock_key == null);
  const effectsOf = (l: Line) => (stock && (!legacy || l.stock_key) ? resolveLineStock({ ...l, quantity: parseInt(l.quantity, 10) || 0 }, stock) : []);

  /** Elegir un artículo del inventario: lo vincula y, si la línea estaba vacía, rellena el nombre (y la talla de la prenda). */
  function onStockPick(key: string, stockKey: string) {
    const opt = stock?.options.find((o) => o.key === stockKey);
    setLines((ls) => ls.map((l) => {
      if (l.key !== key) return l;
      if (!opt) return { ...l, stock_key: "" };
      const [, a, b] = stockKey.split("|");
      const name = l.product_name.trim() ? l.product_name : opt.group === "prendas" ? opt.label.replace(new RegExp(` ${b}$`), "") : opt.label;
      // Una prenda elegida del stock ya dice si es camiseta o sudadera.
      const garment = opt.group === "prendas" ? (isHoodieModel(a) ? "sudadera" : "camiseta") : l.garment;
      return { ...l, stock_key: stockKey, garment, product_name: name.slice(0, 80), size: opt.group === "prendas" && !l.size ? b : l.size, color: opt.group === "prendas" && !l.color ? a : l.color };
    }));
  }

  /** Al elegir un producto del catálogo se rellenan precio y coste si estaban vacíos. */
  function onProductName(key: string, name: string) {
    const match = products.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
    setLines((ls) =>
      ls.map((l) => {
        if (l.key !== key) return l;
        if (!match) return { ...l, product_name: name, product_id: null };
        return {
          ...l, product_name: match.name, product_id: match.id,
          unit_price: l.unit_price === "" ? formatDecimal(match.price_cents) : l.unit_price,
          unit_cost: l.unit_cost === "" ? formatDecimal(match.cost_cents) : l.unit_cost,
        };
      }),
    );
  }

  /** Antes de enviar (si no, React vacía el formulario aunque no se guarde): cada línea tiene que decir qué prenda es. */
  function checkGarments(e: React.FormEvent<HTMLFormElement>) {
    if (!askGarment) return;
    const missing = lines.findIndex((l) => !l.garment);
    if (missing < 0) return;
    e.preventDefault();
    setError(`Marca en la línea ${missing + 1} si es camiseta, sudadera u otro.`);
    setGarmentErr(lines[missing].key);
    document.getElementById(`garment-${lines[missing].key}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function submit(fd: FormData) {
    const payload: OrderPayload = {
      id: order?.id, business_id: businessId, order_date: String(fd.get("order_date")),
      order_number: String(fd.get("order_number") ?? ""), customer: String(fd.get("customer") ?? ""),
      channel: String(fd.get("channel") ?? ""), status: String(fd.get("status")) as OrderPayload["status"], notes: String(fd.get("notes") ?? ""),
      customer_phone: String(fd.get("customer_phone") ?? "").trim(), customer_instagram: String(fd.get("customer_instagram") ?? "").trim(),
      customer_email: String(fd.get("customer_email") ?? "").trim(),
      source_post_id: sourcePosts ? String(fd.get("source_post_id") ?? "") : undefined,
      items: lines.map((l) => ({
        product_id: l.product_id, stock_key: l.stock_key || null, product_name: l.product_name, color: l.color, size: l.size, garment: l.garment || null,
        quantity: l.quantity, unit_price: l.unit_price, unit_cost: l.unit_cost,
      })),
    };
    start(async () => {
      const r = await saveOrder(payload);
      if (r.ok) { if (!order) clearDraft(businessId); if (r.warning) toast({ message: r.warning }); onDone(r.id); }
      else { setUpgrade(r.upgrade ?? null); setError(r.error); }
    });
  }

  function remove() {
    if (!order) return;
    const snapshot = orderToPayload(order);
    start(async () => {
      const r = await deleteOrder(order.id);
      if (!r.ok) return setError(r.error);
      onDone();
      toast({ message: "Pedido eliminado", actionLabel: "Deshacer", onAction: () => void saveOrder(snapshot) });
    });
  }

  const formRef = useRef<HTMLFormElement>(null);
  const channelRef = useRef<HTMLInputElement>(null);
  const dirty = useRef(false);
  // Las líneas viven en el estado: se guardan en el borrador cuando cambian (solo si ya se ha tocado algo).
  useEffect(() => { if (dirty.current && formRef.current) saveDraft(formRef.current, lines); }, [lines]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Guarda el borrador del pedido nuevo con cada cambio. */
  function saveDraft(form: HTMLFormElement, ls = lines) {
    if (order) return;
    const fields = Object.fromEntries([...new FormData(form).entries()].map(([k, x]) => [k, String(x)]));
    try { localStorage.setItem(draftKey(businessId), JSON.stringify({ fields, lines: ls })); } catch { /* sin almacenamiento */ }
  }

  /** Elegir un canal sugerido: rellena el campo (no controlado) y guarda el borrador como si se hubiera escrito. */
  function pickChannel(c: string) {
    if (channelRef.current) channelRef.current.value = c;
    setChannel(c);
    if (formRef.current) { dirty.current = true; saveDraft(formRef.current); }
  }

  return (
    <form ref={formRef} action={submit} onSubmit={checkGarments} onChange={(e) => { dirty.current = true; saveDraft(e.currentTarget); }} className="flex flex-col gap-4">
      {!order && aiPaste !== undefined && !draft?.paste && <PasteOrder businessId={businessId} allowed={aiPaste} channels={channels} onFilled={onPasted} />}
      {draft?.paste ? (
        <div role="status" className="rounded-2xl border border-border bg-surface px-3.5 py-3 text-sm">
          <p className="flex items-center justify-between gap-2"><span className="font-semibold">Rellenado desde la conversación. Revísalo y guarda.</span>
            <button type="button" className="min-h-11 shrink-0 text-xs font-semibold underline md:min-h-10" onClick={onDiscard}>Descartar</button></p>
          {draft.paste.paid && <p className="mt-1 text-[var(--good)]">El chat dice que ya ha pagado: al guardarlo, márcalo como cobrado.</p>}
          {draft.paste.warnings.length > 0 && <ul className="mt-1 list-disc pl-5 text-muted">{draft.paste.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
        </div>
      ) : draft && <p className="flex items-center justify-between gap-2 rounded-lg bg-fill px-3 py-2 text-sm">Borrador recuperado.
        <button type="button" className="min-h-11 md:min-h-10 text-xs font-semibold underline" onClick={onDiscard}>Descartar</button></p>}
      {order && (
        <header className="flex items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-fill text-base font-semibold" aria-hidden>{initials(order.customer)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-xl">{order.customer || (order.order_number ? `Pedido ${order.order_number}` : "Sin cliente")}</p>
            <p className="truncate text-sm text-muted">{[order.order_number ? `#${order.order_number}` : null, order.channel, formatDate(order.order_date)].filter(Boolean).join(" · ")}</p>
          </div>
          <span className="num shrink-0 text-xl font-semibold">{formatEUR(order.total_cents)}</span>
        </header>
      )}
      {order && <OrderPayments order={order} today={today} business={business} contact={contact} />}
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Estado</legend>
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border bg-surface p-1.5 md:grid-cols-6">
          {ORDER_STATUSES.map((st) => {
            const Icon = ORDER_ICON[st];
            return (
              <label key={st} className="ped-status-tile relative flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-xs font-medium text-muted transition-transform active:scale-95 has-[:checked]:font-semibold has-[:checked]:text-[var(--accent-foreground)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--ring)]">
                <input type="radio" name="status" value={st} defaultChecked={v("status", order?.status ?? "sin_hacer") === st} className="peer sr-only" />
                <span className="key-primary absolute inset-0 rounded-xl opacity-0 transition-opacity peer-checked:opacity-100" aria-hidden />
                <Icon className={cn("relative size-5", `ped-ico-${st}`)} aria-hidden /><span className="relative">{ORDER_STATUS_LABEL[st]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Cliente" htmlFor="o-customer" className="col-span-2"><Input id="o-customer" name="customer" defaultValue={v("customer", order?.customer ?? prefill?.customer ?? "")} maxLength={120} autoComplete="off" /></Field>
        <Field label="Fecha" htmlFor="o-date"><Input id="o-date" name="order_date" type="date" defaultValue={v("order_date", order?.order_date ?? today)} required /></Field>
        <Field label="Nº de pedido" htmlFor="o-number"><Input id="o-number" name="order_number" defaultValue={v("order_number", order?.order_number ?? "")} maxLength={40} autoComplete="off" /></Field>
        <Field label="Canal" htmlFor="o-channel" className="col-span-2"><Input ref={channelRef} id="o-channel" name="channel" list={channels.length ? "o-channels" : undefined} defaultValue={v("channel", order?.channel ?? prefill?.channel ?? "")} onChange={(e) => setChannel(e.target.value)} maxLength={60} placeholder="Instagram, web, Vinted…" autoComplete="off" aria-describedby="o-channel-hint" />
          {channels.length > 0 && <>
            <datalist id="o-channels">{channels.map((c) => <option key={c} value={c} />)}</datalist>
            {/* Sugerencias: los canales ya usados en el negocio y los típicos de su tipo. Un toque rellena el campo. */}
            <span className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Canales sugeridos">
              {channels.slice(0, 8).map((c) => (
                <button key={c} type="button" onClick={() => pickChannel(c)} aria-pressed={channel.trim().toLowerCase() === c.toLowerCase()}
                  className={cn("min-h-11 rounded-full border px-3 text-sm md:min-h-8 md:text-xs", channel.trim().toLowerCase() === c.toLowerCase() ? "border-accent bg-accent/15 font-semibold text-foreground" : "border-border text-muted hover:text-foreground")}>{c}</button>
              ))}
            </span>
          </>}
          <span id="o-channel-hint" className="mt-1 block text-xs text-muted">Si el canal es «web», el pedido sale como pagado solo.</span></Field>
      </div>

      <details open={hasContact} className="rounded-lg border border-border px-3 [&[open]]:pb-3">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">Contacto del cliente <span className="ml-1 font-normal text-muted">(opcional, para recordar pagos)</span></summary>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Teléfono" htmlFor="o-phone"><Input id="o-phone" name="customer_phone" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("customer_phone", order?.customer_phone ?? "")} maxLength={20} placeholder="600 000 000" /></Field>
          <Field label="Instagram" htmlFor="o-ig"><Input id="o-ig" name="customer_instagram" autoComplete="off" autoCapitalize="none" defaultValue={v("customer_instagram", order?.customer_instagram ? `@${order.customer_instagram}` : "")} maxLength={31} placeholder="@usuario" /></Field>
          <Field label="Correo" htmlFor="o-email"><Input id="o-email" name="customer_email" type="email" autoComplete="off" autoCapitalize="none" defaultValue={v("customer_email", order?.customer_email ?? "")} maxLength={254} placeholder="nombre@correo.com" /></Field>
        </div>
      </details>

      {sourcePosts && sourcePosts.length > 0 && (
        <Field label="¿De qué publicación vino? (opcional)" htmlFor="o-source" hint="Si te escribió desde un enlace con código, lo verás en el mensaje («ref. …»).">
          <Select id="o-source" name="source_post_id" defaultValue={v("source_post_id", order?.source_post_id ?? "")}>
            <option value="">No lo sé / de ninguna</option>
            {sourcePosts.map((p) => (
              <option key={p.id} value={p.id}>{[p.scheduled_at ? new Date(p.scheduled_at).toLocaleDateString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit" }) : null, p.title, p.code ? `ref. ${p.code.toUpperCase()}` : null].filter(Boolean).join(" · ")}</option>
            ))}
          </Select>
        </Field>
      )}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">Líneas del pedido</legend>
        <datalist id="products-list">{products.map((p) => <option key={p.id} value={p.name} />)}</datalist>
        {lines.map((l, idx) => (
          <div key={l.key} className="grid grid-cols-6 gap-2 rounded-2xl border border-border bg-surface p-3">
            <p className="col-span-6 flex items-center gap-2 text-sm font-medium"><span className="flex size-8 items-center justify-center rounded-lg bg-fill" aria-hidden><Shirt className="size-4" /></span>Línea {idx + 1}
              {(() => { const t = (parseInt(l.quantity, 10) || 0) * (toCents(l.unit_price) ?? 0); return t > 0 ? <span className="num ml-auto font-semibold">{formatEUR(t)}</span> : null; })()}</p>
            {stock && stock.options.length > 0 && (
              <Select aria-label={`Artículo del stock de la línea ${idx + 1}`} value={l.stock_key} onChange={(e) => onStockPick(l.key, e.target.value)} className="col-span-6">
                <option value="">{legacy ? "Pedido anterior: elige artículo" : "Artículo del stock…"}</option>
                {(["prendas", "dtf", "articulos"] as const).map((g) => {
                  const opts = stock.options.filter((o) => o.group === g);
                  return opts.length ? <optgroup key={g} label={g === "prendas" ? "Prendas" : g === "dtf" ? "DTF" : "Materiales y productos"}>{opts.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}</optgroup> : null;
                })}
              </Select>
            )}
            <Input aria-label={`Producto de la línea ${idx + 1}`} placeholder="Producto" list="products-list" value={l.product_name} onChange={(e) => onProductName(l.key, e.target.value)} className="col-span-6" maxLength={80} required />
            {askGarment && (
              <div id={`garment-${l.key}`} role="radiogroup" aria-label={`Prenda de la línea ${idx + 1}`} className={cn("col-span-6 grid grid-cols-3 gap-1 rounded-full bg-fill p-1", garmentErr === l.key && !l.garment && "ring-2 ring-[var(--bad)]")}>
                {GARMENT_KINDS.map((g) => (
                  <button key={g} type="button" role="radio" aria-checked={l.garment === g} onClick={() => { dirty.current = true; setLine(l.key, { garment: g }); }}
                    className={cn("min-h-11 rounded-full px-2 text-sm font-medium md:min-h-9", l.garment === g ? "bg-accent text-accent-foreground shadow-sm" : "text-muted")}>
                    {g === "otro" ? "Otro" : GARMENT_KIND_LABEL[g]}
                  </button>
                ))}
              </div>
            )}
            <Input aria-label="Color" placeholder="Color" value={l.color} onChange={(e) => setLine(l.key, { color: e.target.value })} className="col-span-3" maxLength={40} />
            <Input aria-label="Talla" placeholder="Talla" value={l.size} onChange={(e) => setLine(l.key, { size: e.target.value })} className="col-span-3" maxLength={20} />
            <label className="col-span-2 flex flex-col gap-1 text-xs text-muted">Cantidad
              <Input inputMode="numeric" value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value })} required />
            </label>
            <label className="col-span-2 flex flex-col gap-1 text-xs text-muted">Precio ud. (€)
              <Input inputMode="decimal" value={l.unit_price} onChange={(e) => setLine(l.key, { unit_price: e.target.value })} placeholder="0,00" required />
            </label>
            <label className="col-span-2 flex flex-col gap-1 text-xs text-muted">Coste ud. (€)
              <Input inputMode="decimal" value={l.unit_cost} onChange={(e) => setLine(l.key, { unit_cost: e.target.value })} placeholder="0,00" />
            </label>
            {stock && (() => {
              const eff = effectsOf(l);
              return (
                <p className={cn("col-span-6 flex items-start gap-1.5 rounded-xl px-2.5 py-2 text-xs", eff.length ? "bg-fill text-muted" : "bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] text-foreground")}>
                  {eff.length ? <Link2 className="mt-0.5 size-3.5 shrink-0" aria-hidden /> : <Link2Off className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
                  <span>{eff.length ? effectsText(eff) : legacy ? "Pedido anterior: no descuenta del stock" : "Sin vincular al stock: esta línea no descuenta. Elige el artículo arriba."}</span>
                </p>
              );
            })()}
            {lines.length > 1 && (
              <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="col-span-6 flex min-h-11 md:min-h-10 items-center justify-center gap-1 text-xs text-muted hover:text-danger">
                <Trash2 className="size-3.5" aria-hidden /> Quitar línea
              </button>
            )}
          </div>
        ))}
        <Button type="button" variant="secondary" onClick={() => setLines((ls) => [...ls, newLine()])}><Plus className="size-4" aria-hidden /> Añadir línea</Button>
      </fieldset>

      <Field label="Notas" htmlFor="o-notes"><Textarea id="o-notes" name="notes" defaultValue={v("notes", order?.notes ?? "")} maxLength={2000} className="min-h-16" /></Field>

      <dl className="grid grid-cols-3 gap-2 rounded-2xl border border-border bg-surface p-3 text-sm">
        <div><dt className="text-xs text-muted">Total</dt><dd className="font-semibold tabular-nums">{formatEUR(totals.totalCents)}</dd></div>
        <div><dt className="text-xs text-muted">Coste</dt><dd className="tabular-nums">{formatEUR(totals.costCents)}</dd></div>
        <div><dt className="text-xs text-muted">Beneficio</dt><dd className="font-semibold tabular-nums">{formatEUR(totals.profitCents - fee)}</dd></div>
        {(fee > 0 || feeRule) && <>
          <div className="col-span-2 border-t border-border pt-2"><dt className="text-xs text-muted">Comisión{feeRule ? ` ${feeRule.channel} (${describeFee(feeRule)})` : " del canal"}</dt><dd className="tabular-nums">−{formatEUR(fee)}</dd></div>
          <div className="border-t border-border pt-2"><dt className="text-xs text-muted">Neto</dt><dd className="font-semibold tabular-nums">{formatEUR(totals.totalCents - fee)}</dd></div>
        </>}
      </dl>

      {error && (upgrade ? <Paywall feature={upgrade} reason={error} /> : <p role="alert" className="text-sm text-danger">{error}</p>)}
      <div className="glass sticky bottom-0 -mx-4 flex items-center gap-2 rounded-t-3xl px-4 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:static md:mx-0 md:rounded-2xl md:p-2 md:pl-4">
        <Button type="submit" disabled={pending} className="min-h-12 flex-1 whitespace-nowrap px-6">{pending ? "Guardando…" : "Guardar pedido"}</Button>
        {order && <Button type="button" variant="secondary" onClick={remove} disabled={pending} aria-label="Eliminar pedido" className="min-h-12 px-3.5 sm:px-4"><Trash2 className="size-4" aria-hidden /><span className="hidden sm:inline">Eliminar</span></Button>}
      </div>
    </form>
  );
}
