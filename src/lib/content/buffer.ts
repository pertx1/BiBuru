/**
 * Colchón de contenido y modo descanso: lógica pura (probada en tests), válida en cliente y servidor.
 * Todo en días y horas «de pared» de la zona del perfil (Europe/Madrid por defecto), sin convertir a UTC.
 *
 * - Colchón: de hoy en adelante, cuántos de los próximos N días (objetivo, 7 por defecto) tienen algo listo
 *   (publicación programada, publicándose, ya publicada hoy o borrador con fecha). Los días de descanso no cuentan:
 *   ni como hueco ni como día que hay que cubrir.
 * - Descanso: rango de fechas con horas opcionales. Un día es «de descanso» si el descanso lo cubre entero;
 *   unas horas sueltas solo callan los avisos de redes en esas horas.
 */
import { addDays, todayISO } from "@/lib/dates";

export const DEFAULT_BUFFER_DAYS = 7;
export const BUFFER_DAY_OPTIONS = [3, 5, 7, 10, 14, 21, 30] as const;
export const MAX_BUFFER_DAYS = 60;

/** Estados de `social_posts` que cuentan como contenido listo (con fecha). «error» no: hay que arreglarlo. */
export const READY_STATUSES = ["programada", "publicando", "publicada"] as const;
export const COUNTED_STATUSES = [...READY_STATUSES, "borrador"] as const;

export type RestPeriod = { id?: string; starts_on: string; ends_on: string; start_time: string | null; end_time: string | null; note?: string | null };
export type Local = { date: string; time: string }; // time "HH:MM"
export type ContentItem = { day: string; draft: boolean; businessId: string | null };

export type DayStatus = "covered" | "draft" | "gap" | "rest";
export type BufferDay = { day: string; status: DayStatus; count: number };
export type Buffer = {
  target: number;
  days: BufferDay[];
  needed: number;     // días a cubrir (sin los de descanso)
  covered: number;    // de esos, los que tienen algo (incluidos los que solo tienen borrador)
  drafts: number;     // de los cubiertos, los que solo tienen borrador
  rest: number;
  gaps: string[];
  firstGap: string | null;
  runway: number;     // días seguidos desde hoy cubiertos o de descanso
};

/** Objetivo guardado (o por defecto) dentro de 1–60. */
export function clampTarget(v: unknown): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 1 ? Math.min(MAX_BUFFER_DAYS, n) : DEFAULT_BUFFER_DAYS;
}

const hm = (t: string | null | undefined, fallback: string) => (t ? t.slice(0, 5) : fallback);
const stamp = (d: string, t: string) => `${d}T${t}`;

/** Inicio y fin (exclusivo) del descanso como marcas «AAAA-MM-DDTHH:MM» comparables. Sin hora de fin = hasta las 24:00. */
function bounds(r: RestPeriod): { from: string; to: string } {
  const from = stamp(r.starts_on, hm(r.start_time, "00:00"));
  const end = r.end_time && !r.end_time.startsWith("24") ? r.end_time : null; // 24:00 = fin del día
  const to = end ? stamp(r.ends_on, hm(end, "00:00")) : stamp(addDays(r.ends_on, 1), "00:00");
  return { from, to };
}

/** ¿El descanso cubre el día entero? */
export function isRestDay(day: string, rests: RestPeriod[]): boolean {
  const from = stamp(day, "00:00"), to = stamp(addDays(day, 1), "00:00");
  return rests.some((r) => { const b = bounds(r); return b.from <= from && b.to >= to; });
}

/** ¿Este momento (hora de pared) cae en un descanso? Sirve para callar los avisos de redes. */
export function inRest(now: Local, rests: RestPeriod[]): boolean {
  const t = stamp(now.date, now.time.slice(0, 5));
  return rests.some((r) => { const b = bounds(r); return b.from <= t && t < b.to; });
}

/** Cuándo termina el descanso en curso (hora de pared; une descansos que se tocan). null = no hay descanso ahora. */
export function restEnd(now: Local, rests: RestPeriod[]): Local | null {
  let t = stamp(now.date, now.time.slice(0, 5));
  let end: string | null = null;
  for (let guard = 0; guard < 50; guard++) {
    const hit = rests.map(bounds).filter((b) => b.from <= t && t < b.to).sort((a, b) => b.to.localeCompare(a.to))[0];
    if (!hit) break;
    end = hit.to; t = hit.to;
  }
  return end ? { date: end.slice(0, 10), time: end.slice(11, 16) } : null;
}

/** Día de pared de una publicación (scheduled_at en UTC) en la zona del perfil. */
export const postDay = (scheduledAt: string, timeZone: string) => todayISO(new Date(scheduledAt), timeZone);

/** Publicaciones (con fecha) → elementos del colchón. Filtra por negocio si se pide (null = todos). */
export function toItems(posts: { scheduled_at: string | null; status: string; business_id: string | null }[], timeZone: string, businessId: string | null = null): ContentItem[] {
  return posts
    .filter((p) => p.scheduled_at && (COUNTED_STATUSES as readonly string[]).includes(p.status) && (!businessId || p.business_id === businessId))
    .map((p) => ({ day: postDay(p.scheduled_at!, timeZone), draft: p.status === "borrador", businessId: p.business_id }));
}

/** El colchón de hoy: `target` días desde hoy (incluido). */
export function contentBuffer(o: { today: string; target: number; items: ContentItem[]; rests: RestPeriod[] }): Buffer {
  const target = clampTarget(o.target);
  const byDay = new Map<string, { ready: number; drafts: number }>();
  for (const i of o.items) {
    const x = byDay.get(i.day) ?? { ready: 0, drafts: 0 };
    if (i.draft) x.drafts++; else x.ready++;
    byDay.set(i.day, x);
  }
  const days: BufferDay[] = [];
  for (let k = 0; k < target; k++) {
    const day = addDays(o.today, k);
    const x = byDay.get(day);
    const count = (x?.ready ?? 0) + (x?.drafts ?? 0);
    const status: DayStatus = x?.ready ? "covered" : x?.drafts ? "draft" : isRestDay(day, o.rests) ? "rest" : "gap";
    days.push({ day, status, count });
  }
  const gaps = days.filter((d) => d.status === "gap").map((d) => d.day);
  const rest = days.filter((d) => d.status === "rest").length;
  let runway = 0;
  for (const d of days) { if (d.status === "gap") break; runway++; }
  return {
    target, days, needed: target - rest, covered: days.filter((d) => d.status === "covered" || d.status === "draft").length,
    drafts: days.filter((d) => d.status === "draft").length, rest, gaps, firstGap: gaps[0] ?? null, runway,
  };
}

/** «Tienes 4 de 7 días cubiertos» (+ borradores y descanso si los hay). */
export function bufferText(b: Buffer): string {
  if (b.needed === 0) return `Descansas los próximos ${b.target} días: no hace falta publicar.`;
  const main = b.covered >= b.needed ? `Tienes los ${b.needed} días cubiertos` : `Tienes ${b.covered} de ${b.needed} días cubiertos`;
  const extra = [b.drafts ? `${b.drafts} solo en borrador` : "", b.rest ? `${b.rest} de descanso` : ""].filter(Boolean).join(" · ");
  return extra ? `${main} (${extra})` : main;
}

/**
 * Para la Revisión: en [from, to], cuántos días hubo publicación, cuántos quedaron sin nada (huecos) y cuántos eran de
 * descanso. Los días de descanso nunca son huecos (no son un fallo).
 */
export function contentPeriod(o: { from: string; to: string; items: ContentItem[]; rests: RestPeriod[] }): { published: number; gaps: number; rest: number; days: number } {
  const withContent = new Set(o.items.filter((i) => !i.draft).map((i) => i.day));
  let published = 0, gaps = 0, rest = 0, days = 0;
  for (let d = o.from; d <= o.to; d = addDays(d, 1)) {
    days++;
    if (withContent.has(d)) published++;
    else if (isRestDay(d, o.rests)) rest++;
    else gaps++;
  }
  return { published, gaps, rest, days };
}

/** «24/12» o «24–26/12» o «30/12 – 2/1», con horas si las hay. */
export function restLabel(r: RestPeriod): string {
  const dm = (d: string) => `${+d.slice(8, 10)}/${+d.slice(5, 7)}`;
  const time = (t: string | null) => (t ? ` ${t.slice(0, 5)}` : "");
  if (r.starts_on === r.ends_on) {
    const hours = r.start_time || r.end_time ? ` de ${hm(r.start_time, "00:00")} a ${hm(r.end_time, "24:00")}` : "";
    return `${dm(r.starts_on)}${hours}`;
  }
  if (!r.start_time && !r.end_time && r.starts_on.slice(0, 7) === r.ends_on.slice(0, 7)) return `del ${+r.starts_on.slice(8, 10)} al ${dm(r.ends_on)}`;
  return `del ${dm(r.starts_on)}${time(r.start_time)} al ${dm(r.ends_on)}${time(r.end_time)}`;
}
