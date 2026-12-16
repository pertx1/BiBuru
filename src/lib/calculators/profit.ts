/**
 * «¿Cuánto ganas de verdad por cada venta?»: precio − coste − envío − comisión del canal − embalaje − anuncios.
 * Puro y sin Zod, con tests. La comisión usa el mismo cálculo que cada pedido de la app (`feeFor`).
 */
import { feeFor } from "@/lib/orders/fees";

export type ProfitInput = {
  priceCents: number; costCents: number; shippingCents: number; packagingCents: number; adsCents: number;
  feePercentBp: number; feeFixedCents: number; goalCents: number;
};
export type ProfitResult = {
  feeCents: number; costsCents: number; profitCents: number;
  /** Margen sobre el precio, en puntos básicos (puede ser negativo). null sin precio. */
  marginBp: number | null;
  /** Ventas al mes para llegar al objetivo (null si no hay objetivo o cada venta no deja beneficio). */
  salesForGoal: number | null;
};

export function computeProfit(i: ProfitInput): ProfitResult {
  const feeCents = feeFor(i.priceCents, { percent_bp: i.feePercentBp, fixed_cents: i.feeFixedCents });
  const costsCents = i.costCents + i.shippingCents + i.packagingCents + i.adsCents + feeCents;
  const profitCents = i.priceCents - costsCents;
  const marginBp = i.priceCents > 0 ? Math.round((profitCents * 10000) / i.priceCents) : null;
  const salesForGoal = i.goalCents > 0 && profitCents > 0 ? Math.ceil(i.goalCents / profitCents) : null;
  return { feeCents, costsCents, profitCents, marginBp, salesForGoal };
}
