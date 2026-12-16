import "server-only";
import { addDays, nowLocal } from "@/lib/dates";
import { rollAllRecurring } from "@/lib/tasks/service";
import type { AdminClient } from "@/lib/supabase/admin";
import {
  eventOccurrences, inQuietHours, planDailyDigest, planNewsPush, planEventReminders, planOverdueAlert, planSavingsPush, planStreakPush, planTaskPushes, planTrialEndPush, planWeeklyReview, type Prefs, type Push,
} from "./planning";
import { PLANS, TRIAL_END_NOTICE_DAYS, type PlanId } from "@/lib/billing/plans";
import { firstChargeCents } from "@/lib/billing/trial";
import type { PushPayload, PushSub, Sender } from "./push";
import { monthSuggestion } from "@/lib/savings/service";
import { normalizeDone } from "@/lib/ruta/progress";
import { loadStreak } from "@/lib/ruta/service";
import { notificationText, type DigestContent, type DigestStatus } from "@/lib/news/digest";

export type CronSummary = { users: number; sent: number; failed: number; quiet: number; removedSubscriptions: number };

type Profile = Prefs & { user_id: string; default_workspace_id: string | null; timezone: string; streak_alert_enabled?: boolean; streak_alert_time?: string };

/**
 * Se ejecuta cada minuto (Supabase Cron → /api/cron/reminders). Idempotente: cada aviso se «reclama» en
 * notification_log antes de enviarse, así minutos repetidos o dos ejecuciones simultáneas no lo duplican.
 * Si ningún dispositivo lo recibe por un fallo temporal, se libera la reclamación para reintentarlo.
 */
export async function runReminders(admin: AdminClient, send: Sender, now: Date = new Date()): Promise<CronSummary> {
  const summary: CronSummary = { users: 0, sent: 0, failed: 0, quiet: 0, removedSubscriptions: 0 };
  // Una vez por hora: repetitivas atrasadas a su ocurrencia de hoy (con su aviso), aunque no abras la app (como Antola).
  if (now.getUTCMinutes() === 0) await rollAllRecurring(admin, now).catch((e) => console.error("[cron] roll", e instanceof Error ? e.message : e));

  const { data: subs, error } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth");
  if (error) throw new Error(`push_subscriptions: ${error.message}`);
  if (subs.length === 0) return summary;

  const byUser = new Map<string, PushSub[]>();
  for (const s of subs) (byUser.get(s.user_id) ?? byUser.set(s.user_id, []).get(s.user_id)!).push(s);

  const { data: profiles, error: perr } = await admin.from("profiles").select("*").in("user_id", [...byUser.keys()]);
  if (perr) throw new Error(`profiles: ${perr.message}`);

  // Pruebas con tarjeta que acaban en los próximos días (aviso del primer cobro). Si falla, se sigue sin ellas.
  const { data: trials } = await admin.from("subscriptions").select("user_id, stripe_subscription_id, plan, billing_interval, founder, trial_end, cancel_at_period_end")
    .eq("status", "trialing").gt("trial_end", now.toISOString()).lte("trial_end", new Date(now.getTime() + TRIAL_END_NOTICE_DAYS * 86_400_000).toISOString())
    .in("user_id", [...byUser.keys()]);

  for (const p of profiles as unknown as Profile[]) {
    if (!p.default_workspace_id) continue;
    summary.users++;
    const userSubs = byUser.get(p.user_id) ?? [];
    const ws = p.default_workspace_id;
    const local = nowLocal(now, p.timezone);
    if (inQuietHours(local.time, p.quiet_hours_start.slice(0, 5), p.quiet_hours_end.slice(0, 5))) { summary.quiet++; continue; }

    // ------- candidatos
    const pushes: (Push & { remindAt?: string })[] = [];
    const [tasks, events] = await Promise.all([
      // Tareas: cada una guarda su próximo aviso (remind_at, UTC). Como Antola: pendientes con remind_at ≤ ahora.
      p.task_reminders_enabled === false ? Promise.resolve({ data: [] }) :
        admin.from("tasks").select("id,title,due_date,due_time,remind_at").eq("workspace_id", ws).eq("status", "open").not("remind_at", "is", null)
          .lte("remind_at", now.toISOString()).order("remind_at").limit(50),
      admin.from("events").select("id,title,location,all_day,start_date,start_time,end_date,recurrence").eq("workspace_id", ws)
        .lte("start_date", addDays(local.date, 1)).or(`end_date.gte.${local.date},recurrence.not.is.null`).limit(1000),
    ]);
    const { pushes: taskPushes, stale } = planTaskPushes(tasks.data ?? [], p.timezone, now);
    pushes.push(...taskPushes);
    // Demasiado antiguos (p. ej. tras las horas de silencio): se descartan sin avisar.
    for (const t of stale) await admin.from("tasks").update({ remind_at: null }).eq("id", t.id).eq("remind_at", t.remind_at);
    pushes.push(...planEventReminders(eventOccurrences(events.data ?? [], local.date, addDays(local.date, 1)), p, local));

    // Resumen, atrasadas y revisión: solo se consultan si su ventana horaria aplica.
    const probe = { todayTasks: [{ title: "", due_time: null }], overdueCount: 1, todayEvents: [] };
    const digestDue = planDailyDigest(p, local, probe) !== null;
    const overdueDue = planOverdueAlert(p, local, 1) !== null;
    if (digestDue || overdueDue) {
      const [today, overdue, noDate] = await Promise.all([
        admin.from("tasks").select("title,due_time").eq("workspace_id", ws).eq("status", "open").eq("due_date", local.date).order("due_time", { nullsFirst: false }).limit(50),
        admin.from("tasks").select("id", { count: "exact", head: true }).eq("workspace_id", ws).eq("status", "open").lt("due_date", local.date),
        admin.from("tasks").select("id", { count: "exact", head: true }).eq("workspace_id", ws).eq("status", "open").is("due_date", null),
      ]);
      const overdueCount = overdue.count ?? 0;
      const digest = planDailyDigest(p, local, {
        todayTasks: today.data ?? [], overdueCount, noDateCount: noDate.count ?? 0,
        todayEvents: eventOccurrences(events.data ?? [], local.date, local.date).map((e) => ({ title: e.title, startTime: e.startTime })),
      });
      if (digest) pushes.push(digest);
      const od = planOverdueAlert(p, local, overdueCount);
      if (od) pushes.push(od);
    }
    // La «Revisión semanal» (si está activa) ya incluye los objetivos: no se manda también el aviso antiguo de objetivos.
    if (!(p as { review_weekly_enabled?: boolean }).review_weekly_enabled && planWeeklyReview(p, local, 1) !== null) {
      const { count } = await admin.from("goals").select("id", { count: "exact", head: true }).eq("workspace_id", ws).eq("status", "active");
      const weekly = planWeeklyReview(p, local, count ?? 0);
      if (weekly) pushes.push(weekly);
    }

    // Noticias del día: solo se consulta si ya es su hora y el resumen existe.
    const newsProbe = planNewsPush(p, local, { day: local.date, ready: true, notified: false, title: "", body: "", image: null });
    let newsDigestId: string | null = null;
    if (newsProbe) {
      const { data: d } = await admin.from("news_digests").select("id, status, content, notified_at").eq("user_id", p.user_id).eq("workspace_id", ws).eq("day", local.date).maybeSingle();
      const pending = !d || (d.content as { pending?: boolean }).pending === true;
      if (d && !pending) {
        const t = notificationText(d.status as DigestStatus, d.content as unknown as DigestContent);
        const n = planNewsPush(p, local, { day: local.date, ready: true, notified: !!d.notified_at, ...t });
        if (n) { pushes.push(n); newsDigestId = d.id; }
      }
    }

    // Ahorro: último día del mes a las 19:30 (solo se consulta en esa ventana).
    const savingsProbe = planSavingsPush(local, { enabled: true, hasJars: true, suggested: 0, text: "" });
    if (savingsProbe) {
      const [pf, jars] = await Promise.all([
        admin.from("personal_finance").select("monthly_reminder").eq("user_id", p.user_id).eq("workspace_id", ws).maybeSingle(),
        admin.from("savings_jars").select("id", { count: "exact", head: true }).eq("user_id", p.user_id).eq("workspace_id", ws).eq("status", "active"),
      ]);
      if (pf.data?.monthly_reminder !== false && (jars.count ?? 0) > 0) {
        const m = await monthSuggestion({ db: admin, workspaceId: ws, today: local.date }).catch(() => ({ suggested: 0, text: "" }));
        const n = planSavingsPush(local, { enabled: true, hasJars: true, suggested: m.suggested, text: m.text });
        if (n) pushes.push(n);
      }
    }

    // Racha en peligro: solo en su ventana de la tarde y a quien tiene una ruta empezada (las cuentas de antes lo tienen apagado).
    const streakProbe = planStreakPush(local, { enabled: p.streak_alert_enabled === true, time: p.streak_alert_time ?? "20:30", current: 1, activeToday: false, freezeLeft: true, quietDays: p.quiet_days });
    if (streakProbe) {
      const { data: rp } = await admin.from("ruta_progress").select("missions").eq("user_id", p.user_id).eq("workspace_id", ws).maybeSingle();
      if (rp) {
        const st = await loadStreak({ db: admin, workspaceId: ws, userId: p.user_id, timezone: p.timezone }, local.date, normalizeDone(rp.missions)).catch(() => null);
        const n = st && planStreakPush(local, { enabled: true, time: p.streak_alert_time ?? "20:30", current: st.current, activeToday: st.activeToday, freezeLeft: st.freezeLeft, quietDays: p.quiet_days });
        if (n) pushes.push(n);
      }
    }

    // Fin de la prueba con tarjeta: 2 días antes del primer cobro.
    for (const t of (trials ?? []).filter((x) => x.user_id === p.user_id && x.trial_end)) {
      const plan = t.plan as PlanId;
      const n = planTrialEndPush(now, local, {
        id: t.stripe_subscription_id, trialEnd: t.trial_end!, planName: PLANS[plan]?.name ?? "tu plan",
        amountCents: firstChargeCents(plan, t.billing_interval, t.founder), tz: p.timezone, canceled: t.cancel_at_period_end,
      });
      if (n) pushes.push(n);
    }

    // ------- envío (con reclamación previa)
    const deliver = async (payload: PushPayload): Promise<boolean> => {
      const results = await Promise.all(userSubs.map(async (s) => ({ s, r: await send(s, payload) })));
      const gone = results.filter((x) => !x.r.ok && x.r.gone).map((x) => x.s.id);
      if (gone.length) { await admin.from("push_subscriptions").delete().in("id", gone); summary.removedSubscriptions += gone.length; }
      const okIds = results.filter((x) => x.r.ok).map((x) => x.s.id);
      if (okIds.length) await admin.from("push_subscriptions").update({ last_success_at: now.toISOString() }).in("id", okIds);
      const transientFailure = results.some((x) => !x.r.ok && !x.r.gone);
      return okIds.length > 0 || !transientFailure; // si todo falló por algo temporal, hay que reintentar
    };

    for (const n of pushes) {
      const { data: claimed, error: cerr } = await admin.from("notification_log")
        .upsert({ user_id: p.user_id, dedupe_key: n.key, kind: n.kind }, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true }).select("id");
      if (cerr || !claimed || claimed.length === 0) {
        // Ya enviado (otra pasada): apaga el aviso de la tarea para no volver a mirarlo.
        if (!cerr && n.kind === "task" && n.remindAt) await admin.from("tasks").update({ remind_at: null }).eq("id", n.refId!).eq("remind_at", n.remindAt);
        continue; // (o error: se reintenta en el siguiente minuto)
      }
      const ok = await deliver({ title: n.title, body: n.body, url: n.url, kind: n.kind, refId: n.refId, tag: n.tag ?? n.key, image: n.image ?? undefined });
      // Aviso de tarea enviado: se apaga solo si nadie lo ha cambiado mientras (compare-and-set sobre remind_at).
      if (ok && n.kind === "task" && n.remindAt) await admin.from("tasks").update({ remind_at: null }).eq("id", n.refId!).eq("remind_at", n.remindAt);
      if (ok && n.kind === "news" && newsDigestId) await admin.from("news_digests").update({ notified_at: now.toISOString() }).eq("id", newsDigestId);
      if (ok) summary.sent++;
      else { summary.failed++; await admin.from("notification_log").delete().eq("id", claimed[0].id); }
    }

    // Recordatorios sueltos (tabla reminders): se reclaman cambiando su estado.
    const { data: due } = await admin.from("reminders").select("id,title,remind_at").eq("user_id", p.user_id).in("status", ["pending", "snoozed"])
      .lte("remind_at", now.toISOString()).gte("remind_at", new Date(now.getTime() - 24 * 3600_000).toISOString()).limit(20);
    for (const r of due ?? []) {
      const { data: claimed } = await admin.from("reminders").update({ status: "sent", sent_at: now.toISOString() }).eq("id", r.id).in("status", ["pending", "snoozed"]).select("id");
      if (!claimed?.length) continue;
      const ok = await deliver({ title: "Recordatorio", body: r.title, url: `/aviso/reminder/${r.id}`, kind: "reminder", refId: r.id, tag: `reminder:${r.id}` });
      if (ok) summary.sent++;
      else { summary.failed++; await admin.from("reminders").update({ status: "pending", sent_at: null }).eq("id", r.id); }
    }
  }

  // Limpieza ocasional del registro (una vez por hora).
  if (now.getUTCMinutes() === 0) await admin.from("notification_log").delete().lt("created_at", new Date(now.getTime() - 35 * 86_400_000).toISOString());
  return summary;
}
