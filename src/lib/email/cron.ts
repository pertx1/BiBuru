import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { getLaunch } from "@/lib/launch/server";
import { PLANS, type PlanId } from "@/lib/billing/plans";
import { firstChargeCents, trialEndingSoon } from "@/lib/billing/trial";
import { emailLimits } from "./budget";
import { launchCampaigns } from "./campaigns";
import { emailUser } from "./notify";
import { deliverQueued, emailProvider, type DeliverSummary } from "./send";

/**
 * Correos del cron de cada minuto (/api/cron/reminders; no hace falta otro cron: Vercel Hobby limita cuántos hay).
 * Sin proveedor configurado no hace nada. Todo idempotente (claves únicas en `email_log`).
 */
export type EmailCronSummary = { campaigns: Record<string, number>; trialEnd: number; deliver: DeliverSummary | null };

/** Cuenta atrás y lanzamiento para toda la lista (la cola los reparte por días según el tope). */
export async function runLaunchEmails(admin: AdminClient, now: Date): Promise<Record<string, number>> {
  const launch = await getLaunch();
  if (launch.mode === "off" || !launch.launchAt) return {};
  const { count } = await admin.from("waitlist").select("id", { count: "exact", head: true });
  const out: Record<string, number> = {};
  for (const c of launchCampaigns({ mode: launch.mode, phase: launch.phase, launchAt: launch.launchAt, now, recipients: count ?? 0, limits: emailLimits(process.env) })) {
    const { data, error } = await admin.rpc("email_enqueue_waitlist", { p_campaign: c.key, p_kind: c.kind, p_template: c.template, p_params: c.params, p_priority_base: c.priorityBase } as never);
    if (error) { console.error("[correo] campaña", c.key, error.message); continue; }
    out[c.key] = Number(data ?? 0);
  }
  return out;
}

/** Fin de la prueba con tarjeta: correo 2 días antes del primer cobro (además del aviso push). */
export async function runTrialEndEmails(admin: AdminClient, now: Date): Promise<number> {
  const until = new Date(now.getTime() + 3 * 86_400_000).toISOString();
  const { data, error } = await admin.from("subscriptions").select("user_id, stripe_subscription_id, plan, billing_interval, founder, trial_end, cancel_at_period_end")
    .eq("status", "trialing").eq("cancel_at_period_end", false).gt("trial_end", now.toISOString()).lte("trial_end", until).limit(200);
  if (error) throw new Error(error.message);
  let n = 0;
  for (const t of data ?? []) {
    if (!t.trial_end || !trialEndingSoon(t.trial_end, now)) continue;
    const plan = t.plan as PlanId;
    const r = await emailUser(admin, t.user_id, {
      key: `trial-end:${t.stripe_subscription_id}:${t.trial_end.slice(0, 10)}`, kind: "billing", template: "trial-ending",
      params: { planName: PLANS[plan]?.name ?? "tu plan", trialEnd: t.trial_end, amountCents: firstChargeCents(plan, t.billing_interval, t.founder) },
    });
    if (r.status === "queued") n++;
  }
  return n;
}

export async function runEmailCron(admin: AdminClient, now = new Date()): Promise<EmailCronSummary> {
  const out: EmailCronSummary = { campaigns: {}, trialEnd: 0, deliver: null };
  if (!emailProvider()) return out;
  out.campaigns = await runLaunchEmails(admin, now).catch((e) => { console.error("[correo] lanzamiento:", e instanceof Error ? e.message : e); return {}; });
  out.trialEnd = await runTrialEndEmails(admin, now).catch((e) => { console.error("[correo] prueba:", e instanceof Error ? e.message : e); return 0; });
  out.deliver = await deliverQueued(admin, { batch: 10, now });
  return out;
}
