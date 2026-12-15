/**
 * Lecturas visuales de Redes (diseño 16/12): mapa de horas, reloj, resumen de la semana y seguidores día a día.
 * Lógica pura (probada en tests), sin cifras inventadas: todo sale de `social_media` (publicaciones reales) y `social_daily`.
 */
import { addDays } from "@/lib/dates";
import type { DailyRow, MediaRow } from "./stats";

const score = (m: Pick<MediaRow, "interactions" | "likes" | "comments">) => m.interactions ?? (m.likes ?? 0) + (m.comments ?? 0);

/** Día de la semana (0 = lunes), hora y fecha de pared en la zona dada. */
export function wallParts(iso: string, tz = "Europe/Madrid") {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", hour: "2-digit", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const get = (t: string) => p.find((x) => x.type === t)!.value;
  const wd = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday"));
  return { wd, hour: Number(get("hour")), day: `${get("year")}-${get("month")}-${get("day")}` };
}

export const HOUR_BINS = 12; // franjas de 2 h: 0, 2, …, 22
export type HeatCell = { wd: number; bin: number; posts: number; avg: number };
export type Slot = HeatCell & { lift: number | null };

/**
 * Mapa día × franja de 2 h: media de interacciones por publicación en cada casilla. `best` = las 3 casillas con más media
 * entre las que tienen al menos `minPosts` publicaciones, con su diferencia (%) frente a la media de todas.
 */
export function heatmap(media: MediaRow[], tz = "Europe/Madrid", minPosts = 2) {
  const cells: HeatCell[] = Array.from({ length: 7 * HOUR_BINS }, (_, i) => ({ wd: Math.floor(i / HOUR_BINS), bin: i % HOUR_BINS, posts: 0, avg: 0 }));
  const totals = new Array<number>(cells.length).fill(0);
  let all = 0;
  for (const m of media) {
    const { wd, hour } = wallParts(m.posted_at, tz);
    const i = wd * HOUR_BINS + Math.floor(hour / 2);
    cells[i].posts++; totals[i] += score(m); all += score(m);
  }
  cells.forEach((c, i) => { c.avg = c.posts ? Math.round(totals[i] / c.posts) : 0; });
  const overall = media.length ? all / media.length : 0;
  const max = Math.max(0, ...cells.map((c) => c.avg));
  const best: Slot[] = cells.filter((c) => c.posts >= minPosts && c.avg > 0).sort((a, b) => b.avg - a.avg || b.posts - a.posts).slice(0, 3)
    .map((c) => ({ ...c, lift: overall > 0 ? Math.round(((c.avg - overall) / overall) * 100) : null }));
  return { cells, max, best, posts: media.length };
}

/**
 * Reloj de 24 h: media de interacciones por publicación en cada hora. `best` = la hora con más media entre las que
 * tienen al menos `minPosts`; `ratio` = cuántas veces la media de esa hora frente a la del resto.
 */
export function hourClock(media: MediaRow[], tz = "Europe/Madrid", minPosts = 2) {
  const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, posts: 0, total: 0, avg: 0 }));
  for (const m of media) { const h = hours[wallParts(m.posted_at, tz).hour]; h.posts++; h.total += score(m); }
  for (const h of hours) h.avg = h.posts ? Math.round(h.total / h.posts) : 0;
  const best = [...hours].filter((h) => h.posts >= minPosts && h.avg > 0).sort((a, b) => b.avg - a.avg || b.posts - a.posts)[0] ?? null;
  let ratio: number | null = null;
  if (best) {
    const rest = hours.filter((h) => h.hour !== best.hour);
    const posts = rest.reduce((s, h) => s + h.posts, 0), total = rest.reduce((s, h) => s + h.total, 0);
    ratio = posts && total > 0 ? Math.round((best.avg / (total / posts)) * 10) / 10 : null;
  }
  return { hours: hours.map(({ hour, posts, avg }) => ({ hour, posts, avg })), max: Math.max(0, ...hours.map((h) => h.avg)), best: best && { hour: best.hour, posts: best.posts, avg: best.avg }, ratio };
}

/** Publicaciones reales (de las cuentas) por día en los 7 días que acaban en `to`, y la mejor de esos días. */
export function weekPublishing(media: MediaRow[], to: string, tz = "Europe/Madrid") {
  const from = addDays(to, -6);
  const days = Array.from({ length: 7 }, (_, i) => ({ day: addDays(from, i), count: 0 }));
  const inWeek = media.filter((m) => { const d = wallParts(m.posted_at, tz).day; return d >= from && d <= to; });
  for (const m of inWeek) { const d = days.find((x) => x.day === wallParts(m.posted_at, tz).day); if (d) d.count++; }
  const best = [...inWeek].sort((a, b) => score(b) - score(a) || b.posted_at.localeCompare(a.posted_at))[0] ?? null;
  return { from, to, days, total: inWeek.length, best, empty: days.filter((d) => d.count === 0).map((d) => d.day) };
}

/** Variación diaria de seguidores (día − día anterior con dato). null si falta alguno de los dos. */
export function followerDeltas(series: Pick<DailyRow, "day" | "followers">[]): { day: string; delta: number | null }[] {
  const by = new Map(series.map((r) => [r.day, r.followers]));
  return series.map((r) => {
    const prev = by.get(addDays(r.day, -1));
    return { day: r.day, delta: r.followers != null && prev != null ? r.followers - prev : null };
  });
}

/** Seguidores ganados en 7 días como texto corto con signo («+312», «−4»). */
export const signed = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toLocaleString("es-ES")}`;

/** «18,4 mil», «9.870», «1,2 M» (como en las maquetas: compacto a partir de 10.000). */
export function compact(n: number | null | undefined): string {
  if (n == null) return "—";
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} M`;
  if (Math.abs(n) >= 10_000) return `${(n / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} mil`;
  return n.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions);
}
