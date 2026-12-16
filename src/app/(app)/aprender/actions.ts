"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/context";
import { nowLocal } from "@/lib/dates";
import { EXERCISE_BY_ID, LESSON_INDEX } from "@/lib/learn/content";
import { addDayXp, applyLesson, applyReview, canOpen, weekLeague, XP_REVIEW_EACH } from "@/lib/learn/engine";
import { learnFull, readProgress, writeProgress, type LearnCtx } from "@/lib/learn/service";
import { normalizeDone } from "@/lib/ruta/progress";
import { loadStreak } from "@/lib/ruta/service";

export type LessonResult =
  | { ok: true; xp: number; accuracy: number; firstTime: boolean; totalXp: number; weekXp: number; streak: number; toReview: number }
  | { ok: false; error: string };

const exerciseId = z.string().min(1).max(80).regex(/^[a-z0-9-]+$/);

async function ctx(): Promise<LearnCtx & { today: string }> {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  return { db: supabase, workspaceId, userId, timezone, today: nowLocal(new Date(), timezone).date };
}

async function streakNow(c: LearnCtx & { today: string }): Promise<number> {
  try {
    const { data } = await c.db.from("ruta_progress").select("missions").eq("user_id", c.userId).eq("workspace_id", c.workspaceId).maybeSingle();
    return (await loadStreak(c, c.today, normalizeDone(data?.missions))).current;
  } catch { return 0; }
}

const weekXpOf = (days: Record<string, number>, today: string) => weekLeague(days, today).thisWeek;

/** Lección terminada: XP, precisión, fallos al repaso y día de actividad (cuenta para la racha). */
export async function completeLesson(input: { lessonId: string; mistakes: string[] }): Promise<LessonResult> {
  const p = z.object({ lessonId: z.string().min(1).max(60), mistakes: z.array(exerciseId).max(50) }).safeParse(input);
  const ref = p.success ? LESSON_INDEX.get(p.data.lessonId) : undefined;
  if (!p.success || !ref) return { ok: false, error: "Lección no válida" };
  try {
    const c = await ctx();
    const [{ id, progress }, full] = await Promise.all([readProgress(c), learnFull()]);
    const state = canOpen(ref.course, ref.lesson.id, progress.lessons, full);
    if (state === "paywall") return { ok: false, error: "Esta lección es del plan Básico" };
    if (state === "locked") return { ok: false, error: "Primero termina la lección anterior" };
    const r = applyLesson({ ...progress, courseId: ref.course.id }, ref.lesson.id, ref.lesson.exercises.map((e) => e.id), p.data.mistakes, c.today);
    await writeProgress(c, id, r.progress);
    revalidatePath("/aprender");
    revalidatePath("/ruta");
    return {
      ok: true, xp: r.xp, accuracy: r.accuracy, firstTime: r.firstTime, totalXp: r.progress.xp, weekXp: weekXpOf(r.progress.days, c.today),
      streak: await streakNow(c), toReview: new Set(p.data.mistakes).size,
    };
  } catch (e) {
    console.error("[aprender] lección:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo guardar. Revisa la conexión y vuelve a intentarlo." };
  }
}

/** Sesión de repaso terminada: cada ejercicio sube o baja de caja; 1 XP por acierto. */
export async function completeReview(input: { results: { id: string; ok: boolean }[] }): Promise<LessonResult> {
  const p = z.object({ results: z.array(z.object({ id: exerciseId, ok: z.boolean() })).min(1).max(30) }).safeParse(input);
  if (!p.success || p.data.results.some((r) => !EXERCISE_BY_ID.has(r.id))) return { ok: false, error: "Repaso no válido" };
  try {
    const c = await ctx();
    const { id, progress } = await readProgress(c);
    const results = p.data.results.filter((r) => progress.review[r.id]);
    const good = results.filter((r) => r.ok).length;
    const xp = good * XP_REVIEW_EACH;
    const next = { ...progress, xp: progress.xp + xp, days: addDayXp(progress.days, c.today, xp), review: applyReview(progress.review, results, c.today) };
    await writeProgress(c, id, next);
    revalidatePath("/aprender");
    revalidatePath("/ruta");
    const total = results.length || 1;
    return {
      ok: true, xp, accuracy: Math.round((100 * good) / total), firstTime: false, totalXp: next.xp, weekXp: weekXpOf(next.days, c.today),
      streak: await streakNow(c), toReview: results.length - good,
    };
  } catch (e) {
    console.error("[aprender] repaso:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo guardar. Revisa la conexión y vuelve a intentarlo." };
  }
}
