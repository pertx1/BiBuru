/**
 * Pedidos importados (CSV de Shopify o genérico): modelo común, ajustes al total y clave de duplicado. Puro y sin Zod.
 * Lo valida de nuevo el servidor con Zod (`negocios/import-actions.ts`).
 */
import type { OrderStatus } from "@/lib/constants";
import { toCents } from "@/lib/money";

/** Como mucho 2.000 pedidos por archivo; al servidor van de 200 en 200. */
export const MAX_IMPORT_ORDERS = 2000;
export const IMPORT_CHUNK = 200;
export const MAX_LINES = 100;

export type ImportLine = { name: string; quantity: number; unitPriceCents: number };
export type ImportOrder = {
  /** Número de pedido tal como viene («#1001»). */
  number: string;
  date: string; // AAAA-MM-DD
  customer: string | null;
  email: string | null;
  phone: string | null;
  status: OrderStatus;
  /** Lo cobrado (0 = pendiente). */
  paidCents: number;
  paidOn: string | null;
  notes: string | null;
  lines: ImportLine[];
};
export type ParseIssue = { row: number; message: string };
export type ParseResult = { orders: ImportOrder[]; issues: ParseIssue[]; warnings: string[] };

export const orderTotal = (o: Pick<ImportOrder, "lines">) => o.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);

/** Número normalizado para comparar duplicados: sin «#», espacios ni mayúsculas. */
export const normalizeRef = (n: string) => n.trim().replace(/^#+/, "").replace(/\s+/g, "").toLowerCase();
/** Clave guardada en `orders.external_id` («imp:<negocio>:<número>»): única por espacio (índice existente). */
export const importKey = (businessId: string, number: string) => `imp:${businessId}:${normalizeRef(number)}`;

/** Importe de un CSV («12.50», «1.234,50», «€12,5») → céntimos. Vacío = 0; texto raro = null. */
export function parseAmount(raw: string | undefined): number | null {
  const t = (raw ?? "").replace(/[A-Za-z$£€\s ]/g, "");
  if (t === "") return 0;
  return toCents(t);
}

const pad = (n: number) => String(n).padStart(2, "0");
function validDate(y: number, m: number, d: number) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d && y >= 2000 && y <= 2100;
}
/** Fecha de un CSV: «2026-03-05 14:22:11 +0100» (Shopify, se toma el día tal cual), «2026-03-05», «05/03/2026» o «5/3/26» (día primero). */
export function parseDate(raw: string | undefined): string | null {
  const t = (raw ?? "").trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return validDate(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
  }
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const [mo, d] = [Number(m[2]), Number(m[1])];
    return validDate(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null;
  }
  return null;
}

const PHONE = /^\+?[\d\s().-]{6,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Teléfono válido para el pedido (mismo patrón que el formulario) o null. Quita la «'» que añade Excel. */
export const cleanPhone = (raw: string | undefined) => { const t = (raw ?? "").replace(/^'/, "").trim(); return t && PHONE.test(t) ? t : null; };
export const cleanEmail = (raw: string | undefined) => { const t = (raw ?? "").trim(); return t && t.length <= 254 && EMAIL.test(t) ? t.toLowerCase() : null; };
export const clip = (raw: string | undefined, max: number) => { const t = (raw ?? "").replace(/\s+/g, " ").trim(); return t ? t.slice(0, max) : null; };

/**
 * Ajusta las líneas para que sumen el total cobrado: si falta, una línea más («Impuestos» o «Ajuste»); si sobra (descuentos),
 * se rebaja el precio desde la última línea (partiendo una línea de varias unidades si hace falta). Nunca precios negativos.
 */
export function fitToTotal(lines: ImportLine[], totalCents: number, extraLabel = "Ajuste"): ImportLine[] {
  const out = lines.map((l) => ({ ...l }));
  let diff = orderTotal({ lines: out }) - totalCents;
  if (diff < 0) { out.push({ name: extraLabel, quantity: 1, unitPriceCents: -diff }); return out; }
  for (let i = out.length - 1; i >= 0 && diff > 0; i--) {
    const l = out[i];
    if (l.unitPriceCents === 0) continue;
    if (l.quantity === 1) {
      const cut = Math.min(diff, l.unitPriceCents);
      l.unitPriceCents -= cut; diff -= cut;
    } else {
      // Rebaja entera por unidad si cabe; el resto, en una unidad aparte.
      const perUnit = Math.min(Math.floor(diff / l.quantity), l.unitPriceCents);
      l.unitPriceCents -= perUnit; diff -= perUnit * l.quantity;
      if (diff > 0 && l.unitPriceCents > 0) {
        const cut = Math.min(diff, l.unitPriceCents);
        l.quantity -= 1;
        out.splice(i + 1, 0, { name: l.name, quantity: 1, unitPriceCents: l.unitPriceCents - cut });
        diff -= cut;
      }
    }
  }
  return out;
}

/** Junta líneas de más de 100 en la última (el pedido admite 100) para no perder importe. */
export function capLines(lines: ImportLine[]): ImportLine[] {
  if (lines.length <= MAX_LINES) return lines;
  const rest = lines.slice(MAX_LINES - 1);
  return [...lines.slice(0, MAX_LINES - 1), { name: `Otros ${rest.length} artículos`, quantity: 1, unitPriceCents: orderTotal({ lines: rest }) }];
}
