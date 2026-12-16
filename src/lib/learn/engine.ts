/**
 * Aprender: lógica pura (sin Zod: la usan cliente y servidor). Días «de pared» (AAAA-MM-DD) en la zona del perfil.
 *
 * - Camino: una lección se abre al terminar la anterior del mismo curso. En el plan gratis solo la primera de cada curso;
 *   las demás salen con candado y llevan al muro de pago (`<Paywall feature="learn" />`).
 * - Vidas (a petición, como Duolingo; antes era «sin corazones»): 5; cada fallo en una lección resta una y el ejercicio vuelve
 *   al final; con 0 no se empieza ninguna lección (el repaso sí, y uno sin fallos devuelve 1). Se recarga 1 cada 5 h con la hora
 *   del SERVIDOR. Planes de pago (`unlimitedHearts`), dueño y facturación apagada = ilimitadas. Misma regla en SQL (`learn_hearts_step`).
 * - XP: 10 por lección nueva (+5 si no fallas nada); 5 por repetirla; 1 por ejercicio acertado en el repaso.
 * - Repaso espaciado (cajas de Leitner): un fallo entra en la caja 1 para mañana; cada acierto la sube y la aplaza
 *   1, 3, 7, 14 y 30 días; tras la caja 5 sale. Un fallo en el repaso la devuelve a la caja 1.
 * - Liga semanal: solo contra tu semana anterior (lunes–domingo). No hay datos de otras personas y no se inventan.
 */
import { addDays, diffDays, startOfWeek } from "@/lib/dates";
import type { CalcEx, Course, Exercise } from "./types";

export type LessonDone = { d: string; n: number; b: number };
export type ReviewItem = { b: number; d: string };
export type Progress = {
  courseId: string | null;
  /** Vidas guardadas (sin aplicar la recarga: usa `heartsNow`). */
  hearts: number;
  /** Desde cuándo cuenta la recarga (ISO; null = llenas). */
  heartsAt: string | null;
  lessons: Record<string, LessonDone>;
  xp: number;
  days: Record<string, number>;
  review: Record<string, ReviewItem>;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const int = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : null);

/** Nunca se confía en el jsonb guardado: todo pasa por aquí. */
export function normalizeProgress(row: { course_id?: string | null; lessons?: unknown; xp?: number | null; days?: unknown; review?: unknown; hearts?: number | null; hearts_at?: string | null } | null): Progress {
  const lessons: Record<string, LessonDone> = {};
  if (isObj(row?.lessons)) for (const [k, v] of Object.entries(row.lessons)) {
    if (isObj(v) && typeof v.d === "string" && DAY.test(v.d)) lessons[k] = { d: v.d, n: int(v.n, 1, 100000) ?? 1, b: int(v.b, 0, 100) ?? 0 };
  }
  const days: Record<string, number> = {};
  if (isObj(row?.days)) for (const [k, v] of Object.entries(row.days)) { const n = int(v, 0, 100000); if (DAY.test(k) && n !== null) days[k] = n; }
  const review: Record<string, ReviewItem> = {};
  if (isObj(row?.review)) for (const [k, v] of Object.entries(row.review)) {
    if (isObj(v) && typeof v.d === "string" && DAY.test(v.d)) review[k] = { b: int(v.b, 1, BOX_DAYS.length) ?? 1, d: v.d };
  }
  const heartsAt = typeof row?.hearts_at === "string" && !Number.isNaN(Date.parse(row.hearts_at)) ? row.hearts_at : null;
  return { courseId: row?.course_id ?? null, lessons, xp: Math.max(0, row?.xp ?? 0), days, review, hearts: int(row?.hearts, 0, HEARTS_MAX) ?? HEARTS_MAX, heartsAt };
}

// ------------------------------------------------------------------ vidas
export const HEARTS_MAX = 5;
/** Una vida cada 5 horas. */
export const HEART_REFILL_MS = 5 * 3600_000;

export type HeartsStored = { hearts: number; at: string | null };
/** Lo que ve la pantalla. `msToNext` = milisegundos hasta la siguiente vida (null = llenas o ilimitadas). */
export type HeartsInfo = { unlimited: boolean; hearts: number; max: number; msToNext: number | null };

/**
 * Vidas en este momento con la recarga aplicada (puro; `now` = hora del servidor, nunca la del navegador).
 * Cada 5 h enteras desde `at` suma una; el tiempo sobrante se conserva para la siguiente. Llenas = `at` null.
 */
export function heartsNow(s: HeartsStored, now: Date): HeartsStored {
  const h = Math.min(HEARTS_MAX, Math.max(0, Math.round(Number.isFinite(s.hearts) ? s.hearts : HEARTS_MAX)));
  if (h >= HEARTS_MAX) return { hearts: HEARTS_MAX, at: null };
  const t = now.getTime();
  let at = s.at ? Date.parse(s.at) : NaN;
  if (Number.isNaN(at) || at > t) at = t;
  const k = Math.floor((t - at) / HEART_REFILL_MS);
  const hearts = Math.min(HEARTS_MAX, h + k);
  return hearts >= HEARTS_MAX ? { hearts: HEARTS_MAX, at: null } : { hearts, at: new Date(at + k * HEART_REFILL_MS).toISOString() };
}

/** Un fallo: resta una vida (nunca baja de 0). Si estaban llenas, la recarga empieza ahora. */
export function spendHeart(s: HeartsStored, now: Date): HeartsStored {
  const cur = heartsNow(s, now);
  if (cur.hearts <= 0) return cur;
  return { hearts: cur.hearts - 1, at: cur.at ?? now.toISOString() };
}

/** Un repaso sin fallos: devuelve una vida (tope 5). */
export function gainHeart(s: HeartsStored, now: Date): HeartsStored {
  const cur = heartsNow(s, now);
  if (cur.hearts >= HEARTS_MAX) return cur;
  const hearts = cur.hearts + 1;
  return { hearts, at: hearts >= HEARTS_MAX ? null : cur.at };
}

/** Vista para la pantalla. Ilimitadas: siempre el máximo y sin cuenta atrás. */
export function heartsInfo(s: HeartsStored, now: Date, unlimited: boolean): HeartsInfo {
  if (unlimited) return { unlimited: true, hearts: HEARTS_MAX, max: HEARTS_MAX, msToNext: null };
  const cur = heartsNow(s, now);
  return { unlimited: false, hearts: cur.hearts, max: HEARTS_MAX, msToNext: cur.at ? Math.max(0, Date.parse(cur.at) + HEART_REFILL_MS - now.getTime()) : null };
}

/** ¿Se puede empezar (o terminar) una lección? */
export const canPlay = (h: HeartsInfo) => h.unlimited || h.hearts > 0;

/** «3 h 12 min», «12 min», «menos de 1 min» (cuenta atrás hasta la siguiente vida). */
export function formatWait(ms: number): string {
  if (ms <= 0) return "ya";
  const min = Math.ceil(ms / 60_000);
  const h = Math.floor(min / 60), m = min % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}

// ------------------------------------------------------------------ camino
export type NodeState = "done" | "current" | "locked" | "paywall";
export type PathNode = { id: string; title: string; state: NodeState; unitIndex: number; best: number | null };

/** Estado de cada lección del curso. `full` = tiene la función `learn` (plan Básico o superior, prueba o dueño). */
export function pathNodes(course: Course, done: Record<string, LessonDone>, full: boolean): PathNode[] {
  const out: PathNode[] = [];
  let prevDone = true;
  let first = true;
  course.units.forEach((u, unitIndex) => {
    for (const l of u.lessons) {
      const isDone = !!done[l.id];
      const reachable = prevDone;
      let state: NodeState;
      if (!first && !full) state = "paywall";
      else if (isDone) state = "done";
      else if (reachable) state = "current";
      else state = "locked";
      out.push({ id: l.id, title: l.title, state, unitIndex, best: done[l.id]?.b ?? null });
      prevDone = isDone;
      first = false;
    }
  });
  return out;
}

/** ¿Se puede abrir esta lección? (el servidor lo vuelve a comprobar al guardar). */
export function canOpen(course: Course, lessonId: string, done: Record<string, LessonDone>, full: boolean): NodeState {
  return pathNodes(course, done, full).find((n) => n.id === lessonId)?.state ?? "locked";
}

/** Siguiente lección por hacer del curso (null = curso terminado). */
export const nextLesson = (nodes: PathNode[]) => nodes.find((n) => n.state === "current" || n.state === "paywall") ?? null;

// ------------------------------------------------------------------ puntuación
export const XP_LESSON = 10;
export const XP_PERFECT = 5;
export const XP_REPEAT = 5;
export const XP_REVIEW_EACH = 1;

export const accuracy = (total: number, mistakes: number) => (total <= 0 ? 0 : Math.round((100 * Math.max(0, total - mistakes)) / total));
export const lessonXp = (firstTime: boolean, mistakes: number) => (firstTime ? XP_LESSON + (mistakes === 0 ? XP_PERFECT : 0) : XP_REPEAT);

/** Suma XP al día y quita lo de hace más de 400 días (la racha y la liga miran mucho menos). */
export function addDayXp(days: Record<string, number>, today: string, xp: number): Record<string, number> {
  const out: Record<string, number> = {};
  const since = addDays(today, -400);
  for (const [k, v] of Object.entries(days)) if (k >= since) out[k] = v;
  out[today] = (out[today] ?? 0) + Math.max(0, xp);
  return out;
}

/** Aplica una lección terminada al progreso (puro: el servidor guarda el resultado). */
export function applyLesson(p: Progress, lessonId: string, exerciseIds: string[], mistakeIds: string[], today: string): { progress: Progress; xp: number; accuracy: number; firstTime: boolean } {
  const ids = new Set(exerciseIds);
  const mistakes = [...new Set(mistakeIds)].filter((id) => ids.has(id));
  const prev = p.lessons[lessonId];
  const firstTime = !prev;
  const acc = accuracy(ids.size, mistakes.length);
  const xp = lessonXp(firstTime, mistakes.length);
  const lessons = { ...p.lessons, [lessonId]: { d: prev?.d ?? today, n: (prev?.n ?? 0) + 1, b: Math.max(prev?.b ?? 0, acc) } };
  return { progress: { ...p, lessons, xp: p.xp + xp, days: addDayXp(p.days, today, xp), review: scheduleMistakes(p.review, mistakes, today) }, xp, accuracy: acc, firstTime };
}

// ------------------------------------------------------------------ repaso espaciado
/** Días hasta el siguiente repaso al acertar en cada caja (1 → 5). */
export const BOX_DAYS = [1, 3, 7, 14, 30];
export const REVIEW_MAX = 10;

export function scheduleMistakes(review: Record<string, ReviewItem>, ids: string[], today: string): Record<string, ReviewItem> {
  const out = { ...review };
  for (const id of ids) out[id] = { b: 1, d: addDays(today, 1) };
  return out;
}

/** Resultado de una sesión de repaso: acierto = sube de caja; fallo = vuelve a la 1 para mañana. */
export function applyReview(review: Record<string, ReviewItem>, results: { id: string; ok: boolean }[], today: string): Record<string, ReviewItem> {
  const out = { ...review };
  for (const r of results) {
    const cur = out[r.id];
    if (!cur) continue;
    if (!r.ok) { out[r.id] = { b: 1, d: addDays(today, 1) }; continue; }
    const b = cur.b + 1;
    if (b > BOX_DAYS.length) delete out[r.id];
    else out[r.id] = { b, d: addDays(today, BOX_DAYS[b - 1]) };
  }
  return out;
}

/** Ejercicios que toca repasar hoy (los más atrasados primero), solo los que siguen existiendo. */
export function dueReview(review: Record<string, ReviewItem>, today: string, exists: (id: string) => boolean, max = REVIEW_MAX): string[] {
  return Object.entries(review).filter(([id, r]) => r.d <= today && exists(id)).sort((a, b) => (a[1].d < b[1].d ? -1 : a[1].d > b[1].d ? 1 : a[0] < b[0] ? -1 : 1)).slice(0, max).map(([id]) => id);
}

// ------------------------------------------------------------------ liga semanal (contra ti)
export type League = { thisWeek: number; lastWeek: number; weekStart: string; daysLeft: number; beat: boolean; toBeat: number; days: { day: string; xp: number }[] };

export function weekLeague(days: Record<string, number>, today: string): League {
  const weekStart = startOfWeek(today);
  const lastStart = addDays(weekStart, -7);
  let thisWeek = 0, lastWeek = 0;
  for (const [d, xp] of Object.entries(days)) {
    if (d >= weekStart && d <= today) thisWeek += xp;
    else if (d >= lastStart && d < weekStart) lastWeek += xp;
  }
  return {
    thisWeek, lastWeek, weekStart,
    daysLeft: 6 - diffDays(weekStart, today),
    beat: thisWeek > lastWeek,
    toBeat: Math.max(0, lastWeek + 1 - thisWeek),
    days: Array.from({ length: 7 }, (_, i) => { const day = addDays(weekStart, i); return { day, xp: days[day] ?? 0 }; }),
  };
}

/** Días con alguna lección o repaso (cuentan para la racha de la Ruta). */
export const learnActiveDays = (days: Record<string, number>) => Object.entries(days).filter(([, xp]) => xp > 0).map(([d]) => d);

// ------------------------------------------------------------------ ejercicios
/** Número escrito a la española («1.234,5», «12,50 €», «40 %») → número. null si no se entiende. */
export function parseNumberEs(raw: string): number | null {
  let s = raw.trim().replace(/[€%\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

export const calcOk = (ex: CalcEx, raw: string) => {
  const n = parseNumberEs(raw);
  return n !== null && Math.abs(n - ex.answer) <= (ex.tolerance ?? 0.01) + 1e-9;
};

/** Respuesta de cada tipo: índice (choice, fill, scenario), booleano (truefalse), orden de pasos (order), texto (calc). */
export type Answer = number | boolean | string[] | string;

/** Emparejar se corrige en la propia pantalla (par a par); aquí solo devuelve si se acabó sin fallos. */
export function isCorrect(ex: Exercise, a: Answer): boolean {
  switch (ex.kind) {
    case "choice": case "fill": case "scenario": return a === ex.answer;
    case "truefalse": return a === ex.answer;
    case "order": return Array.isArray(a) && a.length === ex.steps.length && a.every((s, i) => s === ex.steps[i]);
    case "calc": return typeof a === "string" && calcOk(ex, a);
    case "match": return a === true;
  }
}

/**
 * Corrección en el servidor (para restar vidas sin fiarse del navegador). Emparejar llega como la lista de pares que se
 * intentaron (al menos los fallidos): bien si todos casan.
 */
export function gradeAnswer(ex: Exercise, a: Answer | [string, string][]): boolean {
  if (ex.kind === "match") {
    if (!Array.isArray(a)) return a === true;
    const m = new Map(ex.pairs);
    return (a as unknown[]).every((p) => Array.isArray(p) && p.length === 2 && m.get(String(p[0])) === String(p[1]));
  }
  return isCorrect(ex, a as Answer);
}

/** Texto de la respuesta correcta (para el panel de «fallo»). */
export function correctText(ex: Exercise): string {
  switch (ex.kind) {
    case "choice": case "fill": case "scenario": return ex.options[ex.answer];
    case "truefalse": return ex.answer ? "Verdadero" : "Falso";
    case "order": return ex.steps.map((s, i) => `${i + 1}. ${s}`).join(" · ");
    case "match": return ex.pairs.map(([l, r]) => `${l} → ${r}`).join(" · ");
    case "calc": return `${ex.answer.toLocaleString("es-ES", { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(ex.answer) ? 0 : 2 })}${ex.unit ? ` ${ex.unit}` : ""}`;
  }
}

/** Barajado estable por semilla (mismo orden en servidor y cliente: sin saltos al hidratar). */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Barajado que nunca deja el orden original (para «ordena los pasos» y emparejar). */
export function shuffleNotSame<T>(items: readonly T[], seed: string): T[] {
  const out = seededShuffle(items, seed);
  if (items.length > 1 && out.every((x, i) => x === items[i])) out.push(out.shift()!);
  return out;
}
