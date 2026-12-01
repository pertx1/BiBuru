/**
 * Reparto de un gasto entre negocios por porcentajes (lógica pura, con tests). Porcentajes en puntos básicos
 * (10000 = 100 %). El mismo cálculo que `expense_shares` en la base de datos: cada parte se redondea hacia abajo y los
 * céntimos que sobran van, de uno en uno, a las de mayor decimal (a igualdad, la de más porcentaje y luego la de id menor).
 * Así 90 € a partes iguales entre 3 son 30 + 30 + 30.
 */
export type Split = { business_id: string; percent_bp: number };

export function splitShares(amountCents: number, splits: Split[]): { business_id: string; percent_bp: number; amount_cents: number }[] {
  const total = splits.reduce((s, x) => s + x.percent_bp, 0);
  if (!splits.length || total <= 0) return [];
  const rows = splits.map((x) => { const exact = (amountCents * x.percent_bp) / total; return { ...x, exact, amount_cents: Math.floor(exact) }; });
  let left = amountCents - rows.reduce((s, x) => s + x.amount_cents, 0);
  const order = [...rows].sort((a, b) => (b.exact - b.amount_cents) - (a.exact - a.amount_cents) || b.percent_bp - a.percent_bp || (a.business_id < b.business_id ? -1 : 1));
  for (const r of order) { if (left <= 0) break; r.amount_cents++; left--; }
  return rows.map(({ exact: _e, ...r }) => r); // eslint-disable-line @typescript-eslint/no-unused-vars
}

/** A partes iguales: n porcentajes que suman exactamente 100 % (lo que sobra, al primero). */
export function equalSplit(n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(10000 / n);
  return Array.from({ length: n }, (_, i) => base + (i === 0 ? 10000 - base * n : 0));
}

/** «33,33» / «33.33» / «33 %» → 3333 puntos básicos (null si no es un porcentaje entre 0,01 y 100). */
export function parsePercent(raw: string): number | null {
  const t = raw.replace(/%/g, "").replace(",", ".").trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const bp = Math.round(Number(t) * 100);
  return bp >= 1 && bp <= 10000 ? bp : null;
}

export const formatPercent = (bp: number) => `${(bp / 100).toLocaleString("es-ES", { maximumFractionDigits: 2 })} %`;

/** Comprueba un reparto: negocios distintos y que sume exactamente 100 %. Devuelve el error en español o null. */
export function splitError(splits: Split[]): string | null {
  if (!splits.length) return null;
  if (splits.length === 1) return "Para repartir hacen falta al menos dos negocios.";
  if (new Set(splits.map((s) => s.business_id)).size !== splits.length) return "Hay un negocio repetido en el reparto.";
  if (splits.some((s) => !Number.isInteger(s.percent_bp) || s.percent_bp < 1 || s.percent_bp > 10000)) return "Cada porcentaje tiene que estar entre 0,01 % y 100 %.";
  const sum = splits.reduce((s, x) => s + x.percent_bp, 0);
  return sum === 10000 ? null : `El reparto suma ${formatPercent(sum)}: tiene que sumar 100 %.`;
}

/** Parte de un gasto que toca a un negocio: entero si es suyo y no se reparte; su porcentaje si se reparte. */
export function shareFor(e: { business_id: string; amount_cents: number; expense_splits?: Split[] | null }, businessId: string): { amount_cents: number; percent_bp: number | null } {
  if (!e.expense_splits?.length) return { amount_cents: e.business_id === businessId ? e.amount_cents : 0, percent_bp: null };
  const mine = splitShares(e.amount_cents, e.expense_splits).find((x) => x.business_id === businessId);
  return { amount_cents: mine?.amount_cents ?? 0, percent_bp: mine?.percent_bp ?? 0 };
}
