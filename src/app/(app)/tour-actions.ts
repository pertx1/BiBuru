"use server";

import { z } from "zod";
import { getContext } from "@/lib/context";
import { getFeatures } from "@/lib/features-server";
import type { ActionResult } from "@/lib/schemas";
import type { Json } from "@/lib/supabase/database.types";
import { TOUR_MAX } from "@/lib/tour/steps";

/** Mezcla el estado del tutorial en `profiles.onboarding` sin tocar lo demás (etapa, frases, inicio…). */
async function patchTour(patch: { tour_done?: boolean; tour_step?: number; restart?: boolean }): Promise<ActionResult> {
  if ((await getFeatures()).owner) return { ok: true }; // el dueño no tiene tutorial: no se guarda nada
  const { supabase, userId } = await getContext();
  const { data, error } = await supabase.from("profiles").select("onboarding").eq("user_id", userId).maybeSingle();
  if (error) return { ok: false, error: "No se pudo guardar" };
  const cur = (data?.onboarding && typeof data.onboarding === "object" && !Array.isArray(data.onboarding) ? data.onboarding : {}) as { [k: string]: Json | undefined };
  const { restart, ...rest } = patch;
  // `tour_run` cambia al repetirlo: el layout monta un tutorial nuevo aunque el anterior siguiera montado (cerrado).
  const run = typeof cur.tour_run === "number" ? cur.tour_run : 0;
  const next = { ...cur, ...rest, ...(restart ? { tour_run: run + 1 } : {}) };
  const { error: e2 } = await supabase.from("profiles").update({ onboarding: next as { [k: string]: Json } }).eq("user_id", userId);
  if (e2) { console.error("[tutorial]", e2.message); return { ok: false, error: "No se pudo guardar" }; }
  return { ok: true };
}

/** Paso actual (para seguir donde lo dejó si cambia de pantalla o recarga) o tutorial terminado/saltado. */
export async function saveTourStep(input: { step?: number; done?: boolean }): Promise<ActionResult> {
  const p = z.object({ step: z.number().int().min(0).max(TOUR_MAX - 1).optional(), done: z.boolean().optional() }).safeParse(input);
  if (!p.success) return { ok: false, error: "Paso no válido" };
  return patchTour({ ...(p.data.step !== undefined ? { tour_step: p.data.step } : {}), ...(p.data.done !== undefined ? { tour_done: p.data.done } : {}) });
}

/** «Ver el tutorial otra vez» (Ajustes): vuelve a empezar desde el primer paso. */
export async function restartTour(): Promise<ActionResult> {
  return patchTour({ tour_done: false, tour_step: 0, restart: true });
}
