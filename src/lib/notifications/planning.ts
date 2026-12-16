/**
 * Qué avisos toca enviar ahora. Lógica pura sobre "hora de pared" local (fecha + HH:MM en la zona del
 * usuario), sin red ni base de datos. El cron la ejecuta cada minuto; cada aviso lleva una clave de
 * deduplicación (`key`) para que reintentos y minutos sucesivos no lo envíen dos veces.
 */
import { addDays, diffDays, todayISO } from "@/lib/dates";
import { whenLabel } from "@/lib/tasks/format";
import { occurrencesBetween, parseRecurrence } from "@/lib/tasks/recurrence";
import { firstChargeLine, trialEndingSoon } from "@/lib/billing/trial";

export type Local = { date: string; time: string }; // time "HH:MM"

export type Prefs = {
  task_reminders_enabled?: boolean;
  event_lead_minutes: number;
  quiet_hours_start: string; // "HH:MM[:SS]"
  quiet_hours_end: string;
  daily_digest_enabled: boolean;
  daily_digest_time: string;
  overdue_alert_enabled: boolean;
  overdue_alert_time: string;
  weekly_review_enabled: boolean;
  weekly_review_dow: number; // 0 = lunes
  weekly_review_time: string;
  news_enabled?: boolean;
  news_time?: string;
  news_weekends?: boolean;
  /** Días sin avisos no urgentes (0 = domingo … 6 = sábado). null/vacío = todos los días. */
  quiet_days?: number[] | null;
};

export type Push = {
  key: string;
  tag?: string; // etiqueta de la notificación si no es la clave (una tarea reemplaza su aviso anterior)
  kind: "task" | "event" | "digest" | "overdue" | "weekly" | "news" | "savings" | "streak" | "trial";
  refId?: string;
  title: string;
  body: string;
  url: string;
  image?: string | null;
};

const hm = (t: string) => t.slice(0, 5);
const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const stamp = (d: string, t: string) => `${d}T${hm(t)}`;

/** Suma minutos a una fecha/hora local (puede cruzar la medianoche). */
export function addMinutes(l: Local, delta: number): Local {
  const total = minutesOf(l.time) + delta;
  const days = Math.floor(total / 1440);
  const rem = ((total % 1440) + 1440) % 1440;
  return { date: addDays(l.date, days), time: `${String(Math.floor(rem / 60)).padStart(2, "0")}:${String(rem % 60).padStart(2, "0")}` };
}

/** ¿Estamos en horas de silencio? Admite tramos que cruzan la medianoche (22:00–08:00). Inicio = fin: sin silencio. */
export function inQuietHours(time: string, start: string, end: string): boolean {
  const t = minutesOf(time), s = minutesOf(start), e = minutesOf(end);
  if (s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}

/**
 * ¿Es hoy un «día sin avisos»? (`profiles.quiet_days`, 0 = domingo). Ese día no salen los avisos no urgentes
 * (resumen diario, atrasadas y redes); los recordatorios de tareas y eventos con hora sí suenan. null = nunca.
 */
export function isQuietDay(date: string, quietDays: readonly number[] | null | undefined): boolean {
  if (!quietDays?.length) return false;
  return quietDays.includes(new Date(`${date}T12:00:00Z`).getUTCDay());
}

/** now es igual o posterior a `at`, y como máximo `windowMin` minutos después. */
function withinWindow(now: Local, at: Local, windowMin: number): boolean {
  const diff = diffDays(at.date, now.date) * 1440 + (minutesOf(now.time) - minutesOf(at.time));
  return diff >= 0 && diff <= windowMin;
}

const dayLabel = (d: string) => {
  const names = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
  const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const dow = (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
  return `${names[dow]} ${+d.slice(8, 10)} de ${months[+d.slice(5, 7) - 1]}`;
};

/** Avisos de tarea con más de 2 h de retraso (horas de silencio, cron caído) ya no se envían. */
export const TASK_MAX_DELAY_MS = 2 * 3600_000;

type DueTask = { id: string; title: string; due_date: string | null; due_time: string | null; remind_at: string | null };

/**
 * Avisos de tareas como Antola: título = la tarea; debajo, cuándo («Hoy a las 10:00», «Mañana»). Clave idempotente
 * `task:<id>:<remind_at ISO>`, etiqueta `task:<id>` (un aviso nuevo de la misma tarea reemplaza al anterior) y abre `/tareas/<id>`.
 */
export function planTaskPushes(tasks: DueTask[], timeZone: string, now: Date): { pushes: (Push & { remindAt?: string })[]; stale: { id: string; remind_at: string }[] } {
  const today = todayISO(now, timeZone);
  const pushes: (Push & { remindAt?: string })[] = [];
  const stale: { id: string; remind_at: string }[] = [];
  for (const t of tasks) {
    if (!t.remind_at) continue;
    const at = new Date(t.remind_at);
    if (at.getTime() > now.getTime()) continue;
    if (now.getTime() - at.getTime() > TASK_MAX_DELAY_MS) { stale.push({ id: t.id, remind_at: t.remind_at }); continue; }
    pushes.push({
      key: `task:${t.id}:${at.toISOString()}`, tag: `task:${t.id}`, kind: "task", refId: t.id, remindAt: t.remind_at,
      title: t.title, body: whenLabel(t.due_date, t.due_time, today) ?? "Tarea pendiente", url: `/tareas/${t.id}`,
    });
  }
  return { pushes, stale };
}

export type EventOcc = { id: string; title: string; date: string; startTime: string | null; location: string | null };

/** Recordatorio de eventos con hora, `event_lead_minutes` antes del inicio y hasta que empiezan. */
export function planEventReminders(events: EventOcc[], prefs: Prefs, now: Local): Push[] {
  const out: Push[] = [];
  for (const e of events) {
    if (!e.startTime) continue;
    const start: Local = { date: e.date, time: hm(e.startTime) };
    const remind = addMinutes(start, -prefs.event_lead_minutes);
    const nowS = stamp(now.date, now.time);
    if (stamp(remind.date, remind.time) > nowS || stamp(start.date, start.time) < nowS) continue;
    const mins = diffDays(now.date, start.date) * 1440 + minutesOf(start.time) - minutesOf(now.time);
    const when = mins <= 0 ? "ahora" : mins >= 60 ? `en ${Math.round(mins / 60)} h` : `en ${mins} min`;
    out.push({
      key: `event:${e.id}:${stamp(start.date, start.time)}`, kind: "event", refId: e.id,
      title: `${e.title} · ${when}`, body: `${start.time}${e.location ? ` · ${e.location}` : ""}`, url: `/aviso/event/${e.id}?d=${e.date}`,
    });
  }
  return out;
}

export type DigestData = {
  todayTasks: { title: string; due_time: string | null }[];
  overdueCount: number;
  todayEvents: { title: string; startTime: string | null }[];
  /** Tareas sin fecha pendientes (no son atrasadas, pero se recuerdan cada mañana). */
  noDateCount?: number;
};

/** Resumen de la mañana: tareas de hoy, eventos y atrasadas. Se envía a su hora (hasta 3 h de margen). */
export function planDailyDigest(prefs: Prefs, now: Local, data: DigestData): Push | null {
  if (!prefs.daily_digest_enabled || isQuietDay(now.date, prefs.quiet_days)) return null;
  if (!withinWindow(now, { date: now.date, time: hm(prefs.daily_digest_time) }, 180)) return null;
  const { todayTasks, overdueCount, todayEvents } = data;
  const noDate = data.noDateCount ?? 0;
  if (todayTasks.length + overdueCount + todayEvents.length + noDate === 0) return null;
  const lines: string[] = [];
  const parts = [
    todayTasks.length ? `${todayTasks.length} ${todayTasks.length === 1 ? "tarea" : "tareas"}` : "",
    todayEvents.length ? `${todayEvents.length} ${todayEvents.length === 1 ? "evento" : "eventos"}` : "",
  ].filter(Boolean);
  lines.push(parts.length ? `Hoy: ${parts.join(" y ")}.` : "Hoy no tienes nada con fecha.");
  const first = [...todayEvents.filter((e) => e.startTime).map((e) => ({ at: hm(e.startTime!), t: e.title })), ...todayTasks.filter((t) => t.due_time).map((t) => ({ at: hm(t.due_time!), t: t.title }))].sort((a, b) => a.at.localeCompare(b.at))[0];
  if (first) lines.push(`Primero: ${first.at} ${first.t}`);
  if (overdueCount > 0) lines.push(`${overdueCount} ${overdueCount === 1 ? "atrasada" : "atrasadas"}.`);
  if (noDate > 0) lines.push(`${noDate} sin fecha esperando.`);
  return { key: `digest:${now.date}`, kind: "digest", title: `Buenos días · ${dayLabel(now.date)}`, body: lines.join("\n"), url: "/tareas?v=hoy" };
}

/** Aviso de la tarde: tareas que siguen atrasadas. */
export function planOverdueAlert(prefs: Prefs, now: Local, overdueCount: number): Push | null {
  if (!prefs.overdue_alert_enabled || overdueCount <= 0 || isQuietDay(now.date, prefs.quiet_days)) return null;
  if (!withinWindow(now, { date: now.date, time: hm(prefs.overdue_alert_time) }, 180)) return null;
  return {
    key: `overdue:${now.date}`, kind: "overdue",
    title: overdueCount === 1 ? "Tienes 1 tarea atrasada" : `Tienes ${overdueCount} tareas atrasadas`,
    body: "Ábrelas y pospón o marca como hechas las que toque.", url: "/tareas?v=hoy",
  };
}

/** Revisión semanal de objetivos, el día y la hora elegidos. */
export function planWeeklyReview(prefs: Prefs, now: Local, activeGoals: number): Push | null {
  if (!prefs.weekly_review_enabled || activeGoals <= 0) return null;
  const dow = (new Date(`${now.date}T00:00:00Z`).getUTCDay() + 6) % 7;
  if (dow !== prefs.weekly_review_dow) return null;
  if (!withinWindow(now, { date: now.date, time: hm(prefs.weekly_review_time) }, 360)) return null;
  return {
    key: `weekly:${now.date}`, kind: "weekly", title: "Revisión semanal de objetivos",
    body: `Tienes ${activeGoals} ${activeGoals === 1 ? "objetivo activo" : "objetivos activos"}. ¿Cómo van? Actualiza el avance.`, url: "/objetivos",
  };
}

/** Eventos (incluidos los recurrentes) que empiezan en [from, to], con su fecha de aparición. */
export function eventOccurrences(
  events: { id: string; title: string; location: string | null; all_day: boolean; start_date: string; start_time: string | null; end_date: string; recurrence: unknown }[],
  from: string, to: string,
): EventOcc[] {
  const out: EventOcc[] = [];
  for (const e of events) {
    const rec = parseRecurrence(e.recurrence);
    const dates = rec ? occurrencesBetween(rec, e.start_date, from, to) : e.start_date >= from && e.start_date <= to ? [e.start_date] : [];
    for (const d of dates) out.push({ id: e.id, title: e.title, date: d, startTime: e.all_day ? null : e.start_time ? hm(e.start_time) : null, location: e.location });
  }
  return out;
}

/**
 * Aviso de noticias: a su hora (o en cuanto acaben las horas de silencio), una vez al día, solo si el resumen de hoy
 * ya está generado. Fines de semana solo si se quiere. Clave única `news:<día>` (no se envía dos veces).
 */
export function planNewsPush(prefs: Prefs, now: Local, digest: { day: string; ready: boolean; notified: boolean; title: string; body: string; image: string | null } | null): Push | null {
  if (!prefs.news_enabled || !digest || !digest.ready || digest.notified || digest.day !== now.date) return null;
  const dow = (new Date(`${now.date}T12:00:00Z`).getUTCDay() + 6) % 7;
  if (prefs.news_weekends === false && dow >= 5) return null;
  if (minutesOf(now.time) < minutesOf(hm(prefs.news_time ?? "08:00"))) return null;
  return { key: `news:${now.date}`, kind: "news", title: digest.title, body: digest.body, url: `/noticias?dia=${now.date}`, image: digest.image };
}


/**
 * Ahorro: el último día del mes, desde las 19:30 (y hasta las 22:00, por si el cron se salta alguna pasada),
 * «Aparta la mitad del beneficio del mes a tus huchas». `suggested` = 50 % del beneficio del mes (céntimos; ≤ 0 = sin cifra).
 */
export function planSavingsPush(now: Local, s: { enabled: boolean; hasJars: boolean; suggested: number; text: string }): Push | null {
  if (!s.enabled || !s.hasJars) return null;
  if (addDays(now.date, 1).slice(0, 7) === now.date.slice(0, 7)) return null; // no es el último día
  const m = minutesOf(now.time);
  if (m < 19 * 60 + 30 || m >= 22 * 60) return null;
  return {
    key: `savings:${now.date.slice(0, 7)}`, kind: "savings",
    title: "Aparta la mitad del beneficio del mes a tus huchas",
    body: s.suggested > 0 ? `Te sugiero apartar ${s.text}. Toca para apartarlo.` : "Este mes no hay beneficio que repartir, pero puedes apartar lo que quieras.",
    url: s.suggested > 0 ? `/ahorro?apartar=${s.suggested}` : "/ahorro",
  };
}

/**
 * Racha en peligro: a la hora elegida por la tarde (y hasta 2 h 30 después, sin pasar de medianoche), una vez al día, solo si hay
 * racha viva y hoy aún no se ha apuntado nada. Clave `streak:<día>`. Las horas de silencio las aplica el cron antes;
 * los «días sin avisos» (`quiet_days`) también lo callan: no es urgente.
 */
export function planStreakPush(now: Local, s: { enabled: boolean; time: string; current: number; activeToday: boolean; freezeLeft: boolean; quietDays?: readonly number[] | null }): Push | null {
  if (!s.enabled || s.current <= 0 || s.activeToday || isQuietDay(now.date, s.quietDays)) return null;
  if (!withinWindow(now, { date: now.date, time: hm(s.time) }, 150)) return null;
  const days = s.current === 1 ? "1 día" : `${s.current} días`;
  return {
    key: `streak:${now.date}`, kind: "streak",
    title: `Tu racha de ${days} está en peligro`,
    body: s.freezeLeft
      ? "Apunta algo hoy: un gasto, una nota o una tarea hecha. Si no, gastas el congelador de la semana."
      : "Ya gastaste el congelador de esta semana. Apunta algo antes de medianoche, aunque sea una línea.",
    url: "/ruta",
  };
}

/**
 * Fin de la prueba con tarjeta: un aviso en los 2 últimos días antes del primer cobro, de día (10:00–21:00 locales; las horas
 * de silencio las aplica el cron antes). No respeta «días sin avisos»: es dinero. Nada si ya la canceló.
 * Clave `trial-end:<suscripción>:<fin>` (una vez por prueba).
 */
export function planTrialEndPush(nowUtc: Date, local: Local, t: { id: string; trialEnd: string; planName: string; amountCents: number; tz: string; canceled: boolean }): Push | null {
  if (t.canceled || !trialEndingSoon(t.trialEnd, nowUtc)) return null;
  const m = minutesOf(local.time);
  if (m < 10 * 60 || m >= 21 * 60) return null;
  return {
    key: `trial-end:${t.id}:${t.trialEnd.slice(0, 10)}`, kind: "trial",
    title: `Tu prueba de ${t.planName} acaba pronto`,
    body: `${firstChargeLine(t.trialEnd, t.amountCents, t.tz)}. Si no quieres seguir, cancela antes en Ajustes › Tu plan y no se te cobra nada.`,
    url: "/ajustes#plan",
  };
}
