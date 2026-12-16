import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { nowLocal } from "@/lib/dates";
import type { Kind } from "@/lib/onboarding/catalog";
import { loadStreak, mainBusiness } from "@/lib/ruta/service";
import { normalizeDone } from "@/lib/ruta/progress";
import type { Streak } from "@/lib/ruta/streak";
import type { Database, Json } from "@/lib/supabase/database.types";
import { COURSE_BY_ID, EXERCISE_BY_ID, recommendedCourse } from "./content";
import { dueReview, normalizeProgress, pathNodes, weekLeague, type League, type PathNode, type Progress } from "./engine";
import type { Course } from "./types";

/**
 * Aprender: lecturas y escrituras con la sesión (RLS por persona). Una fila de `learn_progress` por persona y espacio.
 * Todo filtra por espacio y persona aunque RLS ya lo haga.
 */
type Db = SupabaseClient<Database>;
export type LearnCtx = { db: Db; workspaceId: string; userId: string; timezone: string };

/** ¿Tiene todo Aprender? Dueño, prueba (quien empieza de cero) o plan con la función `learn`. */
export async function learnFull(): Promise<boolean> {
  const e = await getEntitlements();
  return e.owner || e.trialing || e.can("learn");
}

export async function readProgress(c: LearnCtx): Promise<{ id: string | null; progress: Progress }> {
  const { data, error } = await c.db.from("learn_progress").select("id, course_id, lessons, xp, days, review").eq("user_id", c.userId).eq("workspace_id", c.workspaceId).maybeSingle();
  if (error) throw new Error(error.message);
  return { id: data?.id ?? null, progress: normalizeProgress(data) };
}

/** Guarda el progreso (crea la fila la primera vez). */
export async function writeProgress(c: LearnCtx, id: string | null, p: Progress): Promise<void> {
  const row = {
    course_id: p.courseId, xp: p.xp,
    lessons: p.lessons as { [k: string]: Json }, days: p.days as { [k: string]: Json }, review: p.review as { [k: string]: Json },
  };
  const { error } = id
    ? await c.db.from("learn_progress").update(row).eq("id", id).eq("user_id", c.userId)
    : await c.db.from("learn_progress").insert({ ...row, workspace_id: c.workspaceId, user_id: c.userId });
  if (error) throw new Error(error.message);
}

export type LearnData = {
  today: string; full: boolean; course: Course; recommended: string; nodes: PathNode[];
  league: League; xp: number; due: string[]; streak: Streak; started: boolean;
};

/** Pantalla del camino. `courseParam` = curso pedido en la URL (si existe); si no, el último usado o el recomendado. */
export async function loadLearn(c: LearnCtx, courseParam?: string | null): Promise<LearnData> {
  const today = nowLocal(new Date(), c.timezone).date;
  const [{ progress }, biz, full, ruta] = await Promise.all([
    readProgress(c),
    mainBusiness(c).catch(() => null),
    learnFull(),
    c.db.from("ruta_progress").select("missions").eq("user_id", c.userId).eq("workspace_id", c.workspaceId).maybeSingle(),
  ]);
  const recommended = recommendedCourse((biz?.kind as Kind | null) ?? null);
  const course = COURSE_BY_ID.get(courseParam ?? "") ?? COURSE_BY_ID.get(progress.courseId ?? "") ?? recommended;
  const streak = await loadStreak(c, today, normalizeDone(ruta.data?.missions)).catch(() => null);
  return {
    today, full, course, recommended: recommended.id,
    nodes: pathNodes(course, progress.lessons, full),
    league: weekLeague(progress.days, today),
    xp: progress.xp,
    due: dueReview(progress.review, today, (id) => EXERCISE_BY_ID.has(id)),
    streak: streak ?? { current: 0, best: 0, activeToday: false, atRisk: false, freezeLeft: true, frozen: [], week: [] },
    started: Object.keys(progress.lessons).length > 0,
  };
}
