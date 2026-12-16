import Link from "next/link";
import { ChevronLeft, Download, Upload } from "lucide-react";
import { DebtsView, OwedSummary, UnreviewedBanner } from "@/components/orders/debts";
import { OrderFilters } from "@/components/orders/order-filters";
import { OrdersView } from "@/components/orders/orders-view";
import { getBusiness, getOrder, listProducts, PAGE_SIZE } from "@/lib/data";
import { addMonths, startOfMonth, todayISO } from "@/lib/dates";
import { formatEUR } from "@/lib/money";
import { StatusChips } from "@/components/orders/status-chips";
import { countByStatus, countUnreviewed, filteredOrderAmounts, getCollections, getOrderWithPayments, listDueOrders, listFeeRules, listOrdersFiltered, orderFacets, customerContact, type OrderWithPayments } from "@/lib/orders/data";
import { debtors, filteredTotals, hasFilters, parseOrderFilters, receivables } from "@/lib/orders/payments";
import { ORDER_STATUSES } from "@/lib/schemas";
import { loadStockLinkContext } from "@/lib/stock/service";
import { suggestChannels } from "@/lib/onboarding/plan";
import { Suspense } from "react";
import { AdSlot } from "@/components/billing/ad-slot";
import { Paywall } from "@/components/billing/paywall";
import { limitDenied } from "@/lib/billing/limits-server";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { sourcePostOptions } from "@/lib/creator/data";

export const metadata = { title: "Pedidos" };

type SP = Record<string, string | undefined>;
const UUID = /^[0-9a-f-]{36}$/i;

/** Las partes de cobros no deben tumbar la lista (p. ej. una vista previa con la base aún sin la migración de cobros). */
async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try { return await p; } catch (e) { console.error("[pedidos]", e instanceof Error ? e.message : e); return fallback; }
}

export default async function PedidosPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const today = todayISO();
  const limit = Math.min(Math.max(parseInt(sp.limite ?? "", 10) || PAGE_SIZE, PAGE_SIZE), 2000);
  const filters = parseOrderFilters(sp, today, ORDER_STATUSES);
  const debtsView = sp.vista === "deudas";
  const openId = sp.abrir && UUID.test(sp.abrir) ? sp.abrir : null;

  const [orders, products, openOrder, due, unreviewed, facets, collections, stock, statusCounts, business, feeRules] = await Promise.all([
    listOrdersFiltered(id, filters, limit),
    listProducts(id),
    openId ? safe<OrderWithPayments | null>(getOrderWithPayments(id, openId), null).then(async (o) => o ?? (await getOrder(id, openId)) as OrderWithPayments | null) : Promise.resolve(null),
    safe(listDueOrders(id), []),
    safe(countUnreviewed(id), 0),
    orderFacets(id),
    debtsView ? safe(getCollections(startOfMonth(addMonths(today, -11)), today, id), []) : Promise.resolve([]),
    safe(loadStockLinkContext(id), null),
    debtsView ? Promise.resolve({}) : safe(countByStatus(id, filters, ORDER_STATUSES), {}),
    safe(getBusiness(id), null),
    safe(listFeeRules(id), []),
  ]);
  // Plan Gratis al llegar al límite de pedidos del mes: el muro amable arriba (lo apuntado sigue ahí; solo no se crean más).
  const orderLimit = debtsView ? null : await safe(limitDenied("ordersPerMonth"), null);
  // Totales: con filtros (lo filtrado) o, si el negocio tiene comisiones por canal, también sin filtros (todos los pedidos).
  // Sin reglas y sin filtros no aparece nada nuevo.
  const hasFees = feeRules.length > 0;
  // El nº de pedidos y el importe van en la cabecera (pedidos-v2/002); el cuadro de cifras (con filtros o comisiones) lleva solo el resto.
  const amounts = !debtsView ? await safe(filteredOrderAmounts(id, filters), null) : null;
  const showTotals = hasFilters(filters) || hasFees;
  // Negocio sin pedidos (y sin filtros): solo el estado vacío, sin casillas, deudas ni buscador a cero.
  const blank = !debtsView && orders.length === 0 && !hasFilters(filters) && due.length === 0 && unreviewed === 0;
  // Recordar pago desde el detalle: si el pedido no tiene contacto, el más reciente de otros pedidos del mismo cliente.
  const openContact = openOrder ? await safe(customerContact(id, openOrder.customer), null) : null;
  const bizInfo = business ? { name: business.name, paymentNote: business.payment_note } : null;
  const owed = receivables(due, today);
  // «¿De qué publicación vino?» (atribución, plan Pro): publicaciones recientes; null = no se enseña el campo.
  const sourcePosts = (await getEntitlements()).can("attribution") ? await safe(sourcePostOptions(id, openOrder?.source_post_id), []) : null;
  const totals = amounts ? filteredTotals(amounts.map((r) => ({ ...r, paid_cents: Number(r.paid_cents), due_cents: Number(r.due_cents ?? 0) }))) : null;

  const keep = (extra: SP) => {
    const all: SP = { ...sp, abrir: undefined, nuevo: undefined, ...extra };
    const out = new URLSearchParams();
    for (const [k, v] of Object.entries(all)) if (v) out.set(k, v);
    return out.toString();
  };
  const more = keep({ limite: String(limit + PAGE_SIZE) });

  return (
    <div className="flex flex-col gap-4 pb-20 md:pb-0">
      {debtsView ? (
        <>
          <Link href={`?${keep({ vista: undefined })}`} scroll={false} className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold text-[var(--accent-text)]"><ChevronLeft className="size-4" aria-hidden /> Ver pedidos</Link>
          {unreviewed > 0 && <UnreviewedBanner businessId={id} count={unreviewed} />}
          <DebtsView businessId={id} debtors={debtors(due, today)} aging={owed.aging} collections={collections} businessName={bizInfo?.name} paymentNote={bizInfo?.paymentNote} />
        </>
      ) : (
        <>
          {orderLimit && <Paywall feature={orderLimit.upgrade} reason={orderLimit.error} title="Pedidos de este mes" />}
          {!blank && <StatusChips counts={statusCounts} statuses={ORDER_STATUSES} current={filters.status} amountCents={totals ? totals.totalCents : null} hrefFor={(st) => `?${keep({ estado: st ?? undefined, limite: undefined })}`} />}
          {!blank && <OwedSummary totalCents={owed.totalCents} count={owed.count} oldestDays={owed.oldestDays} href={`?${keep({ vista: "deudas" })}`} />}
          {unreviewed > 0 && <UnreviewedBanner businessId={id} count={unreviewed} />}
          {!blank && <OrderFilters businessId={id} customers={facets.customers} channels={facets.channels} products={products.map((p) => p.name)} />}
          {totals && showTotals && (
            <dl className={`grid gap-x-2 gap-y-3 rounded-2xl border border-border bg-surface p-4 text-sm ${totals.feeCents > 0 || hasFees ? "grid-cols-2 md:grid-cols-4" : "grid-cols-3"}`}>
              <div><dt className="text-xs text-muted">Cobrado</dt><dd className="num text-base font-semibold text-income">{formatEUR(totals.paidCents)}</dd></div>
              <div><dt className="text-xs text-muted">Pendiente</dt><dd className="num text-base font-semibold text-bad">{formatEUR(totals.dueCents)}</dd></div>
              {(totals.feeCents > 0 || hasFees) && <div><dt className="text-xs text-muted">Comisiones</dt><dd className="num text-base font-semibold">−{formatEUR(totals.feeCents)}</dd></div>}
              <div><dt className="text-xs text-muted">Beneficio</dt><dd className={`num text-base font-semibold ${totals.profitCents >= 0 ? "text-good" : "text-bad"}`}>{formatEUR(totals.profitCents)}</dd></div>
            </dl>
          )}
        </>
      )}

      <OrdersView businessId={id} orders={debtsView ? [] : orders} products={products} today={today} openOrder={openOrder} openContact={openContact} showFees={hasFees} channels={suggestChannels(facets.channels, business?.kind)} aiPaste={(await getEntitlements()).can("aiPasteOrder")} highlightId={sp.nuevo && UUID.test(sp.nuevo) ? sp.nuevo : null} hideList={debtsView} filtered={hasFilters(filters)} stock={stock} feeRules={feeRules} business={bizInfo} sourcePosts={sourcePosts}
        prefill={sp.crear === "1" ? { customer: sp.para?.slice(0, 120), channel: sp.via?.slice(0, 60) } : null} />
      {!debtsView && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm">
          {blank ? <span /> : orders.length >= limit ? <Link href={`?${more}`} scroll={false} className="inline-flex min-h-11 items-center font-semibold text-[var(--accent-text)]">Ver más pedidos</Link> : <span className="text-muted">{orders.length} pedidos</span>}
          <span className="flex items-center gap-4">
            <Link href={`/negocios/${id}/pedidos/importar`} className="inline-flex min-h-11 md:min-h-10 items-center gap-1.5 text-muted hover:text-foreground"><Upload className="size-4" aria-hidden /> Importar</Link>
            {!blank && <a href={`/api/export/pedidos?negocio=${id}`} className="inline-flex min-h-11 md:min-h-10 items-center gap-1.5 text-muted hover:text-foreground"><Download className="size-4" aria-hidden /> Exportar CSV</a>}
          </span>
        </div>
      )}
      {!debtsView && !openOrder && <Suspense fallback={null}><AdSlot placement="orders" /></Suspense>}
    </div>
  );
}
