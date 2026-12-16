import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { afterRefund, commissionFor, commissionWindowOpen } from "./commission";
import { AFFILIATE_COMMISSION_MONTHS, PLANS, type PlanId } from "./plans";
import { chargeFingerprintFacts, chargeRefundFacts, connectAccountFacts, disputeFacts, failedInvoiceFacts, invoiceFacts, marketFeeFacts, subscriptionRowFrom } from "./stripe-core";
import { availableAt, selfReferral } from "@/lib/affiliates/rules";
import { affiliateParty } from "@/lib/affiliates/service";
import { emailUser } from "@/lib/email/notify";
import { finishAcceptance } from "@/lib/marketplace/service";
import { handleStudioTopup } from "@/lib/ai-studio/topup";

/**
 * Eventos de Stripe → base de datos (con la clave de servicio). Lo llama `/api/stripe/webhook` tras comprobar la firma
 * y reclamar el id del evento (idempotencia). Cada función es segura si llega dos veces o fuera de orden:
 * upsert por id de Stripe y comisiones únicas por factura.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type StripeEvent = { id: string; type: string; data: { object: any } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idOf = (v: unknown): string | null => (typeof v === "string" ? v : v && typeof v === "object" && typeof (v as any).id === "string" ? (v as any).id : null);

async function userForCustomer(admin: AdminClient, customer: string | null): Promise<string | null> {
  if (!customer) return null;
  const { data } = await admin.from("billing_state").select("user_id").eq("stripe_customer_id", customer).maybeSingle();
  if (data) return data.user_id;
  const { data: sub } = await admin.from("subscriptions").select("user_id").eq("stripe_customer_id", customer).limit(1).maybeSingle();
  return sub?.user_id ?? null;
}

async function rememberCustomer(admin: AdminClient, userId: string, customer: string) {
  const { error } = await admin.from("billing_state").upsert({ user_id: userId, stripe_customer_id: customer }, { onConflict: "user_id" });
  if (error) throw new Error(`billing_state: ${error.message}`);
}

async function upsertSubscription(admin: AdminClient, sub: any) {
  const fallback = await userForCustomer(admin, idOf(sub?.customer));
  const row = subscriptionRowFrom(sub, process.env, fallback);
  if (!row) { console.warn("[stripe] suscripción sin usuario o sin plan conocido:", idOf(sub)); return; }
  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "stripe_subscription_id" });
  if (error) throw new Error(`subscriptions: ${error.message}`);
  await rememberCustomer(admin, row.user_id, row.stripe_customer_id);
  // Una sola prueba por persona: en cuanto Stripe crea una suscripción con prueba, queda gastada.
  if (row.trial_end) {
    const { error: e2 } = await admin.from("billing_state").update({ paid_trial_used_at: new Date().toISOString() }).eq("user_id", row.user_id).is("paid_trial_used_at", null);
    if (e2) throw new Error(`billing_state prueba: ${e2.message}`);
  }
  if (row.founder && ["active", "trialing", "past_due"].includes(row.status)) {
    await admin.rpc("confirm_founder_seat", { p_user: row.user_id, p_subscription: row.stripe_subscription_id });
  }
}

/**
 * Comisión del tablón de marcas pagada: la solicitud pasa a «aceptada» (idempotente en SQL) y entonces se crea la
 * colaboración del creador y se le avisa. Un pago que no cubre la comisión no acepta nada (se revisa a mano).
 */
async function marketFeePaid(admin: AdminClient, s: any) {
  const f = marketFeeFacts(s);
  if (!f || !f.paid) return;
  const { data: status, error } = await admin.rpc("marketplace_fee_paid", { p_app: f.appId, p_session: f.session, p_payment_intent: f.paymentIntent ?? "", p_amount: f.amount });
  if (error) {
    if (error.message.includes("amount_mismatch")) { console.error("[stripe] comisión con importe menor:", f.session); return; }
    throw new Error(`marketplace_fee_paid: ${error.message}`);
  }
  if (status === "accepted") await finishAcceptance(admin, f.appId);
  else if (status) console.warn("[stripe] comisión pagada de una solicitud que ya no estaba pendiente (revisar devolución):", f.appId, status);
}

async function checkoutCompleted(admin: AdminClient, s: any) {
  if (s?.metadata?.kind === "market_fee") return marketFeePaid(admin, s);
  if (await handleStudioTopup(admin, s)) return; // recarga del Estudio IA (src/lib/ai-studio/topup.ts)
  const user = typeof s?.client_reference_id === "string" && UUID.test(s.client_reference_id) ? s.client_reference_id : null;
  const customer = idOf(s?.customer);
  if (user && customer) await rememberCustomer(admin, user, customer);
  const subId = idOf(s?.subscription);
  if (user && subId && s?.metadata?.founder === "1") await admin.rpc("confirm_founder_seat", { p_user: user, p_subscription: subId });
}

async function checkoutExpired(admin: AdminClient, s: any) {
  const user = typeof s?.client_reference_id === "string" && UUID.test(s.client_reference_id) ? s.client_reference_id : null;
  if (user && s?.metadata?.founder === "1") await admin.rpc("release_founder_seat", { p_user: user });
}

/** Comisión del afiliado por una factura pagada (mientras dure la suscripción de quien trajo). */
async function invoicePaid(admin: AdminClient, inv: any) {
  const f = invoiceFacts(inv);
  if (!f || f.amountPaid <= 0) return; // facturas de 0 € (prueba) no generan comisión
  let user: string | null = null;
  if (f.subscription) {
    const { data } = await admin.from("subscriptions").select("user_id").eq("stripe_subscription_id", f.subscription).maybeSingle();
    user = data?.user_id ?? null;
  }
  user ??= await userForCustomer(admin, f.customer);
  if (!user) return;
  const { data: ref } = await admin.from("referrals").select("id, affiliate_id, referred_user_id, affiliates(user_id, status, percent_bp)").eq("referred_user_id", user).maybeSingle();
  const aff = ref?.affiliates as unknown as { user_id: string; status: string; percent_bp: number } | null;
  if (!ref || !aff || aff.status !== "approved") return;
  // Solo los 12 primeros meses desde el primer pago de este referido (las anuladas también marcan el inicio).
  const paidAt = typeof inv.status_transitions?.paid_at === "number" ? new Date(inv.status_transitions.paid_at * 1000).toISOString() : new Date().toISOString();
  const { data: first } = await admin.from("affiliate_commissions").select("paid_on").eq("referral_id", ref.id).order("paid_on", { ascending: true }).limit(1).maybeSingle();
  if (!commissionWindowOpen(first?.paid_on ?? null, paidAt, AFFILIATE_COMMISSION_MONTHS)) return;
  // Antifraude al crearla (mismo correo o mismo cliente de Stripe); la tarjeta se mira otra vez al acabar la garantía.
  const [me, them] = await Promise.all([affiliateParty(admin, aff.user_id), affiliateParty(admin, user)]);
  const fraud = selfReferral(me, { ...them, customerId: them.customerId ?? f.customer });
  const cents = commissionFor(f.amountPaid, aff.percent_bp);
  const { data: created, error } = await admin.from("affiliate_commissions").upsert({
    affiliate_id: ref.affiliate_id, referral_id: ref.id, stripe_invoice_id: f.id, stripe_charge_id: f.charge, stripe_payment_intent_id: f.paymentIntent,
    amount_cents: f.amountPaid, commission_cents: fraud ? 0 : cents, currency: f.currency, paid_on: paidAt, available_at: availableAt(paidAt),
    ...(fraud ? { status: "void", void_reason: fraud } : {}),
  }, { onConflict: "stripe_invoice_id", ignoreDuplicates: true }).select("id, available_at");
  if (error) throw new Error(`affiliate_commissions: ${error.message}`);
  if (!fraud && created?.length && cents > 0) {
    await emailUser(admin, aff.user_id, { key: `aff-earned:${created[0].id}`, kind: "affiliate", template: "affiliate-earned", params: { commissionCents: cents, availableAt: created[0].available_at } });
  }
}

/** Reembolso: anula la comisión (total) o la recalcula (parcial). Una ya pagada al afiliado no se toca. */
async function chargeRefunded(admin: AdminClient, ch: any) {
  const f = chargeRefundFacts(ch);
  if (!f) return;
  const ors = [`stripe_charge_id.eq.${f.charge}`, f.paymentIntent && `stripe_payment_intent_id.eq.${f.paymentIntent}`, f.invoice && `stripe_invoice_id.eq.${f.invoice}`].filter(Boolean).join(",");
  const { data: rows } = await admin.from("affiliate_commissions").select("id, amount_cents, status, payout_id, affiliates(percent_bp)").or(ors);
  for (const r of rows ?? []) {
    const bp = (r.affiliates as unknown as { percent_bp: number } | null)?.percent_bp ?? 0;
    const next = afterRefund(r, f.refunded, bp);
    if (!next) continue;
    const { error } = await admin.from("affiliate_commissions")
      .update({ status: next.status, commission_cents: next.commission_cents, ...(next.status === "void" ? { void_reason: "refund" } : {}) })
      .eq("id", r.id).eq("status", r.status).is("payout_id", null);
    if (error) throw new Error(`affiliate_commissions refund: ${error.message}`);
  }
}

/** Contracargo: la comisión de ese cargo se anula (si aún no se ha abonado). */
async function disputeCreated(admin: AdminClient, d: any) {
  const f = disputeFacts(d);
  if (!f) return;
  const ors = [f.charge && `stripe_charge_id.eq.${f.charge}`, f.paymentIntent && `stripe_payment_intent_id.eq.${f.paymentIntent}`].filter(Boolean).join(",");
  const { error } = await admin.from("affiliate_commissions").update({ status: "void", commission_cents: 0, void_reason: "dispute" })
    .or(ors).in("status", ["pending", "available"]).is("payout_id", null);
  if (error) throw new Error(`affiliate_commissions dispute: ${error.message}`);
}

/** Cargo cobrado: guarda la huella de la tarjeta de quien paga (antifraude de afiliados). */
async function chargeSucceeded(admin: AdminClient, ch: any) {
  const f = chargeFingerprintFacts(ch);
  if (!f) return;
  const user = await userForCustomer(admin, f.customer);
  if (!user) return;
  const { error } = await admin.from("billing_fingerprints").upsert({ user_id: user, fingerprint: f.fingerprint }, { onConflict: "user_id,fingerprint", ignoreDuplicates: true });
  if (error) throw new Error(`billing_fingerprints: ${error.message}`);
}

const planName = (plan: unknown) => PLANS[plan as PlanId]?.name ?? "tu plan";

/** Cobro fallido: correo para que revise la tarjeta (además de los avisos de Stripe, si los tiene). */
async function invoiceFailed(admin: AdminClient, inv: any) {
  const f = failedInvoiceFacts(inv);
  if (!f || f.amountDue <= 0) return;
  let user: string | null = null, plan: string | null = null;
  if (f.subscription) {
    const { data } = await admin.from("subscriptions").select("user_id, plan").eq("stripe_subscription_id", f.subscription).maybeSingle();
    user = data?.user_id ?? null; plan = data?.plan ?? null;
  }
  user ??= await userForCustomer(admin, f.customer);
  if (!user) return;
  await emailUser(admin, user, { key: `payment-failed:${f.id}`, kind: "billing", template: "payment-failed", params: { planName: planName(plan), amountCents: f.amountDue } });
}

/** Suscripción terminada: correo de confirmación (una vez por suscripción). */
async function subscriptionDeleted(admin: AdminClient, sub: any) {
  await upsertSubscription(admin, sub);
  const id = idOf(sub);
  if (!id) return;
  const { data } = await admin.from("subscriptions").select("user_id, plan, status").eq("stripe_subscription_id", id).maybeSingle();
  if (!data || data.status !== "canceled") return;
  await emailUser(admin, data.user_id, { key: `sub-canceled:${id}`, kind: "billing", template: "subscription-canceled", params: { planName: planName(data.plan) } });
}

/** Cuenta de Connect de un afiliado: ¿ya puede recibir transferencias? */
async function accountUpdated(admin: AdminClient, a: any) {
  const f = connectAccountFacts(a);
  if (!f) return;
  const { error } = await admin.from("affiliates").update({ connect_ready: f.ready }).eq("connect_account_id", f.id);
  if (error) throw new Error(`affiliates connect: ${error.message}`);
}

export async function handleStripeEvent(admin: AdminClient, event: StripeEvent): Promise<"handled" | "ignored"> {
  const o = event.data?.object;
  switch (event.type) {
    case "checkout.session.completed": await checkoutCompleted(admin, o); return "handled";
    case "checkout.session.async_payment_succeeded":
      if (o?.metadata?.kind === "market_fee") { await marketFeePaid(admin, o); return "handled"; }
      return (await handleStudioTopup(admin, o)) ? "handled" : "ignored";
    case "checkout.session.expired": await checkoutExpired(admin, o); return "handled";
    case "customer.subscription.deleted": await subscriptionDeleted(admin, o); return "handled";
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
    // Stripe lo manda 3 días antes del fin de la prueba: se refresca la fila (el aviso propio sale a 2 días, desde el cron).
    case "customer.subscription.trial_will_end":
      await upsertSubscription(admin, o); return "handled";
    case "invoice.paid": await invoicePaid(admin, o); return "handled";
    case "charge.refunded": await chargeRefunded(admin, o); return "handled";
    case "charge.succeeded": await chargeSucceeded(admin, o); return "handled";
    case "charge.dispute.created": await disputeCreated(admin, o); return "handled";
    case "invoice.payment_failed": await invoiceFailed(admin, o); return "handled";
    case "account.updated": await accountUpdated(admin, o); return "handled";
    default: return "ignored";
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */
