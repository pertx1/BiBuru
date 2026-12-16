/**
 * Plan efectivo de una cuenta. Puro (con tests): lo usa `getEntitlements()` con lo leído de la base de datos.
 * Orden: dueño = Max gratis; si no, lo mejor entre su suscripción viva y su prueba en curso; si no, Gratis.
 */
import { planRank, type PlanId } from "./plans";

export type SubscriptionLike = {
  plan: PlanId; status: string; current_period_end: string | null; cancel_at_period_end?: boolean;
  /** Fin de la prueba con tarjeta (Stripe): ese día llega el primer cobro. */
  trial_end?: string | null; billing_interval?: "month" | "year" | string; founder?: boolean;
};
export type BillingStateLike = { trial_reason: "starter" | "affiliate" | string | null; trial_ends_at: string | null } | null;
/** `unbilled`: facturación apagada (sin claves de Stripe): todo incluido, sin límites ni anuncios. */
export type PlanSource = "owner" | "subscription" | "trial" | "free" | "unbilled";

export type Effective = {
  plan: PlanId;
  source: PlanSource;
  /** En prueba (de BiBuru o de Stripe). */
  trialing: boolean;
  trialReason: "starter" | "affiliate" | "stripe" | null;
  trialEndsAt: string | null;
  /** La suscripción que da el plan (si la hay). */
  subscription: SubscriptionLike | null;
};

/** Estados de Stripe que dan acceso. `past_due`: Stripe sigue reintentando el cobro; no se corta el acceso mientras tanto. */
export const LIVE_STATUSES = ["active", "trialing", "past_due"] as const;

export function liveSubscription(subs: SubscriptionLike[]): SubscriptionLike | null {
  return subs
    .filter((s) => (LIVE_STATUSES as readonly string[]).includes(s.status))
    .sort((a, b) => planRank(b.plan) - planRank(a.plan))[0] ?? null;
}

export function trialActive(state: BillingStateLike, now: Date): boolean {
  return !!state?.trial_ends_at && new Date(state.trial_ends_at).getTime() > now.getTime();
}

export function resolvePlan({ owner, subs, state, now }: { owner: boolean; subs: SubscriptionLike[]; state: BillingStateLike; now: Date }): Effective {
  if (owner) return { plan: "max", source: "owner", trialing: false, trialReason: null, trialEndsAt: null, subscription: null };
  const sub = liveSubscription(subs);
  const trial = trialActive(state, now);
  // La prueba de BiBuru siempre es Max: gana si la suscripción es de un plan menor (p. ej. paga Básico durante su mes de afiliado).
  if (trial && (!sub || planRank(sub.plan) < planRank("max"))) {
    const reason = state?.trial_reason === "affiliate" ? "affiliate" : "starter";
    return { plan: "max", source: "trial", trialing: true, trialReason: reason, trialEndsAt: state!.trial_ends_at, subscription: sub };
  }
  if (sub) {
    const stripeTrial = sub.status === "trialing";
    return { plan: sub.plan, source: "subscription", trialing: stripeTrial, trialReason: stripeTrial ? "stripe" : null, trialEndsAt: stripeTrial ? (sub.trial_end ?? sub.current_period_end) : null, subscription: sub };
  }
  return { plan: "free", source: "free", trialing: false, trialReason: null, trialEndsAt: null, subscription: null };
}

/** Días que quedan (hacia arriba) hasta `iso`; 0 si ya pasó. */
export function daysLeft(iso: string | null, now: Date): number {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now.getTime()) / 86_400_000));
}

/** Plan efectivo con la facturación apagada (`billingLive()` falso): como Max, sin anuncios, sin prueba. */
export const UNBILLED: Effective = { plan: "max", source: "unbilled", trialing: false, trialReason: null, trialEndsAt: null, subscription: null };
