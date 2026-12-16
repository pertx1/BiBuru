/**
 * Prueba gratis con tarjeta de los planes de pago (Stripe Checkout con `trial_period_days`). Puro y sin Zod: lo usan
 * la tabla de precios (cliente), /planes, Ajustes › Tu plan, el banner y el aviso push. Ver `PAID_TRIAL_DAYS` en plans.ts.
 */
import { formatDate, todayISO } from "@/lib/dates";
import { AFFILIATE_FREE_DAYS, PAID_TRIAL_DAYS, TRIAL_END_NOTICE_DAYS, type BillingInterval, type PlanId } from "./plans";
import { euros, founderCents, priceCents } from "./pricing";

export type TrialFacts = {
  /** Ya tuvo alguna suscripción de Stripe (con o sin prueba). */
  everSubscribed: boolean;
  /** Ya empezó una prueba con tarjeta (lo apunta el webhook en `billing_state.paid_trial_used_at`). */
  paidTrialUsed: boolean;
  /** Prueba antigua de BiBuru (sin tarjeta: «starter» o mes de afiliado), si la tuvo. */
  oldTrial: { startedAt: string | null; endsAt: string | null } | null;
  /** Llegó por el enlace de un afiliado (fila en `referrals`). */
  referred: boolean;
};

/**
 * Días de prueba que se ofrecen al pagar un plan. null = sin prueba (paga desde el primer día).
 * Una sola prueba por persona: quien ya se suscribió, ya usó la prueba con tarjeta o ya tuvo la antigua, no repite;
 * si la antigua sigue en curso, pasan a Stripe los días que le queden (no pierde nada al poner la tarjeta).
 */
export function trialOfferDays(f: TrialFacts, now: Date): number | null {
  if (f.everSubscribed || f.paidTrialUsed) return null;
  if (f.oldTrial?.startedAt) {
    const left = f.oldTrial.endsAt ? Math.ceil((new Date(f.oldTrial.endsAt).getTime() - now.getTime()) / 86_400_000) : 0;
    return left > 0 ? left : null;
  }
  return f.referred ? AFFILIATE_FREE_DAYS : PAID_TRIAL_DAYS;
}

/** Día (de pared, en la zona) del primer cobro si la prueba empieza ahora: Stripe cobra a los `days` × 24 h. */
export function trialChargeDay(now: Date, days: number, tz = "Europe/Madrid"): string {
  return todayISO(new Date(now.getTime() + days * 86_400_000), tz);
}

/**
 * Texto de transparencia (obligatorio en la UE) junto al botón: cuánto, cuándo y cómo no pagar.
 * «15 días gratis. Después 6,99 €/mes. Cancela cuando quieras antes del 31/12/2026 y no se te cobra nada.»
 */
export function trialTerms(o: { days: number; priceCents: number; interval: BillingInterval; chargeDay: string }): string {
  const per = o.interval === "year" ? "año" : "mes";
  return `${o.days} días gratis. Después ${euros(o.priceCents)}/${per}. Cancela cuando quieras antes del ${formatDate(o.chargeDay)} y no se te cobra nada.`;
}

/** Texto corto del botón de un plan con prueba. */
export function trialButton(days: number): string {
  return `Empezar ${days} días gratis`;
}

/** ¿Hay que avisar ya del primer cobro? Entre `TRIAL_END_NOTICE_DAYS` días antes y el momento del cobro. */
export function trialEndingSoon(trialEnd: string | null, now: Date): boolean {
  if (!trialEnd) return false;
  const ms = new Date(trialEnd).getTime() - now.getTime();
  return ms > 0 && ms <= TRIAL_END_NOTICE_DAYS * 86_400_000;
}

/** Día local del cobro a partir del fin de la prueba (UTC). */
export function chargeDayOf(trialEnd: string, tz = "Europe/Madrid"): string {
  return todayISO(new Date(trialEnd), tz);
}

/** Primer cobro de una prueba en curso: «El 31/12/2026 se cobran 6,99 €». */
export function firstChargeLine(trialEnd: string, cents: number | null, tz = "Europe/Madrid"): string {
  const day = formatDate(chargeDayOf(trialEnd, tz));
  return cents && cents > 0 ? `El ${day} se cobran ${euros(cents)}` : `El ${day} llega el primer cobro`;
}

/** Importe del primer cobro de una suscripción (con la oferta Fundador si la tiene). */
export function firstChargeCents(plan: PlanId, interval: string | undefined, founder = false): number {
  const cents = priceCents(plan, interval === "year" ? "year" : "month");
  return founder ? founderCents(cents) : cents;
}
