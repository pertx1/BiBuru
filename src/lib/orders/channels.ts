/**
 * «¿Dónde ganas más?» (pantallas-a/042): ventas, coste y beneficio de los pedidos por canal (lógica pura, con tests).
 * Coste = coste de lo vendido + comisión del canal; los cancelados no cuentan. Los canales se agrupan sin distinguir
 * mayúsculas ni espacios de más; sin canal = «Sin canal». No incluye gastos generales: es el margen de los pedidos.
 */
export type ChannelRow = { channel: string | null; status: string; total_cents: number; cost_cents: number; fee_cents?: number | null };
export type ChannelStat = { channel: string; orders: number; salesCents: number; costCents: number; profitCents: number; marginPct: number | null };

export function channelBreakdown(rows: ChannelRow[]): ChannelStat[] {
  const map = new Map<string, ChannelStat>();
  for (const r of rows) {
    if (r.status === "cancelado") continue;
    const name = (r.channel ?? "").trim().replace(/\s+/g, " ");
    const key = name.toLowerCase() || "—";
    const s = map.get(key) ?? { channel: name || "Sin canal", orders: 0, salesCents: 0, costCents: 0, profitCents: 0, marginPct: null };
    const cost = Number(r.cost_cents ?? 0) + Number(r.fee_cents ?? 0);
    s.orders += 1;
    s.salesCents += Number(r.total_cents ?? 0);
    s.costCents += cost;
    map.set(key, s);
  }
  return [...map.values()]
    .map((s) => ({ ...s, profitCents: s.salesCents - s.costCents, marginPct: s.salesCents > 0 ? Math.round(((s.salesCents - s.costCents) / s.salesCents) * 100) : null }))
    .sort((a, b) => b.salesCents - a.salesCents || a.channel.localeCompare(b.channel, "es"));
}
