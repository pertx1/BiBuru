/**
 * Estado de la ruta (puro, sin Zod). Lo guardado (`ruta_progress.missions/steps`) nunca se toma tal cual: pasa por `normalize*`.
 */
import type { Kind } from "@/lib/onboarding/catalog";
import { resolveHref, resolveMission, ROUTE_BY_ID, DEFAULT_ROUTE, type Facts, type Mission, type RouteDef } from "./catalog";
import { MISSION_BY_ID } from "./missions";

/** id de misión → día en que se hizo. */
export type DoneMap = Record<string, string>;
/** id de misión → índices de pasos marcados. */
export type StepsMap = Record<string, number[]>;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeDone(raw: unknown): DoneMap {
  const out: DoneMap = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (MISSION_BY_ID.has(k) && typeof v === "string" && ISO.test(v)) out[k] = v;
  return out;
}

export function normalizeSteps(raw: unknown): StepsMap {
  const out: StepsMap = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const m = MISSION_BY_ID.get(k);
    if (!m || !Array.isArray(v)) continue;
    const max = 12;
    const ids = [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < max))].sort((a, b) => a - b);
    if (ids.length) out[k] = ids;
  }
  return out;
}

export function routeById(id: string | null | undefined): RouteDef {
  return ROUTE_BY_ID.get(id ?? "") ?? ROUTE_BY_ID.get(DEFAULT_ROUTE)!;
}

/** ¿Se cumple ya su condición automática? */
export function autoMet(m: Pick<Mission, "check">, facts: Facts): boolean {
  return !!m.check && (facts[m.check.fact] ?? 0) >= m.check.min;
}

/** Misiones automáticas de la ruta que se acaban de cumplir: se apuntan con el día de hoy (cuentan para la racha). */
export function syncAuto(route: RouteDef, facts: Facts, done: DoneMap, today: string): { done: DoneMap; added: string[] } {
  const next = { ...done };
  const added: string[] = [];
  for (const s of route.stages) for (const id of s.missions) {
    if (next[id]) continue;
    const def = MISSION_BY_ID.get(id);
    if (def && autoMet(def, facts)) { next[id] = today; added.push(id); }
  }
  return { done: next, added };
}

export type MissionView = Mission & { done: boolean; doneOn: string | null; auto: boolean; link: string; stepsDone: number[] };
export type StageView = { id: string; title: string; missions: MissionView[]; done: number; total: number; complete: boolean };
export type RouteView = {
  route: RouteDef; stages: StageView[]; done: number; total: number; pct: number;
  /** Índice de la etapa en curso (la primera sin terminar; la última si está todo). */
  current: number;
  next: MissionView | null;
};

export function routeView(route: RouteDef, opts: { kind: Kind | null; done: DoneMap; steps?: StepsMap; businessId: string | null }): RouteView {
  const stages: StageView[] = route.stages.map((s) => {
    const missions = s.missions.flatMap((id): MissionView[] => {
      const m = resolveMission(id, opts.kind);
      if (!m) return [];
      const doneOn = opts.done[id] ?? null;
      return [{ ...m, done: doneOn !== null, doneOn, auto: !!m.check, link: resolveHref(m.href, opts.businessId), stepsDone: opts.steps?.[id] ?? [] }];
    });
    const done = missions.filter((m) => m.done).length;
    return { id: s.id, title: s.title, missions, done, total: missions.length, complete: done === missions.length };
  });
  const total = stages.reduce((a, s) => a + s.total, 0);
  const done = stages.reduce((a, s) => a + s.done, 0);
  let current = stages.findIndex((s) => !s.complete);
  if (current < 0) current = stages.length - 1;
  const next = stages.flatMap((s) => s.missions).find((m) => !m.done) ?? null;
  return { route, stages, done, total, pct: total ? Math.round((done / total) * 100) : 0, current, next };
}

/** Días en que se hizo alguna misión (cuentan para la racha). */
export const missionDays = (done: DoneMap): string[] => [...new Set(Object.values(done))];
