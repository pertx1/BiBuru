import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { emailAllowance, emailLimits, MAX_EMAIL_ATTEMPTS, retryDelayMinutes } from "./budget";
import { emailProviderFrom, type EmailProvider } from "./providers";
import { isTemplateId, renderEmail, TEMPLATE_CATEGORY, type TemplateId } from "./templates";
import { maskEmail, unsubscribeOneClickUrl, unsubscribePageUrl, unsubscribeSecret, unsubscribeToken } from "./unsubscribe";

/**
 * Envío de correos (solo servidor, con la clave de servicio). Todo correo:
 *   1. se ENCOLA en `email_log` con su clave única (`enqueueEmail`): si ya estaba, no se repite;
 *   2. se RECLAMA en SQL (`email_claim`) respetando el tope diario/mensual del proveedor;
 *   3. se envía y se marca: `sent`, `failed` (4xx permanente o demasiados intentos) o vuelve a la cola (fallo temporal).
 * Lo que no cabe hoy, o falla un momento, lo envía el cron de cada minuto (/api/cron/reminders → `deliverQueued`).
 * Nunca lanza hacia quien lo llama: un correo nunca rompe una acción de la app. En los registros, el correo enmascarado.
 */

export function appOrigin(env: Record<string, string | undefined> = process.env): string {
  const explicit = env.APP_URL?.trim() || env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "https://bi-buru.vercel.app";
}

export const emailProvider = (): EmailProvider | null => emailProviderFrom(process.env);

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

export type EnqueueInput = {
  key: string; to: string; userId?: string | null; kind: string; template: TemplateId;
  params?: Record<string, unknown>; priority?: number; sendAfter?: Date;
};
export type EnqueueResult = { status: "queued" | "duplicate" | "skipped" | "invalid" | "error"; id: string | null };

/** Encola un correo (idempotente por `key`). Sin proveedor queda registrado como «sin proveedor» y no se envía. */
export async function enqueueEmail(admin: AdminClient, i: EnqueueInput): Promise<EnqueueResult> {
  try {
    const to = i.to.trim().toLowerCase();
    if (!EMAIL_RE.test(to) || to.length > 254) return { status: "invalid", id: null };
    const category = TEMPLATE_CATEGORY[i.template];
    let skip: string | null = emailProvider() ? null : "sin proveedor";
    if (!skip && category === "marketing") {
      const { data } = await admin.from("email_suppressions").select("email").eq("email", to).maybeSingle();
      if (data) skip = "baja";
    }
    const { data, error } = await admin.from("email_log").upsert({
      dedupe_key: i.key.slice(0, 300), to_email: to, user_id: i.userId ?? null, kind: i.kind.slice(0, 40), category, template: i.template,
      params: (i.params ?? {}) as { [key: string]: Json }, priority: i.priority ?? 1000, send_after: (i.sendAfter ?? new Date()).toISOString(),
      ...(skip ? { status: "skipped", error: skip } : {}),
    }, { onConflict: "dedupe_key", ignoreDuplicates: true }).select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) return { status: "duplicate", id: null };
    return { status: skip ? "skipped" : "queued", id: data[0].id };
  } catch (e) {
    console.error("[correo] encolar", i.kind, maskEmail(i.to), e instanceof Error ? e.message : e);
    return { status: "error", id: null };
  }
}

export type DeliverSummary = { sent: number; failed: number; retry: number; skipped: number; noProvider: boolean };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Envía lo que haya en cola y quepa en el tope (o solo `ids`). `batch` = máximo por llamada (por defecto 10, que cabe en
 * los 30 s del cron con la pausa entre envíos que pide Resend: 2 por segundo).
 */
export async function deliverQueued(admin: AdminClient, o: { ids?: string[]; batch?: number; now?: Date } = {}): Promise<DeliverSummary> {
  const out: DeliverSummary = { sent: 0, failed: 0, retry: 0, skipped: 0, noProvider: false };
  const provider = emailProvider();
  if (!provider) { out.noProvider = true; return out; }
  if (o.ids && !o.ids.length) return out;
  try {
    const { data: st, error: se } = await admin.rpc("email_stats");
    if (se) throw new Error(se.message);
    const s = (st ?? [])[0];
    const allow = emailAllowance(emailLimits(process.env), { today: s?.sent_today ?? 0, month: s?.sent_month ?? 0 }, o.batch ?? 10);
    if (allow.total <= 0) return out;
    const { data: rows, error } = await admin.rpc("email_claim", { p_ids: o.ids ?? null, p_limit: allow.total, p_marketing: allow.marketing } as never);
    if (error) throw new Error(error.message);
    const origin = appOrigin();
    const secret = unsubscribeSecret(process.env);
    const gap = Math.max(0, Number(process.env.EMAIL_SEND_GAP_MS ?? 550) || 0);
    let first = true;
    for (const r of (rows ?? []) as { id: string; to_email: string; template: string; params: Json; category: string; attempts: number; kind: string }[]) {
      const now = o.now ?? new Date();
      const done = (patch: Record<string, unknown>) => admin.from("email_log").update({ locked_until: null, ...patch }).eq("id", r.id).eq("status", "sending");
      if (!isTemplateId(r.template)) { await done({ status: "failed", error: "plantilla desconocida" }); out.failed++; continue; }
      const marketing = r.category === "marketing";
      const token = marketing && secret ? unsubscribeToken(r.to_email, secret) : null;
      if (marketing && !token) { await done({ status: "skipped", error: "sin secreto para la baja" }); out.skipped++; continue; }
      const mail = renderEmail(r.template, (r.params ?? {}) as Record<string, unknown>, { origin, now, unsubscribeUrl: token ? unsubscribePageUrl(origin, token) : null });
      if (!mail) { await done({ status: "skipped", error: "caducado" }); out.skipped++; continue; }
      if (!first && gap) await sleep(gap);
      first = false;
      const res = await provider.send({
        from: provider.from, replyTo: provider.replyTo, to: r.to_email, subject: mail.subject, html: mail.html, text: mail.text, idempotencyKey: r.id,
        headers: token ? { "List-Unsubscribe": `<${unsubscribeOneClickUrl(origin, token)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined,
      }).catch((e): { ok: false; permanent: boolean; error: string } => ({ ok: false, permanent: false, error: e instanceof Error ? e.message : String(e) }));
      if (res.ok) {
        await done({ status: "sent", sent_at: new Date().toISOString(), provider: provider.name, provider_id: res.id?.slice(0, 200) ?? null, error: null });
        out.sent++;
      } else if (res.permanent || r.attempts >= MAX_EMAIL_ATTEMPTS) {
        await done({ status: "failed", error: res.error.slice(0, 300), provider: provider.name });
        console.warn("[correo] fallido", r.kind, maskEmail(r.to_email), res.error);
        out.failed++;
      } else {
        await done({ status: "queued", error: res.error.slice(0, 300), send_after: new Date(now.getTime() + retryDelayMinutes(r.attempts) * 60_000).toISOString() });
        out.retry++;
      }
    }
  } catch (e) {
    console.error("[correo] envío:", e instanceof Error ? e.message : e);
  }
  return out;
}

/** Encola y, si cabe, lo envía ya. Para usar dentro de `after()` (no retrasa la respuesta). */
export async function sendEmailNow(admin: AdminClient, i: EnqueueInput): Promise<EnqueueResult & { sent?: boolean }> {
  const r = await enqueueEmail(admin, i);
  if (r.status !== "queued" || !r.id) return r;
  const d = await deliverQueued(admin, { ids: [r.id], batch: 1 });
  return { ...r, sent: d.sent > 0 };
}

export type EmailPanelStats = { sentToday: number; sentMonth: number; queued: number; failed7d: number; skipped7d: number; lastSentAt: string | null };
export async function emailPanelStats(admin: AdminClient): Promise<EmailPanelStats | null> {
  const { data, error } = await admin.rpc("email_stats");
  if (error) { console.error("[correo] cifras:", error.message); return null; }
  const s = (data ?? [])[0];
  return s ? { sentToday: s.sent_today, sentMonth: s.sent_month, queued: s.queued, failed7d: s.failed_7d, skipped7d: s.skipped_7d, lastSentAt: s.last_sent_at } : null;
}
