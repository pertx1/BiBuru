"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/context";
import { nowLocal } from "@/lib/dates";
import { MISSION_BY_ID } from "@/lib/ruta/missions";
import { isRoute, progressRow } from "@/lib/ruta/service";
import type { ActionResult } from "@/lib/schemas";
import type { Json } from "@/lib/supabase/database.types";

const missionId = z.string().min(1).max(40).refine((id) => MISSION_BY_ID.has(id), "Misión desconocida");

async function ctx() {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  return { db: supabase, workspaceId, userId, timezone };
}

function refresh(mission?: string) {
  revalidatePath("/ruta");
  if (mission) revalidatePath(`/ruta/${mission}`);
  revalidatePath("/");
}

/** Marca (o desmarca) una misión. Las automáticas también se pueden marcar: nunca bloqueamos a quien ya lo hizo fuera. */
export async function setMissionDone(input: { mission: string; done: boolean }): Promise<ActionResult> {
  const p = z.object({ mission: missionId, done: z.boolean() }).safeParse(input);
  if (!p.success) return { ok: false, error: "Misión no válida" };
  try {
    const c = await ctx();
    const row = await progressRow(c);
    const done = { ...row.done };
    if (p.data.done) done[p.data.mission] = done[p.data.mission] ?? nowLocal(new Date(), c.timezone).date;
    else delete done[p.data.mission];
    const { error } = await c.db.from("ruta_progress").update({ missions: done as { [k: string]: Json } }).eq("id", row.id);
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("[ruta] misión:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo guardar" };
  }
  refresh(p.data.mission);
  return { ok: true };
}

/** Marca un paso de la guía de una misión (solo comodidad; no cuenta para la racha). */
export async function setStepDone(input: { mission: string; step: number; done: boolean }): Promise<ActionResult> {
  const p = z.object({ mission: missionId, step: z.number().int().min(0).max(11), done: z.boolean() }).safeParse(input);
  if (!p.success) return { ok: false, error: "Paso no válido" };
  try {
    const c = await ctx();
    const row = await progressRow(c);
    const cur = new Set(row.steps[p.data.mission] ?? []);
    if (p.data.done) cur.add(p.data.step); else cur.delete(p.data.step);
    const steps = { ...row.steps, [p.data.mission]: [...cur].sort((a, b) => a - b) };
    const { error } = await c.db.from("ruta_progress").update({ steps: steps as { [k: string]: Json } }).eq("id", row.id);
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("[ruta] paso:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo guardar" };
  }
  revalidatePath(`/ruta/${p.data.mission}`);
  return { ok: true };
}

/** Cambia de ruta. Lo hecho se conserva (el progreso va por misión). */
export async function changeRoute(input: { route: string }): Promise<ActionResult> {
  const p = z.object({ route: z.string().max(40).refine(isRoute, "Ruta desconocida") }).safeParse(input);
  if (!p.success) return { ok: false, error: "Ruta no válida" };
  try {
    const c = await ctx();
    const row = await progressRow(c);
    const { error } = await c.db.from("ruta_progress").update({ route_id: p.data.route }).eq("id", row.id);
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("[ruta] cambiar:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo cambiar" };
  }
  refresh();
  return { ok: true };
}

/** Aviso de racha en peligro (también en Ajustes → Avisos). */
export async function setStreakAlert(input: { enabled: boolean }): Promise<ActionResult> {
  const p = z.object({ enabled: z.boolean() }).safeParse(input);
  if (!p.success) return { ok: false, error: "Valor no válido" };
  const { supabase, userId } = await getContext();
  const { error } = await supabase.from("profiles").update({ streak_alert_enabled: p.data.enabled }).eq("user_id", userId);
  if (error) { console.error("[ruta] aviso:", error.message); return { ok: false, error: "No se pudo guardar" }; }
  revalidatePath("/ruta");
  revalidatePath("/ajustes");
  return { ok: true };
}
