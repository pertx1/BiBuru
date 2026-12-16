import "server-only";
import { inQuietHours } from "@/lib/notifications/planning";
import { nowLocal } from "@/lib/dates";
import type { AdminClient } from "@/lib/supabase/admin";
import type { PushSub, Sender } from "@/lib/notifications/push";
import { FOUNDER } from "@/lib/billing/plans";
import { launchPushDue, launchPushKey, WAITLIST_FOUNDER_SEATS } from "./phase";
import { getLaunch } from "./server";

export type LaunchPushSummary = { sent: number; skipped: number };

/**
 * Aviso push del lanzamiento a quien está en la lista Y tiene cuenta (correo no hay). Va en el cron de cada minuto
 * (/api/cron/reminders): solo ya lanzado y en las 72 primeras horas. Idempotente: cada persona se reclama en `notification_log`
 * (`launch:<fecha>`) antes de enviar y se marca `waitlist.notified_at`; respeta las horas de silencio (se reintenta después).
 */
export async function runLaunchPush(admin: AdminClient, send: Sender | null, now = new Date()): Promise<LaunchPushSummary> {
  const out: LaunchPushSummary = { sent: 0, skipped: 0 };
  const launch = await getLaunch();
  if (launch.phase !== "live" || !launch.launchAt || !launchPushDue(launch.launchAt, now) || !send) return out;
  const { data: rows, error } = await admin.from("waitlist").select("id, user_id").not("user_id", "is", null).is("notified_at", null).limit(200);
  if (error) throw new Error(`waitlist: ${error.message}`);
  if (!rows?.length) return out;
  const users = rows.map((r) => r.user_id!) as string[];
  const [{ data: subs }, { data: profiles }, { data: ranks }] = await Promise.all([
    admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", users),
    admin.from("profiles").select("user_id, timezone, quiet_hours_start, quiet_hours_end").in("user_id", users),
    admin.rpc("waitlist_ranking").in("user_id", users),
  ]);
  const key = launchPushKey(launch.launchAt);
  for (const r of rows) {
    const uid = r.user_id!;
    const mine = (subs ?? []).filter((s) => s.user_id === uid) as (PushSub & { user_id: string })[];
    const p = (profiles ?? []).find((x) => x.user_id === uid);
    if (p && inQuietHours(nowLocal(now, p.timezone).time, p.quiet_hours_start.slice(0, 5), p.quiet_hours_end.slice(0, 5))) { out.skipped++; continue; }
    if (mine.length) {
      const { data: claimed } = await admin.from("notification_log")
        .upsert({ user_id: uid, dedupe_key: key, kind: "launch" }, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true }).select("id");
      if (claimed?.length) {
        const rank = (ranks ?? []).find((x) => x.user_id === uid)?.rank ?? Infinity;
        const founder = rank <= WAITLIST_FOUNDER_SEATS;
        const body = founder
          ? `Ya puedes elegir plan. Estás entre los ${FOUNDER.seats} primeros: tienes 72 h de prioridad para el precio fundador (−${FOUNDER.percentOff} %).`
          : "Ya puedes elegir plan. Mira los precios y, si quedan plazas, el precio fundador.";
        const results = await Promise.all(mine.map((s) => send(s, { title: "¡biburu ya está aquí!", body, url: "/planes", kind: "launch", tag: key })));
        const gone = mine.filter((_, i) => !results[i].ok && (results[i] as { gone?: boolean }).gone).map((s) => s.id);
        if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
        const ok = results.some((x) => x.ok);
        const transient = results.some((x) => !x.ok && !(x as { gone?: boolean }).gone);
        if (!ok && transient) { await admin.from("notification_log").delete().eq("id", claimed[0].id); out.skipped++; continue; }
        if (ok) out.sent++;
      }
    }
    await admin.from("waitlist").update({ notified_at: now.toISOString() }).eq("id", r.id).is("notified_at", null);
  }
  return out;
}
