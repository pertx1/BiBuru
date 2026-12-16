import "server-only";
import { cache } from "react";
import { isOwner } from "@/lib/owner-server";
import { createClient } from "@/lib/supabase/server";
import { resolvePlan, UNBILLED, type Effective, type SubscriptionLike } from "./effective";
import { billingLive } from "./stripe-core";
import { can, limitsFor, type PaidFeature, type PlanId, type PlanLimits } from "./plans";

export type Entitlements = {
  plan: PlanId;
  /** Plan efectivo durante una prueba (p. ej. «max» en la prueba de quien empieza de cero). */
  owner: boolean;
  trialing: boolean;
  /** Ver anuncios (solo el plan gratis sin prueba). */
  showAds: boolean;
  limits: PlanLimits;
  can: (f: PaidFeature) => boolean;
};

export type BillingSnapshot = Effective & {
  owner: boolean;
  stripeCustomerId: string | null;
  /** Primer logro conseguido y aún sin celebrar (la app enseña a Buru una vez). */
  celebrate: boolean;
  /** Ya tuvo alguna suscripción (para no repetir pruebas ni la oferta Fundador). */
  everSubscribed: boolean;
};

const FREE: Effective = { plan: "free", source: "free", trialing: false, trialReason: null, trialEndsAt: null, subscription: null };

/**
 * Estado de facturación de la sesión (una vez por petición). `billing_sync` (security definer) concede la prueba que
 * toque y la termina con el primer logro; las suscripciones las escribe el webhook de Stripe. Si la base de datos
 * falla, Gratis (nunca se rompe una pantalla por esto).
 */
export const getBilling = cache(async (): Promise<BillingSnapshot> => {
  const owner = await isOwner();
  if (owner) return { ...resolvePlan({ owner, subs: [], state: null, now: new Date() }), owner, stripeCustomerId: null, celebrate: false, everSubscribed: false };
  // Sin Stripe no se puede pagar: nadie tiene límites, muros, pruebas ni anuncios (ver `billingLive`).
  if (!billingLive()) return { ...UNBILLED, owner, stripeCustomerId: null, celebrate: false, everSubscribed: false };
  try {
    const supabase = await createClient();
    const [{ data: state, error: e1 }, { data: subs, error: e2 }] = await Promise.all([
      supabase.rpc("billing_sync"),
      supabase.from("subscriptions").select("plan, status, current_period_end, cancel_at_period_end").order("created_at", { ascending: false }),
    ]);
    if (e1 || e2) throw new Error((e1 ?? e2)!.message);
    const eff = resolvePlan({ owner, subs: (subs ?? []) as SubscriptionLike[], state, now: new Date() });
    return {
      ...eff, owner,
      stripeCustomerId: state?.stripe_customer_id ?? null,
      // Sin celebración si ya paga: el «sigue desde X €» ya no tiene sentido.
      celebrate: !!state?.first_win_at && !state.celebrated_at && (subs ?? []).length === 0,
      everSubscribed: (subs ?? []).length > 0,
    };
  } catch (e) {
    console.error("[billing]", e instanceof Error ? e.message : e);
    return { ...FREE, owner, stripeCustomerId: null, celebrate: false, everSubscribed: false };
  }
});

/**
 * Qué puede usar la cuenta actual. CONTRATO COMÚN: la firma no cambia.
 * Dueño = Max gratis; facturación apagada (`billingLive()` falso) = todo incluido sin anuncios; suscripción viva = su plan;
 * prueba (empieza de cero o mes de afiliado) = Max; si no, Gratis.
 */
export const getEntitlements = cache(async (): Promise<Entitlements> => {
  const b = await getBilling();
  const plan = b.plan;
  return { plan, owner: b.owner, trialing: b.trialing, showAds: !b.owner && b.source === "free", limits: limitsFor(plan), can: (f) => can(plan, f) };
});
