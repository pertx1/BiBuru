import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runReminders } from "@/lib/notifications/cron";
import { webPushSender } from "@/lib/notifications/push";
import { runReviewCron } from "@/lib/review/service";
import { runLaunchPush } from "@/lib/launch/push";
import { canCharge } from "@/lib/launch/server";
import { runAffiliateCron } from "@/lib/affiliates/service";
import { runEmailCron } from "@/lib/email/cron";
import { emailProvider } from "@/lib/email/send";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Comparación en tiempo constante del secreto del cron. */
function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 20) return false;
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  return timingSafeEqual(digest(given), digest(secret));
}

async function handle(request: NextRequest) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: "CRON_SECRET sin configurar" }, { status: 503 });
  if (!authorized(request)) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const admin = createAdminClient();
    const summary = await runReminders(admin, webPushSender());
    // Revisiones diaria, semanal y mensual: se generan a su hora aunque no haya avisos activados (y avisan si los hay).
    let sender = null;
    try { sender = webPushSender(); } catch { /* sin VAPID: se generan igual, sin aviso */ }
    const reviews = await runReviewCron(admin, sender).catch((e) => { console.error("[cron] reviews:", e instanceof Error ? e.message : e); return { created: 0, notified: 0 }; });
    // Lanzamiento: aviso a quien está en la lista con cuenta (solo ya lanzado, las primeras 72 h; idempotente).
    const launch = await runLaunchPush(admin, sender).catch((e) => { console.error("[cron] lanzamiento:", e instanceof Error ? e.message : e); return { sent: 0, skipped: 0 }; });
    // Afiliados: comisiones que maduran y abonos automáticos (solo con la facturación lanzada) + sus correos.
    const affiliates = await runAffiliateCron(admin, new Date(), { charge: await canCharge(), emails: !!emailProvider() })
      .catch((e) => { console.error("[cron] afiliados:", e instanceof Error ? e.message : e); return null; });
    // Correos: cuenta atrás y lanzamiento a la lista, fin de prueba y la cola (respetando el tope del proveedor). Va al final.
    const email = await runEmailCron(admin).catch((e) => { console.error("[cron] correo:", e instanceof Error ? e.message : e); return null; });
    return NextResponse.json({ ok: true, ...summary, reviews, launch, affiliates, email }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[cron] reminders:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Error al procesar los avisos" }, { status: 500 });
  }
}

// POST lo usa Supabase Cron (pg_net); GET permite configurarlo también desde cron-job.org.
export const POST = handle;
export const GET = handle;
