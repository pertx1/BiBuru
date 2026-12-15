/**
 * Tarjeta «Mis números» (puro, sin Zod): periodos, opciones y cifras que se pintan. Las cifras salen de `stats_totals`
 * (las mismas que Estadísticas); aquí solo se comparan y se formatean. La imagen la pinta `card-image.tsx` (servidor).
 */
import { addMonths, endOfMonth, startOfMonth, type Period } from "@/lib/dates";
import { formatEUR, variationPct } from "@/lib/money";

export type CardPeriod = "this" | "last";
export type CardFormat = "story" | "post";
export const CARD_SIZES: Record<CardFormat, { width: number; height: number }> = { story: { width: 1080, height: 1920 }, post: { width: 1080, height: 1350 } };

export type CardOptions = { period: CardPeriod; format: CardFormat; hideAmounts: boolean; showName: boolean; businessId: string | null };

/** Opciones desde la URL. Por defecto: este mes, historia, importes visibles y nombre OCULTO. */
export function parseCardOptions(sp: URLSearchParams): CardOptions {
  const biz = sp.get("negocio");
  return {
    period: sp.get("periodo") === "pasado" ? "last" : "this",
    format: sp.get("formato") === "post" ? "post" : "story",
    hideAmounts: sp.get("importes") === "0",
    showName: sp.get("nombre") === "1",
    businessId: biz && /^[0-9a-f-]{36}$/i.test(biz) ? biz : null,
  };
}

export function cardQuery(o: CardOptions): string {
  const q = new URLSearchParams();
  if (o.period === "last") q.set("periodo", "pasado");
  if (o.format === "post") q.set("formato", "post");
  if (o.hideAmounts) q.set("importes", "0");
  if (o.showName) q.set("nombre", "1");
  if (o.businessId) q.set("negocio", o.businessId);
  return q.toString();
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const monthName = (iso: string) => `${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;

/**
 * Periodo y con qué se compara. «Este mes» va del día 1 a hoy y se compara con los MISMOS días del mes anterior
 * (justo: no se compara medio mes con un mes entero). «Mes pasado», entero contra el anterior entero.
 */
export function cardPeriods(today: string, which: CardPeriod): { current: Period; previous: Period; label: string } {
  if (which === "last") {
    const start = startOfMonth(addMonths(today, -1));
    const prev = startOfMonth(addMonths(today, -2));
    return { current: { from: start, to: endOfMonth(start) }, previous: { from: prev, to: endOfMonth(prev) }, label: monthName(start) };
  }
  const start = startOfMonth(today);
  const prevStart = startOfMonth(addMonths(today, -1));
  const day = Math.min(+today.slice(8, 10), +endOfMonth(prevStart).slice(8, 10));
  return { current: { from: start, to: today }, previous: { from: prevStart, to: `${prevStart.slice(0, 8)}${String(day).padStart(2, "0")}` }, label: `${monthName(start)} (hasta el ${+today.slice(8, 10)})` };
}

export type CardTotals = { income: number; expense: number; orders: number };
export type CardMetric = { label: string; value: string; delta: string | null; good: boolean | null };
export type CardModel = { title: string; period: string; name: string | null; metrics: CardMetric[]; streak: number; streakLabel: string; hideAmounts: boolean };

/** «+18 %», «−5 %», «Nuevo» (antes 0 y ahora algo), null si no hay nada que comparar. */
export function deltaText(current: number, previous: number): { text: string | null; good: boolean | null } {
  const raw = variationPct(current, previous);
  const pct = raw === null ? null : Math.round(raw);
  if (pct === null) return current > 0 ? { text: "Nuevo", good: true } : { text: null, good: null };
  if (pct === 0) return { text: "= 0 %", good: null };
  return { text: `${pct > 0 ? "+" : "−"}${Math.abs(pct).toLocaleString("es-ES")} %`, good: pct > 0 };
}

/** Beneficio negativo: la variación se calcula sobre el valor con signo (de −100 a −50 es mejorar). */
function profitDelta(cur: number, prev: number): { text: string | null; good: boolean | null } {
  if (prev === 0) return cur === 0 ? { text: null, good: null } : { text: cur > 0 ? "Nuevo" : null, good: cur > 0 ? true : null };
  const pct = Math.round(((cur - prev) / Math.abs(prev)) * 100);
  if (pct === 0) return { text: "= 0 %", good: null };
  return { text: `${pct > 0 ? "+" : "−"}${Math.abs(pct).toLocaleString("es-ES")} %`, good: pct > 0 };
}

export function cardModel(o: { label: string; name: string | null; current: CardTotals; previous: CardTotals; streak: number; hideAmounts: boolean; showName: boolean }): CardModel {
  const c = o.current, p = o.previous;
  const profit = c.income - c.expense, prevProfit = p.income - p.expense;
  const sales = deltaText(c.income, p.income);
  const prof = profitDelta(profit, prevProfit);
  const ord = deltaText(c.orders, p.orders);
  const amount = (cents: number) => formatEUR(cents).replace(/,00\s?€$/, " €");
  const metrics: CardMetric[] = o.hideAmounts
    ? [
      { label: "Ventas", value: sales.text ?? "—", delta: null, good: sales.good },
      { label: "Beneficio", value: prof.text ?? "—", delta: null, good: prof.good },
      { label: "Pedidos", value: ord.text ?? "—", delta: null, good: ord.good },
    ]
    : [
      { label: "Ventas", value: amount(c.income), delta: sales.text, good: sales.good },
      { label: "Beneficio", value: amount(profit), delta: prof.text, good: prof.good },
      { label: "Pedidos", value: c.orders.toLocaleString("es-ES"), delta: ord.text, good: ord.good },
    ];
  return {
    title: o.hideAmounts ? "Cómo voy" : "Mis números",
    period: o.label,
    name: o.showName && o.name ? o.name : null,
    metrics,
    streak: o.streak,
    streakLabel: o.streak === 1 ? "día de racha" : "días de racha",
    hideAmounts: o.hideAmounts,
  };
}
