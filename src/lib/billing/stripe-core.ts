/**
 * Piezas de Stripe sin red (con tests): firma del webhook, codificación de formularios, precios por variable de entorno
 * y lectura de los objetos que manda Stripe (aguanta las dos formas de la API: la clásica y la de 2025, «basil»).
 * Sin SDK: la app habla con la API REST con fetch (`stripe.ts`).
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { BillingInterval, PlanId } from "./plans";

export type PaidPlan = Exclude<PlanId, "free">;
export const PAID_PLANS: PaidPlan[] = ["basico", "pro", "max"];

// ------------------------------------------------------------------ precios por variable de entorno
export type PriceEnv = Record<string, string | undefined>;
export const priceEnvName = (plan: PaidPlan, interval: BillingInterval) => `STRIPE_PRICE_${plan.toUpperCase()}_${interval.toUpperCase()}`;

export function priceIdFor(plan: PaidPlan, interval: BillingInterval, env: PriceEnv): string | null {
  const v = env[priceEnvName(plan, interval)]?.trim();
  return v ? v : null;
}

/** Plan e intervalo de un id de precio (los seis precios configurados). */
export function planForPrice(priceId: string | null | undefined, env: PriceEnv): { plan: PaidPlan; interval: BillingInterval } | null {
  if (!priceId) return null;
  for (const plan of PAID_PLANS) for (const interval of ["month", "year"] as const) {
    if (priceIdFor(plan, interval, env) === priceId) return { plan, interval };
  }
  return null;
}

// ------------------------------------------------------------------ firma del webhook
/**
 * Comprueba la cabecera `Stripe-Signature` (t=…,v1=…) con el secreto del endpoint: HMAC-SHA256 de «t.cuerpo»,
 * comparación en tiempo constante y como mucho `toleranceSec` de diferencia con la hora actual (contra reenvíos).
 */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, nowSec: number, toleranceSec = 300): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim().split("=") as [string, string]);
  const t = Number(parts.find(([k]) => k === "t")?.[1]);
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!Number.isFinite(t) || !sigs.length || Math.abs(nowSec - t) > toleranceSec) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex"), "utf8");
  return sigs.some((s) => {
    const got = Buffer.from(s, "utf8");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

/** Cabecera firmada (para pruebas y para el e2e). */
export function signStripePayload(payload: string, secret: string, t: number): string {
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}`;
}

// ------------------------------------------------------------------ formularios (la API de Stripe usa x-www-form-urlencoded)
type FormValue = string | number | boolean | null | undefined | FormValue[] | { [k: string]: FormValue };
/** { line_items: [{ price: "p" }] } → line_items[0][price]=p. Los null/undefined no se envían. */
export function formEncode(obj: Record<string, FormValue>): string {
  const out: string[] = [];
  const walk = (prefix: string, v: FormValue) => {
    if (v === null || v === undefined) return;
    if (Array.isArray(v)) return v.forEach((x, i) => walk(`${prefix}[${i}]`, x));
    if (typeof v === "object") return Object.entries(v).forEach(([k, x]) => walk(`${prefix}[${k}]`, x));
    out.push(`${encodeURIComponent(prefix)}=${encodeURIComponent(String(v))}`);
  };
  Object.entries(obj).forEach(([k, v]) => walk(k, v));
  return out.join("&");
}

// ------------------------------------------------------------------ lectura de objetos de Stripe
/* eslint-disable @typescript-eslint/no-explicit-any */
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : v && typeof v === "object" && typeof (v as any).id === "string" ? (v as any).id : null);
const iso = (sec: unknown): string | null => (typeof sec === "number" && sec > 0 ? new Date(sec * 1000).toISOString() : null);

export const SUB_STATUSES = ["trialing", "active", "past_due", "canceled", "incomplete", "incomplete_expired", "unpaid", "paused"] as const;

export type SubscriptionRow = {
  user_id: string; plan: PaidPlan; billing_interval: BillingInterval; status: (typeof SUB_STATUSES)[number];
  current_period_end: string | null; cancel_at_period_end: boolean; trial_end: string | null; founder: boolean;
  stripe_customer_id: string; stripe_subscription_id: string; stripe_price_id: string | null;
};

/**
 * Fila de `subscriptions` a partir de un objeto Subscription de Stripe. El usuario sale de `metadata.user_id`
 * (lo pone el checkout) o de `fallbackUser` (cliente ya conocido). null = no se puede saber de quién es o qué plan es.
 */
export function subscriptionRowFrom(sub: any, env: PriceEnv, fallbackUser: string | null = null): SubscriptionRow | null {
  if (!sub || sub.object !== "subscription") return null;
  const item = sub.items?.data?.[0];
  const priceId = str(item?.price);
  const byPrice = planForPrice(priceId, env);
  const metaPlan = ["basico", "pro", "max"].includes(sub.metadata?.plan) ? (sub.metadata.plan as PaidPlan) : null;
  const plan = byPrice?.plan ?? metaPlan;
  const interval: BillingInterval | null = byPrice?.interval ?? (item?.price?.recurring?.interval === "year" ? "year" : item?.price?.recurring?.interval === "month" ? "month" : null);
  const user = typeof sub.metadata?.user_id === "string" && /^[0-9a-f-]{36}$/i.test(sub.metadata.user_id) ? sub.metadata.user_id : fallbackUser;
  const customer = str(sub.customer);
  if (!plan || !interval || !user || !customer || typeof sub.id !== "string") return null;
  const status = (SUB_STATUSES as readonly string[]).includes(sub.status) ? (sub.status as SubscriptionRow["status"]) : "incomplete";
  return {
    user_id: user, plan, billing_interval: interval, status,
    // La API de 2025 lo lleva en cada línea; la clásica, en la suscripción.
    current_period_end: iso(sub.current_period_end ?? item?.current_period_end),
    cancel_at_period_end: !!sub.cancel_at_period_end || (typeof sub.cancel_at === "number" && sub.status !== "canceled"),
    trial_end: iso(sub.trial_end), founder: sub.metadata?.founder === "1",
    stripe_customer_id: customer, stripe_subscription_id: sub.id, stripe_price_id: priceId,
  };
}

/** Datos de una factura pagada que importan para la comisión. */
export function invoiceFacts(inv: any): { id: string; customer: string | null; subscription: string | null; amountPaid: number; currency: string; charge: string | null; paymentIntent: string | null } | null {
  if (!inv || inv.object !== "invoice" || typeof inv.id !== "string") return null;
  const subscription = str(inv.subscription) ?? str(inv.parent?.subscription_details?.subscription) ?? str(inv.lines?.data?.[0]?.subscription);
  return {
    id: inv.id, customer: str(inv.customer), subscription,
    amountPaid: Number.isFinite(inv.amount_paid) ? Math.max(0, Math.trunc(inv.amount_paid)) : 0,
    currency: typeof inv.currency === "string" ? inv.currency.toLowerCase().slice(0, 3) : "eur",
    charge: str(inv.charge), paymentIntent: str(inv.payment_intent) ?? str(inv.payments?.data?.[0]?.payment?.payment_intent),
  };
}

/** Datos de un cargo reembolsado. */
export function chargeRefundFacts(ch: any): { charge: string; invoice: string | null; paymentIntent: string | null; refunded: number } | null {
  if (!ch || ch.object !== "charge" || typeof ch.id !== "string") return null;
  return { charge: ch.id, invoice: str(ch.invoice), paymentIntent: str(ch.payment_intent), refunded: Number.isFinite(ch.amount_refunded) ? Math.max(0, Math.trunc(ch.amount_refunded)) : 0 };
}
/** Huella de la tarjeta de un cargo (antifraude de afiliados) y su cliente. */
export function chargeFingerprintFacts(ch: any): { customer: string; fingerprint: string } | null {
  if (!ch || ch.object !== "charge") return null;
  const customer = str(ch.customer);
  const fp = ch.payment_method_details?.card?.fingerprint ?? ch.payment_method_details?.sepa_debit?.fingerprint ?? null;
  if (!customer || typeof fp !== "string" || fp.length < 4 || fp.length > 64) return null;
  return { customer, fingerprint: fp };
}

/** Contracargo abierto: anula la comisión de ese cargo. */
export function disputeFacts(d: any): { charge: string | null; paymentIntent: string | null } | null {
  if (!d || d.object !== "dispute") return null;
  const charge = str(d.charge), paymentIntent = str(d.payment_intent);
  return charge || paymentIntent ? { charge, paymentIntent } : null;
}

/** Factura que no se pudo cobrar (aviso por correo). */
export function failedInvoiceFacts(inv: any): { id: string; customer: string | null; subscription: string | null; amountDue: number } | null {
  if (!inv || inv.object !== "invoice" || typeof inv.id !== "string") return null;
  return {
    id: inv.id, customer: str(inv.customer),
    subscription: str(inv.subscription) ?? str(inv.parent?.subscription_details?.subscription) ?? str(inv.lines?.data?.[0]?.subscription),
    amountDue: Number.isFinite(inv.amount_due) ? Math.max(0, Math.trunc(inv.amount_due)) : 0,
  };
}

/** Cuenta de Connect actualizada: ¿ya puede recibir transferencias? */
export function connectAccountFacts(a: any): { id: string; ready: boolean } | null {
  if (!a || a.object !== "account" || typeof a.id !== "string") return null;
  return { id: a.id, ready: a.capabilities?.transfers === "active" };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pago de la comisión del tablón de marcas (sesión de Checkout en modo `payment` con `metadata.kind = market_fee`). */
export function marketFeeFacts(s: any): { appId: string; session: string; paymentIntent: string | null; amount: number; paid: boolean } | null {
  if (!s || s.object !== "checkout.session" || s.metadata?.kind !== "market_fee" || typeof s.id !== "string") return null;
  const appId = typeof s.metadata?.app_id === "string" && UUID_RE.test(s.metadata.app_id) ? s.metadata.app_id : null;
  if (!appId) return null;
  return {
    appId, session: s.id, paymentIntent: str(s.payment_intent),
    amount: Number.isFinite(s.amount_total) ? Math.max(0, Math.trunc(s.amount_total)) : 0,
    paid: s.payment_status === "paid" || s.payment_status === "no_payment_required",
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * ¿Hay clave secreta de Stripe en el servidor? Ya NO es el interruptor de la facturación (desde el 17/12): la fase
 * (`off` / `prelaunch` / `live`) la decide el dueño en /lanzamiento y la calcula `getLaunch()` (src/lib/launch/server.ts).
 * Sin esta clave nunca se cobra (la fase se queda en prelanzamiento aunque llegue la fecha).
 */
export function stripeKeySet(env: Record<string, string | undefined> = process.env): boolean {
  return !!env.STRIPE_SECRET_KEY?.trim();
}
