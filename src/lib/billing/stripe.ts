import "server-only";
import { formEncode, PAID_PLANS, priceIdFor, type PaidPlan } from "./stripe-core";
import type { BillingInterval } from "./plans";

/**
 * Cliente mínimo de la API REST de Stripe (sin SDK). Solo servidor: la clave secreta nunca sale de aquí.
 * Sin `STRIPE_SECRET_KEY` (o sin precios) la app funciona igual: `stripeConfigured()` es false y los botones dicen «Muy pronto».
 * `STRIPE_API_TEST_BASE` (solo pruebas locales, ignorada en Vercel) manda las llamadas a un Stripe falso.
 */
const API = "https://api.stripe.com";
/** Versión fijada: los objetos llegan siempre con la misma forma (el webhook entiende también la de 2025). */
export const STRIPE_API_VERSION = "2024-06-20";

export function stripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY && PAID_PLANS.some((p) => priceIdFor(p, "month", process.env) || priceIdFor(p, "year", process.env));
}
/** ¿Se puede pagar este plan e intervalo? (clave + su precio). */
export function canCheckout(plan: PaidPlan, interval: BillingInterval): boolean {
  return !!process.env.STRIPE_SECRET_KEY && !!priceIdFor(plan, interval, process.env);
}
export const founderCoupon = () => process.env.STRIPE_COUPON_FOUNDER?.trim() || null;

function base() {
  const test = process.env.STRIPE_API_TEST_BASE;
  return test && !process.env.VERCEL ? test.replace(/\/+$/, "") : API;
}

export class StripeError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

type Params = Parameters<typeof formEncode>[0];
async function call<T>(path: string, params: Params, idempotencyKey?: string, method: "POST" | "GET" = "POST"): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new StripeError("Stripe no está configurado", 503);
  const res = await fetch(`${base()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": STRIPE_API_VERSION,
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: method === "POST" ? formEncode(params) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } } & T;
  if (!res.ok) throw new StripeError(json.error?.message ?? `Stripe ${res.status}`, res.status);
  return json;
}

export type CheckoutInput = {
  userId: string; email: string | null; customerId: string | null;
  plan: PaidPlan; interval: BillingInterval; origin: string;
  founder: boolean; trialDays: number | null;
};

/** Sesión de Checkout (modo suscripción). Devuelve la URL de pago de Stripe. */
export async function createCheckoutSession(i: CheckoutInput): Promise<string> {
  const price = priceIdFor(i.plan, i.interval, process.env);
  if (!price) throw new StripeError("Ese plan aún no se puede pagar", 400);
  const coupon = i.founder ? founderCoupon() : null;
  const meta = { user_id: i.userId, plan: i.plan, interval: i.interval, founder: coupon ? "1" : "0" };
  const session = await call<{ url: string }>("/v1/checkout/sessions", {
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    client_reference_id: i.userId,
    ...(i.customerId ? { customer: i.customerId } : { customer_email: i.email ?? undefined }),
    success_url: `${i.origin}/planes?pago=ok`,
    cancel_url: `${i.origin}/planes?pago=cancelado`,
    locale: "es",
    // Con el cupón Fundador no se pueden añadir códigos promocionales (Stripe no deja las dos cosas).
    ...(coupon ? { discounts: [{ coupon }] } : { allow_promotion_codes: true }),
    metadata: meta,
    // Prueba con tarjeta: la tarjeta se pide siempre y, si al acabar no la hubiera, la suscripción se cancela (nunca se cobra a ciegas).
    payment_method_collection: "always",
    subscription_data: {
      metadata: meta,
      ...(i.trialDays && i.trialDays > 0 ? { trial_period_days: i.trialDays, trial_settings: { end_behavior: { missing_payment_method: "cancel" } } } : {}),
    },
  });
  if (!session.url) throw new StripeError("Stripe no devolvió la página de pago", 502);
  return session.url;
}

/** Portal del cliente (cambiar de plan, tarjeta, facturas, cancelar). */
export async function createPortalSession(customerId: string, returnUrl: string): Promise<string> {
  const s = await call<{ url: string }>("/v1/billing_portal/sessions", { customer: customerId, return_url: returnUrl, locale: "es" });
  return s.url;
}

export type FeeCheckoutInput = {
  appId: string; offerId: string; offerTitle: string; userId: string; email: string | null; amountCents: number; origin: string;
};

/**
 * Comisión del tablón de marcas: pago único (modo `payment`) con `price_data` (no hace falta crear un precio en Stripe).
 * El webhook (`checkout.session.completed`, `metadata.kind = market_fee`) confirma el pago y acepta la solicitud.
 */
export async function createFeeCheckout(i: FeeCheckoutInput): Promise<{ id: string; url: string }> {
  const meta = { kind: "market_fee", app_id: i.appId, offer_id: i.offerId, user_id: i.userId };
  const back = `${i.origin}/ofertas/marca/${i.offerId}`;
  const s = await call<{ id: string; url: string }>("/v1/checkout/sessions", {
    mode: "payment",
    line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: i.amountCents, product_data: { name: `Comisión biburu · ${i.offerTitle}`.slice(0, 120) } } }],
    client_reference_id: i.userId,
    customer_email: i.email ?? undefined,
    success_url: `${back}?comision=ok`,
    cancel_url: `${back}?comision=cancelada`,
    locale: "es",
    metadata: meta,
    payment_intent_data: { metadata: meta, description: `Comisión biburu (${i.offerTitle})`.slice(0, 200) },
  });
  if (!s.url) throw new StripeError("Stripe no devolvió la página de pago", 502);
  return s;
}

/** Caduca una sesión de pago abierta (p. ej. la marca cancela la aceptación): ya no se puede pagar. Nunca lanza. */
export async function expireCheckoutSession(id: string): Promise<void> {
  try { await call(`/v1/checkout/sessions/${encodeURIComponent(id)}/expire`, {}); } catch { /* ya pagada o caducada */ }
}

export type TopupCheckoutInput = { userId: string; email: string | null; customerId: string | null; packCents: number; credits: number; origin: string };

/**
 * Recarga del Estudio IA: pago único (modo `payment`, `price_data`). El webhook (`metadata.kind = studio_topup`) acredita los
 * créditos una vez por sesión (`src/lib/ai-studio/topup.ts`). Los créditos van en los metadatos: los pone el servidor.
 */
export async function createTopupCheckout(i: TopupCheckoutInput): Promise<string> {
  const meta = { kind: "studio_topup", user_id: i.userId, credits: String(i.credits), pack_cents: String(i.packCents) };
  const s = await call<{ url: string }>("/v1/checkout/sessions", {
    mode: "payment",
    line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: i.packCents, product_data: { name: `Estudio IA · ${i.credits} créditos` } } }],
    client_reference_id: i.userId,
    ...(i.customerId ? { customer: i.customerId } : { customer_email: i.email ?? undefined }),
    success_url: `${i.origin}/estudio?recarga=ok`,
    cancel_url: `${i.origin}/estudio?recarga=cancelada`,
    locale: "es",
    metadata: meta,
    payment_intent_data: { metadata: meta, description: `Recarga del Estudio IA (${i.credits} créditos)` },
  });
  if (!s.url) throw new StripeError("Stripe no devolvió la página de pago", 502);
  return s.url;
}

// ------------------------------------------------------------------ afiliados (abonos automáticos)
/**
 * Saldo a favor en el cliente de Stripe del afiliado (customer balance): importe NEGATIVO = crédito que Stripe descuenta solo
 * de sus próximas facturas. `idempotencyKey` = id del abono: un reintento nunca abona dos veces.
 */
export async function createBalanceCredit(customerId: string, amountCents: number, idempotencyKey: string, payoutId: string): Promise<string> {
  const t = await call<{ id: string }>(`/v1/customers/${encodeURIComponent(customerId)}/balance_transactions`, {
    amount: -Math.abs(Math.trunc(amountCents)), currency: "eur",
    description: "Comisiones de afiliado de biburu", metadata: { kind: "affiliate_credit", payout_id: payoutId },
  }, idempotencyKey);
  return t.id;
}

/** Transferencia de Stripe Connect a la cuenta Express del afiliado (opcional, `STRIPE_CONNECT=1`). */
export async function createTransfer(accountId: string, amountCents: number, idempotencyKey: string, payoutId: string): Promise<string> {
  const t = await call<{ id: string }>("/v1/transfers", {
    amount: Math.abs(Math.trunc(amountCents)), currency: "eur", destination: accountId,
    description: "Comisiones de afiliado de biburu", transfer_group: `affiliate_${payoutId}`, metadata: { kind: "affiliate_payout", payout_id: payoutId },
  }, idempotencyKey);
  return t.id;
}

/** Cuenta Express nueva para cobrar comisiones en dinero (España, solo transferencias). */
export async function createConnectAccount(userId: string, email: string | null): Promise<string> {
  const a = await call<{ id: string }>("/v1/accounts", {
    type: "express", country: "ES", email: email ?? undefined, business_type: "individual",
    capabilities: { transfers: { requested: true } }, metadata: { user_id: userId, kind: "affiliate" },
  }, `acct-${userId}`);
  return a.id;
}

/** Enlace de alta (o de completar datos) de la cuenta Express. Caduca a los pocos minutos: se pide al pulsar. */
export async function createAccountLink(accountId: string, origin: string): Promise<string> {
  const l = await call<{ url: string }>("/v1/account_links", {
    account: accountId, type: "account_onboarding",
    refresh_url: `${origin}/afiliados?connect=reintentar`, return_url: `${origin}/afiliados?connect=vuelta`,
  });
  return l.url;
}

/** ¿La cuenta Express ya puede recibir transferencias? */
export async function connectAccountReady(accountId: string): Promise<boolean> {
  const a = await call<{ capabilities?: { transfers?: string }; payouts_enabled?: boolean }>(`/v1/accounts/${encodeURIComponent(accountId)}`, {}, undefined, "GET");
  return a.capabilities?.transfers === "active";
}
