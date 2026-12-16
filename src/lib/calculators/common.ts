/**
 * Piezas comunes de las calculadoras públicas (/calculadoras/*). Puro y sin Zod: lo usan los componentes de cliente.
 * Los importes van en céntimos enteros; en la URL, en euros con coma o punto («12,5» o «12.50»).
 */
import { toCents } from "@/lib/money";
import { FEE_SUGGESTIONS } from "@/lib/orders/fees";

export type CalcChannel = { id: string; label: string; percent_bp: number; fixed_cents: number; note: string };

/** Canales de las calculadoras: las sugerencias de comisiones de la app + Instagram (venta directa) + «otro». */
export const CALC_CHANNELS: readonly CalcChannel[] = [
  ...["Vinted", "Wallapop", "Etsy", "Shopify"].map((name) => {
    const s = FEE_SUGGESTIONS.find((f) => f.channel === name)!;
    return { id: name.toLowerCase(), label: name, percent_bp: s.percent_bp, fixed_cents: s.fixed_cents, note: s.note };
  }),
  { id: "instagram", label: "Instagram", percent_bp: 0, fixed_cents: 0, note: "Venta directa: depende de cómo te paguen (Bizum entre particulares no cobra)" },
  (() => {
    const s = FEE_SUGGESTIONS.find((f) => f.channel === "PayPal")!;
    return { id: "paypal", label: "PayPal", percent_bp: s.percent_bp, fixed_cents: s.fixed_cents, note: s.note };
  })(),
  { id: "otro", label: "Otro", percent_bp: 0, fixed_cents: 0, note: "Pon tú la comisión" },
];
export const channelById = (id: string | null | undefined) => CALC_CHANNELS.find((c) => c.id === id) ?? null;

/** Lo que alguien escribe («12,50», «12.5 €», «») → céntimos ≥ 0 (vacío = 0; inválido = null). */
export function parseMoney(raw: string | null | undefined, max = 100_000_000): number | null {
  const t = (raw ?? "").trim();
  if (t === "") return 0;
  const c = toCents(t);
  return c === null || c < 0 || c > max ? null : c;
}

/** Porcentaje escrito («2,1», «15 %») → puntos básicos en [0, max]. Vacío = 0; inválido = null. */
export function parsePercent(raw: string | null | undefined, maxBp = 10_000): number | null {
  const t = (raw ?? "").replace(/%/g, "").replace(",", ".").trim();
  if (t === "") return 0;
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(t)) return null;
  const bp = Math.round(Number(t) * 100);
  return bp <= maxBp ? bp : null;
}

/** Entero escrito («12.000», «12000», «12 000») → número ≥ 0. Vacío = 0; inválido = null. */
export function parseCount(raw: string | null | undefined, max = 1_000_000_000): number | null {
  const t = (raw ?? "").replace(/[.\s ]/g, "").trim();
  if (t === "") return 0;
  if (!/^\d{1,10}$/.test(t)) return null;
  const n = Number(t);
  return n <= max ? n : null;
}

/** Céntimos → texto para un campo y la URL («12,5» → «12,50»; 0 → «»). */
export function centsToField(c: number): string {
  if (!c) return "";
  const s = (c / 100).toFixed(2).replace(".", ",");
  return s.endsWith(",00") ? s.slice(0, -3) : s;
}
/** Puntos básicos → texto («210» → «2,1»). */
export const bpToField = (bp: number) => (bp ? String(bp / 100).replace(".", ",") : "");

/** «12,3 %» */
export function formatPercent(bp: number): string {
  return `${(bp / 100).toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`;
}

/** Querystring con solo los campos que tienen valor (para compartir el resultado). */
export function toQuery(values: Record<string, string | number | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) if (v !== null && v !== undefined && v !== "" && v !== 0) q.set(k, String(v));
  return q.toString();
}

/** Lee un parámetro como texto corto (los searchParams de Next pueden venir repetidos). */
export function param(sp: Record<string, string | string[] | undefined>, key: string, max = 40): string {
  const v = sp[key];
  const s = Array.isArray(v) ? v[0] : v;
  return (s ?? "").slice(0, max);
}

/** «2,1 % + 0,25 €» (o «sin comisión»). */
export function describeChannel(c: Pick<CalcChannel, "percent_bp" | "fixed_cents">): string {
  if (!c.percent_bp && !c.fixed_cents) return "sin comisión";
  const pct = c.percent_bp ? `${(c.percent_bp / 100).toLocaleString("es-ES", { maximumFractionDigits: 2 })} %` : "";
  const fixed = c.fixed_cents ? `${(c.fixed_cents / 100).toLocaleString("es-ES", { minimumFractionDigits: 2 })} €` : "";
  return [pct, fixed].filter(Boolean).join(" + ");
}
