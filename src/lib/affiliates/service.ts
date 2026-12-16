import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { AFFILIATE_CONNECT_MIN_CENTS } from "@/lib/billing/plans";
import { createBalanceCredit, createTransfer, StripeError } from "@/lib/billing/stripe";
import { emailUser, userEmail } from "@/lib/email/notify";
import { todayISO } from "@/lib/dates";
import { connectEnabled, connectPayoutDue, matured, payoutRoute, selfReferral, transientStripeStatus, type Party } from "./rules";

/**
 * Afiliados automáticos (cron de cada minuto, /api/cron/reminders). Sin nada que hacer, son dos consultas baratas.
 *  1. Comisiones cuya garantía terminó: antifraude (misma persona/correo/cliente/tarjeta) → `void` o `available`.
 *  2. Abonos (solo en fase «live», con Stripe): saldo a favor en su suscripción o, con Connect, transferencia mensual.
 *     Cada abono se reclama en SQL antes de llamar a Stripe y su id es la clave de idempotencia (nunca dos veces).
 *  3. Correos al afiliado: nuevo registro, comisión disponible (si aún no se puede aplicar), saldo aplicado, pago enviado.
 */

/** Datos de una persona para el antifraude: correo, cliente de Stripe y huellas de tarjeta. */
export async function affiliateParty(admin: AdminClient, userId: string): Promise<Party> {
  const [email, bs, fp] = await Promise.all([
    userEmail(admin, userId),
    admin.from("billing_state").select("stripe_customer_id").eq("user_id", userId).maybeSingle(),
    admin.from("billing_fingerprints").select("fingerprint").eq("user_id", userId).limit(50),
  ]);
  return { userId, email, customerId: bs.data?.stripe_customer_id ?? null, fingerprints: (fp.data ?? []).map((r) => r.fingerprint) };
}

export type AffiliateCronSummary = { matured: number; voided: number; credited: number; transferred: number; failed: number; referralEmails: number };

/** Paso 1: comisiones que maduran (también en prelanzamiento: no llama a Stripe). */
export async function matureCommissions(admin: AdminClient, now: Date): Promise<{ matured: number; voided: number; byAffiliate: Map<string, number> }> {
  const out = { matured: 0, voided: 0, byAffiliate: new Map<string, number>() };
  const { data: due, error } = await admin.from("affiliate_commissions")
    .select("id, status, available_at, affiliate_id, commission_cents, referrals(referred_user_id), affiliates(user_id)")
    .eq("status", "pending").lte("available_at", now.toISOString()).order("available_at").limit(200);
  if (error) throw new Error(`comisiones: ${error.message}`);
  const parties = new Map<string, Promise<Party>>();
  const party = (u: string) => { if (!parties.has(u)) parties.set(u, affiliateParty(admin, u)); return parties.get(u)!; };
  for (const c of due ?? []) {
    if (!matured(c, now)) continue;
    const referred = (c.referrals as unknown as { referred_user_id: string } | null)?.referred_user_id;
    const owner = (c.affiliates as unknown as { user_id: string } | null)?.user_id;
    if (!referred || !owner) continue;
    const reason = selfReferral(await party(owner), await party(referred));
    const { data: upd, error: e2 } = await admin.from("affiliate_commissions")
      .update(reason ? { status: "void", void_reason: reason, commission_cents: 0 } : { status: "available" })
      .eq("id", c.id).eq("status", "pending").select("id");
    if (e2) throw new Error(`madurar: ${e2.message}`);
    if (!upd?.length) continue;
    if (reason) out.voided++;
    else {
      out.matured++;
      out.byAffiliate.set(c.affiliate_id, (out.byAffiliate.get(c.affiliate_id) ?? 0) + c.commission_cents);
    }
  }
  return out;
}

/** Paso 2: abonar lo disponible a un afiliado (o retomar un abono a medias). */
async function payAffiliate(admin: AdminClient, aff: { id: string; user_id: string; payout_method: string; connect_ready: boolean; connect_account_id: string | null }, now: Date, s: AffiliateCronSummary) {
  const { data: pendingPayout } = await admin.from("affiliate_payouts").select("method").eq("affiliate_id", aff.id).eq("status", "pending").maybeSingle();
  const [{ data: bs }, { data: subs }, { data: lastConnect }] = await Promise.all([
    admin.from("billing_state").select("stripe_customer_id").eq("user_id", aff.user_id).maybeSingle(),
    admin.from("subscriptions").select("stripe_customer_id").eq("user_id", aff.user_id).in("status", ["active", "trialing", "past_due"]).limit(1),
    admin.from("affiliate_payouts").select("done_at").eq("affiliate_id", aff.id).eq("method", "connect").eq("status", "done").order("done_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const customerId = subs?.[0]?.stripe_customer_id ?? bs?.stripe_customer_id ?? null;
  const route = (pendingPayout?.method as "credit" | "connect" | undefined) ?? payoutRoute({
    connectEnabled: connectEnabled(process.env), method: aff.payout_method, connectReady: aff.connect_ready, connectAccount: aff.connect_account_id,
    customerId, activeSubscription: !!subs?.length,
  });
  if (!route) return "accumulated" as const;
  if (route === "connect" && !pendingPayout && !connectPayoutDue(lastConnect?.done_at ?? null, now)) return "waiting" as const;
  const { data: p, error } = await admin.rpc("affiliate_payout_claim", { p_affiliate: aff.id, p_method: route, p_min_cents: route === "connect" ? AFFILIATE_CONNECT_MIN_CENTS : 1 });
  if (error) throw new Error(`abono: ${error.message}`);
  const payout = p as unknown as { id: string; amount_cents: number; method: string } | null;
  if (!payout?.id) return "waiting" as const;
  try {
    const stripeId = payout.method === "connect"
      ? await createTransfer(aff.connect_account_id ?? "", payout.amount_cents, `aff-payout-${payout.id}`, payout.id)
      : await createBalanceCredit(customerId ?? "", payout.amount_cents, `aff-payout-${payout.id}`, payout.id);
    await admin.rpc("affiliate_payout_finish", { p_payout: payout.id, p_result: "done", p_stripe_id: stripeId, p_error: "" });
    if (payout.method === "connect") s.transferred++; else s.credited++;
    await emailUser(admin, aff.user_id, {
      key: `aff-${payout.method === "connect" ? "paid" : "credit"}:${payout.id}`, kind: "affiliate",
      template: payout.method === "connect" ? "affiliate-paid" : "affiliate-credit", params: { amountCents: payout.amount_cents },
    });
    return "done" as const;
  } catch (e) {
    const status = e instanceof StripeError ? e.status : null;
    const msg = (e instanceof Error ? e.message : String(e)).slice(0, 300);
    await admin.rpc("affiliate_payout_finish", { p_payout: payout.id, p_result: transientStripeStatus(status) ? "retry" : "failed", p_stripe_id: "", p_error: msg });
    console.error("[afiliados] abono:", payout.method, status, msg);
    s.failed++;
    return "failed" as const;
  }
}

/** Correo «alguien se ha registrado con tu enlace» (registros de los 2 últimos días; idempotente por registro). */
async function referralEmails(admin: AdminClient, now: Date): Promise<number> {
  const { data } = await admin.from("referrals").select("id, affiliates(user_id)").gte("created_at", new Date(now.getTime() - 2 * 86_400_000).toISOString()).limit(200);
  let n = 0;
  for (const r of data ?? []) {
    const owner = (r.affiliates as unknown as { user_id: string } | null)?.user_id;
    if (!owner) continue;
    const res = await emailUser(admin, owner, { key: `aff-ref:${r.id}`, kind: "affiliate", template: "affiliate-referral" });
    if (res.status === "queued") n++;
  }
  return n;
}

export async function runAffiliateCron(admin: AdminClient, now: Date, opts: { charge: boolean; emails: boolean }): Promise<AffiliateCronSummary> {
  const s: AffiliateCronSummary = { matured: 0, voided: 0, credited: 0, transferred: 0, failed: 0, referralEmails: 0 };
  if (opts.emails) s.referralEmails = await referralEmails(admin, now).catch((e) => { console.error("[afiliados] correos:", e instanceof Error ? e.message : e); return 0; });
  const m = await matureCommissions(admin, now);
  s.matured = m.matured; s.voided = m.voided;
  // Abonos: solo con la facturación lanzada (hay clave de Stripe y se cobra).
  const ready = new Set<string>(m.byAffiliate.keys());
  if (opts.charge) {
    const [{ data: avail }, { data: inFlight }] = await Promise.all([
      admin.from("affiliate_commissions").select("affiliate_id").eq("status", "available").is("payout_id", null).limit(1000),
      admin.from("affiliate_payouts").select("affiliate_id").eq("status", "pending").limit(200),
    ]);
    for (const r of [...(avail ?? []), ...(inFlight ?? [])]) ready.add(r.affiliate_id);
  }
  if (!ready.size) return s;
  const { data: affs } = await admin.from("affiliates").select("id, user_id, status, payout_method, connect_ready, connect_account_id").in("id", [...ready]);
  for (const a of affs ?? []) {
    let result: string = "accumulated";
    if (opts.charge && a.status === "approved") {
      result = await payAffiliate(admin, a, now, s).catch((e) => { console.error("[afiliados]", e instanceof Error ? e.message : e); s.failed++; return "failed"; });
    }
    // Recién disponible y no se ha podido aplicar: se le avisa (una vez al día como mucho).
    const fresh = m.byAffiliate.get(a.id) ?? 0;
    if (fresh > 0 && result !== "done" && opts.emails) {
      await emailUser(admin, a.user_id, { key: `aff-available:${a.id}:${todayISO(now)}`, kind: "affiliate", template: "affiliate-available", params: { amountCents: fresh } });
    }
  }
  return s;
}
