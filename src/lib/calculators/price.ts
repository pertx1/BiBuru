/**
 * «¿A cuánto vendo?»: el precio mínimo que, tras la comisión del canal y tus costes, deja el margen (o el beneficio) que buscas.
 * Puro y sin Zod, con tests. Comisión con `feeFor` (la de los pedidos de la app).
 */
import { feeFor } from "@/lib/orders/fees";

export type PriceInput = {
  costCents: number; shippingCents: number; packagingCents: number; adsCents: number;
  feePercentBp: number; feeFixedCents: number;
  /** «margin»: margen sobre el precio (marginBp); «profit»: beneficio fijo por venta (profitCents). */
  mode: "margin" | "profit"; marginBp: number; profitCents: number;
};
export type PriceResult =
  | { ok: true; priceCents: number; niceCents: number; feeCents: number; profitCents: number; marginBp: number }
  | { ok: false; error: string };

const MAX_PRICE = 100_000_000; // 1.000.000 €

/** Lo que deja una venta a un precio dado. */
function leftover(price: number, i: PriceInput) {
  const fee = feeFor(price, { percent_bp: i.feePercentBp, fixed_cents: i.feeFixedCents });
  return { fee, profit: price - fee - i.costCents - i.shippingCents - i.packagingCents - i.adsCents };
}
const meets = (price: number, i: PriceInput) => {
  const { profit } = leftover(price, i);
  return i.mode === "profit" ? profit >= i.profitCents : profit * 10000 >= i.marginBp * price;
};

/** Precio «bonito» igual o mayor: termina en ,90 o es un euro redondo justo encima (23,41 → 23,90; 23,95 → 24,90). */
export function nicePrice(cents: number): number {
  if (cents <= 0) return 0;
  const up = Math.ceil(cents / 100) * 100;
  return up - 10 >= cents ? up - 10 : up + 90;
}

export function priceFor(i: PriceInput): PriceResult {
  const costs = i.costCents + i.shippingCents + i.packagingCents + i.adsCents;
  const target = i.mode === "profit" ? i.profitCents : 0;
  const m = i.mode === "margin" ? i.marginBp : 0;
  const denom = 10000 - i.feePercentBp - m;
  if (denom <= 0) return { ok: false, error: "Con esa comisión y ese margen no hay precio posible: bájalo un poco." };
  // Sin costes ni beneficio que pedir, cualquier precio cumple un margen (salía 0,01 €): hace falta al menos uno.
  if (costs + target + i.feeFixedCents === 0) return { ok: false, error: "Pon al menos el coste o el beneficio que quieres." };
  // Despeje directo y, por el redondeo de la comisión al céntimo, se sube céntimo a céntimo hasta cumplir.
  let price = Math.max(1, Math.floor(((costs + i.feeFixedCents + target) * 10000) / denom));
  while (price > 1 && meets(price - 1, i)) price--;
  let guard = 0;
  while (!meets(price, i) && guard++ < 10_000) price++;
  if (price > MAX_PRICE || !meets(price, i)) return { ok: false, error: "Sale un precio demasiado alto. Revisa las cifras." };
  const { fee, profit } = leftover(price, i);
  return { ok: true, priceCents: price, niceCents: nicePrice(price), feeCents: fee, profitCents: profit, marginBp: Math.round((profit * 10000) / price) };
}
