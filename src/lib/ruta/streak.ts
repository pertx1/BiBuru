/**
 * Racha real (pura, sin Zod: la usan cliente y servidor). Días «de pared» (AAAA-MM-DD) en la zona del perfil:
 * cada día se cuenta por su fecha local, nunca por horas, así el cambio de hora no rompe ni duplica nada.
 *
 * Reglas:
 * - Un día cuenta si la persona apuntó algo (pedido, gasto, tarea completada, nota, captura, publicación) o hizo una misión.
 * - Congelador: 1 por semana (de lunes a domingo). El primer día perdido de una semana se «congela» y la racha sigue;
 *   el segundo día perdido de la misma semana la rompe. Los días congelados no suman, solo no rompen.
 * - Hoy aún no perdido: si hoy no hay nada, la racha sigue viva (en peligro) hasta que acabe el día.
 * - Se recorre en orden cronológico (el congelador se gasta en el primer hueco de cada semana).
 */
import { addDays, diffDays, startOfWeek, todayISO } from "@/lib/dates";

export type DayMark = "active" | "frozen" | "missed" | "today" | "future";

export type Streak = {
  /** Días con actividad de la racha viva (los congelados no suman). */
  current: number;
  /** Mejor racha calculada con estos días (la guardada en BD puede ser mayor si el histórico es más antiguo). */
  best: number;
  activeToday: boolean;
  /** Racha viva y hoy aún sin nada: si acaba el día así, se gasta el congelador o se rompe. */
  atRisk: boolean;
  /** ¿Queda congelador esta semana? */
  freezeLeft: boolean;
  /** Días congelados de la racha viva. */
  frozen: string[];
  /** Lunes a domingo de esta semana con su estado (para pintar los puntos). */
  week: { day: string; mark: DayMark }[];
};

const MAX_SCAN = 800;

/** Recorre del primer día activo a hoy. `days` puede venir desordenado y con repetidos. */
export function computeStreak(days: Iterable<string>, today: string): Streak {
  const active = new Set<string>();
  for (const d of days) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today) active.add(d);
  const sorted = [...active].sort();
  const activeToday = active.has(today);
  const thisWeek = startOfWeek(today);
  const week = Array.from({ length: 7 }, (_, i) => addDays(thisWeek, i));

  let run = 0, best = 0;
  let runFrozen: string[] = [];
  const usedWeeks = new Set<string>(); // semanas (lunes) con el congelador gastado en la racha viva
  const marks = new Map<string, DayMark>();

  let start = sorted[0];
  if (start && diffDays(start, today) > MAX_SCAN) start = addDays(today, -MAX_SCAN);
  if (start) {
    for (let d = start; d <= today; d = addDays(d, 1)) {
      if (active.has(d)) { run++; marks.set(d, "active"); best = Math.max(best, run); continue; }
      if (d === today) { marks.set(d, "today"); break; }
      const wk = startOfWeek(d);
      if (run > 0 && !usedWeeks.has(wk)) { usedWeeks.add(wk); runFrozen.push(d); marks.set(d, "frozen"); continue; }
      // Se rompe: el congelador de antes ya no cuenta para la siguiente racha.
      marks.set(d, "missed");
      run = 0; runFrozen = []; usedWeeks.clear();
    }
  }
  // Un congelado justo antes de hoy sin actividad después sigue valiendo (la racha está viva).
  const freezeLeft = !usedWeeks.has(thisWeek);
  return {
    current: run,
    best,
    activeToday,
    atRisk: run > 0 && !activeToday,
    freezeLeft,
    frozen: run > 0 ? runFrozen : [],
    week: week.map((day) => ({ day, mark: day > today ? "future" : marks.get(day) ?? (day === today ? "today" : "missed") })),
  };
}

/** «1 día», «12 días». */
export const daysLabel = (n: number) => `${n.toLocaleString("es-ES")} ${n === 1 ? "día" : "días"}`;

/** Próximo hito de racha (7, 30, 100, 365…). */
export function nextMilestone(n: number): number {
  for (const m of [3, 7, 14, 30, 60, 100, 200, 365]) if (n < m) return m;
  return Math.ceil((n + 1) / 100) * 100;
}

/** Hora UTC → día «de pared» en `timeZone` (para tests y para quien no tenga la fecha local ya calculada). */
export function localDay(isoTimestamp: string, timeZone: string): string {
  return todayISO(new Date(isoTimestamp), timeZone);
}
