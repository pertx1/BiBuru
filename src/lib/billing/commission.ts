/** Comisiones de afiliados. Puro (con tests). Importes en céntimos; porcentajes en puntos básicos (3000 = 30 %). */

/** Comisión de un pago: hacia abajo al céntimo (nunca más de lo cobrado). */
export function commissionFor(amountCents: number, percentBp: number): number {
  if (!Number.isFinite(amountCents) || amountCents <= 0) return 0;
  const bp = Math.min(10_000, Math.max(0, Math.trunc(percentBp)));
  return Math.floor((Math.trunc(amountCents) * bp) / 10_000);
}

/**
 * Tras un reembolso: reembolso total = anulada; parcial = comisión sobre lo que queda cobrado.
 * `status` actual: una comisión ya pagada al afiliado no se toca (se ajusta a mano en la siguiente).
 */
export function afterRefund(
  c: { amount_cents: number; status: "pending" | "paid" | "void" | string },
  refundedCents: number,
  percentBp: number,
): { status: "pending" | "paid" | "void"; commission_cents: number; amount_cents: number } | null {
  if (c.status !== "pending") return null;
  const left = Math.max(0, c.amount_cents - Math.max(0, refundedCents));
  if (left === 0) return { status: "void", commission_cents: 0, amount_cents: c.amount_cents };
  return { status: "pending", commission_cents: commissionFor(left, percentBp), amount_cents: c.amount_cents };
}

/** Resumen del panel del afiliado. */
export function commissionTotals(rows: { status: string; commission_cents: number }[]) {
  let pending = 0, paid = 0;
  for (const r of rows) {
    if (r.status === "pending") pending += r.commission_cents;
    else if (r.status === "paid") paid += r.commission_cents;
  }
  return { pending, paid };
}

/** % legible: 3000 → «30 %», 1250 → «12,5 %». */
export function formatBp(bp: number): string {
  return `${(bp / 100).toLocaleString("es-ES", { maximumFractionDigits: 2 })} %`;
}

/**
 * ¿Esta factura aún genera comisión? Solo durante los `months` primeros meses desde el primer pago del referido
 * (`firstPaidAt`; null = este es el primero). Meses de calendario: 15/01 → hasta el 15/01 del año siguiente (sin incluir).
 */
export function commissionWindowOpen(firstPaidAt: string | null, paidAt: string, months: number): boolean {
  if (!firstPaidAt) return true;
  const start = new Date(firstPaidAt);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + months);
  return new Date(paidAt).getTime() < end.getTime();
}
