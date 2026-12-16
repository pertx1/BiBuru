/**
 * Afiliados automáticos: reglas antifraude, estados de las comisiones y cómo cobra cada afiliado. Puro y sin Zod (con tests):
 * lo usan el webhook, el cron y la pantalla /afiliados.
 */
import { formatDate, todayISO } from "@/lib/dates";
import { AFFILIATE_HOLD_DAYS } from "@/lib/billing/plans";
import type { CommissionStatus } from "@/lib/billing/commission";

/**
 * Correo normalizado (misma regla que `normalize_email` en SQL): minúsculas, sin «+etiqueta» y, en Gmail, sin puntos.
 * «A.na+tienda@GoogleMail.com» → «ana@gmail.com». Para detectar la misma persona con otra cuenta.
 */
export function normalizeEmail(raw: string | null | undefined): string {
  const v = (raw ?? "").trim().toLowerCase();
  const at = v.indexOf("@");
  if (at < 0) return v;
  let local = v.slice(0, at).split("+")[0];
  let domain = v.slice(at + 1);
  if (domain === "gmail.com" || domain === "googlemail.com") { local = local.replace(/\./g, ""); domain = "gmail.com"; }
  return `${local}@${domain}`;
}

export type Party = { userId: string; email: string | null; customerId: string | null; fingerprints: string[] };
export type FraudReason = "self_referral" | null;

/**
 * ¿Es el afiliado refiriéndose a sí mismo? Misma cuenta, mismo correo normalizado, mismo cliente de Stripe o la misma
 * tarjeta (huella de Stripe). Si sí, la comisión se anula sola (`void_reason = self_referral`).
 */
export function selfReferral(affiliate: Party, referred: Party): FraudReason {
  if (affiliate.userId === referred.userId) return "self_referral";
  const a = normalizeEmail(affiliate.email), r = normalizeEmail(referred.email);
  if (a && r && a === r) return "self_referral";
  if (affiliate.customerId && affiliate.customerId === referred.customerId) return "self_referral";
  const mine = new Set(affiliate.fingerprints.filter(Boolean));
  if (referred.fingerprints.some((f) => f && mine.has(f))) return "self_referral";
  return null;
}

/** Fecha en que una comisión deja de estar en garantía (pago + `AFFILIATE_HOLD_DAYS`). */
export function availableAt(paidAt: string, holdDays = AFFILIATE_HOLD_DAYS): string {
  return new Date(new Date(paidAt).getTime() + holdDays * 86_400_000).toISOString();
}

/** ¿Ya ha pasado la garantía? */
export const matured = (c: { status: string; available_at: string | null }, now: Date) =>
  c.status === "pending" && !!c.available_at && new Date(c.available_at).getTime() <= now.getTime();

export const VOID_REASON: Record<string, string> = {
  refund: "reembolso", dispute: "contracargo", self_referral: "autorreferido", manual: "anulada por biburu",
};

/** Texto del estado para la persona: «Pendiente hasta el 15/02/2027», «Aplicada como saldo»… */
export function commissionStatusLabel(c: { status: CommissionStatus | string; available_at: string | null; void_reason?: string | null }): string {
  switch (c.status) {
    case "pending": return c.available_at ? `Pendiente hasta el ${formatDate(todayISO(new Date(c.available_at), "Europe/Madrid"))}` : "Pendiente";
    case "available": return "Disponible";
    case "applied": return "Aplicada como saldo";
    case "paid": return "Pagada";
    case "void": return c.void_reason && VOID_REASON[c.void_reason] ? `Anulada (${VOID_REASON[c.void_reason]})` : "Anulada";
    default: return c.status;
  }
}

/**
 * Cómo se abona ahora lo disponible:
 *  - `connect`: Stripe Connect activado en el servidor (`STRIPE_CONNECT=1`), el afiliado lo eligió y su cuenta ya puede recibir
 *    transferencias → transferencia (una al mes, desde el mínimo);
 *  - `credit`: tiene suscripción viva en BiBuru → saldo a favor en su cliente de Stripe (se descuenta solo de sus facturas);
 *  - null: se acumula (se aplica cuando tenga suscripción o cuenta de Connect lista).
 */
export function payoutRoute(a: { connectEnabled: boolean; method: string; connectReady: boolean; connectAccount: string | null; customerId: string | null; activeSubscription: boolean }): "connect" | "credit" | null {
  if (a.connectEnabled && a.method === "connect" && a.connectReady && a.connectAccount) return "connect";
  if (a.customerId && a.activeSubscription) return "credit";
  return null;
}

/** Transferencias de Connect: como mucho una por mes natural (Madrid). */
export function connectPayoutDue(lastDoneAt: string | null, now: Date): boolean {
  if (!lastDoneAt) return true;
  return todayISO(new Date(lastDoneAt), "Europe/Madrid").slice(0, 7) !== todayISO(now, "Europe/Madrid").slice(0, 7);
}

/** ¿Un error de Stripe se arregla reintentando? (red, 429, 5xx sí; el resto, no). */
export const transientStripeStatus = (status: number | null) => status === null || status === 429 || status >= 500;

/** ¿Está activado el pago en dinero con Connect? */
export const connectEnabled = (env: Record<string, string | undefined>) => env.STRIPE_CONNECT?.trim() === "1";
