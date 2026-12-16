import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, nowLocal } from "@/lib/dates";
import { START_IDS, type Kind, type Stage, type StartPoint } from "@/lib/onboarding/catalog";
import type { Database, Json } from "@/lib/supabase/database.types";
import { routeFor, ROUTE_BY_ID, type Facts } from "./catalog";
import { missionDays, normalizeDone, normalizeSteps, routeById, routeView, syncAuto, type DoneMap, type RouteView, type StepsMap } from "./progress";
import { computeStreak, type Streak } from "./streak";
import { learnActiveDays, normalizeProgress } from "@/lib/learn/engine";

/**
 * Ruta y racha: lecturas con cualquier cliente (sesión con RLS, o servicio en el cron). TODO filtra por espacio y persona.
 * Nunca lanza hacia la página por un fallo de la racha: si algo falla, racha 0 y se registra.
 */
type Db = SupabaseClient<Database>;
export type RutaCtx = { db: Db; workspaceId: string; userId: string; timezone: string };

/** Histórico que se mira para la racha (la mejor racha guardada conserva lo anterior). */
const STREAK_LOOKBACK = 400;

export type MainBusiness = { id: string; name: string; kind: Kind | null } | null;

export async function mainBusiness(c: RutaCtx): Promise<MainBusiness> {
  const { data } = await c.db.from("businesses").select("id, name, kind").eq("workspace_id", c.workspaceId).eq("archived", false).eq("is_general", false)
    .order("sort_order").order("created_at").limit(1).maybeSingle();
  return data ? { id: data.id, name: data.name, kind: (data.kind as Kind | null) ?? null } : null;
}

/** Racha con los días de actividad (BD) + los días en que se hizo una misión + los días con lecciones de Aprender. */
export async function loadStreak(c: RutaCtx, today: string, done: DoneMap): Promise<Streak> {
  const [{ data, error }, learn] = await Promise.all([
    c.db.rpc("ruta_activity_days", { ws: c.workspaceId, p_user: c.userId, p_since: addDays(today, -STREAK_LOOKBACK), p_tz: c.timezone }),
    c.db.from("learn_progress").select("days").eq("user_id", c.userId).eq("workspace_id", c.workspaceId).maybeSingle(),
  ]);
  if (error) console.error("[ruta] actividad:", error.message);
  if (learn.error) console.error("[ruta] aprender:", learn.error.message);
  return computeStreak([...(data ?? []).map((r) => r.day), ...missionDays(done), ...learnActiveDays(normalizeProgress(learn.data).days)], today);
}

export type RutaData = {
  today: string; view: RouteView; streak: Streak & { bestEver: number }; business: MainBusiness; suggested: string;
  steps: StepsMap; alertEnabled: boolean;
};

/**
 * Carga (y crea la primera vez) la ruta de la persona: apunta las misiones automáticas recién cumplidas con el día de hoy
 * y guarda la mejor racha si la supera. Una fila por persona y espacio.
 */
export async function loadRuta(c: RutaCtx): Promise<RutaData> {
  const today = nowLocal(new Date(), c.timezone).date;
  const [biz, row, profile, facts] = await Promise.all([
    mainBusiness(c),
    c.db.from("ruta_progress").select("id, route_id, missions, steps, best_streak").eq("user_id", c.userId).eq("workspace_id", c.workspaceId).maybeSingle(),
    c.db.from("profiles").select("onboarding, streak_alert_enabled").eq("user_id", c.userId).maybeSingle(),
    c.db.rpc("ruta_facts", { ws: c.workspaceId }),
  ]);
  if (row.error) throw new Error(row.error.message);
  if (facts.error) console.error("[ruta] hechos:", facts.error.message);
  const ob = (profile.data?.onboarding ?? null) as { stage?: Stage; start?: unknown } | null;
  const stage = (ob?.stage ?? null) as Stage | null;
  const start = (START_IDS as string[]).includes(String(ob?.start)) ? (ob!.start as StartPoint) : null;
  const suggested = routeFor(biz?.kind ?? null, stage, biz !== null, start);
  const f: Facts = { ...((facts.data as Facts | null) ?? {}), onboarded: 1 };
  f.income_any = (f.orders ?? 0) + (f.incomes ?? 0);

  const route = routeById(row.data?.route_id ?? suggested);
  const saved = normalizeDone(row.data?.missions);
  const synced = syncAuto(route, f, saved, today);
  const steps = normalizeSteps(row.data?.steps);
  const streak = await loadStreak(c, today, synced.done);
  const bestEver = Math.max(row.data?.best_streak ?? 0, streak.best, streak.current);

  if (!row.data) {
    const { error } = await c.db.from("ruta_progress").insert({ workspace_id: c.workspaceId, user_id: c.userId, route_id: route.id, missions: synced.done as { [k: string]: Json }, best_streak: bestEver, started_on: today });
    if (error && error.code !== "23505") console.error("[ruta] crear:", error.message);
  } else if (synced.added.length || bestEver > (row.data.best_streak ?? 0)) {
    const { error } = await c.db.from("ruta_progress").update({ missions: synced.done as { [k: string]: Json }, best_streak: bestEver }).eq("id", row.data.id);
    if (error) console.error("[ruta] guardar:", error.message);
  }
  return {
    today, business: biz, suggested, steps, alertEnabled: profile.data?.streak_alert_enabled ?? false,
    view: routeView(route, { kind: biz?.kind ?? null, done: synced.done, steps, businessId: biz?.id ?? null }),
    streak: { ...streak, bestEver },
  };
}

/** Fila de progreso (para cambiarla desde las acciones). Crea la fila si no existe. */
export async function progressRow(c: RutaCtx): Promise<{ id: string; route_id: string; done: DoneMap; steps: StepsMap }> {
  const { data, error } = await c.db.from("ruta_progress").select("id, route_id, missions, steps").eq("user_id", c.userId).eq("workspace_id", c.workspaceId).maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return { id: data.id, route_id: data.route_id, done: normalizeDone(data.missions), steps: normalizeSteps(data.steps) };
  const biz = await mainBusiness(c);
  const route = routeFor(biz?.kind ?? null, null, biz !== null);
  const { data: created, error: e2 } = await c.db.from("ruta_progress").insert({ workspace_id: c.workspaceId, user_id: c.userId, route_id: route }).select("id, route_id").single();
  if (e2) throw new Error(e2.message);
  return { id: created.id, route_id: created.route_id, done: {}, steps: {} };
}

export const isRoute = (id: string) => ROUTE_BY_ID.has(id);
