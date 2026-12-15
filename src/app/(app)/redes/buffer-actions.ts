"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MAX_BUFFER_DAYS } from "@/lib/content/buffer";
import { getContext } from "@/lib/context";
import { isValidISO } from "@/lib/dates";
import type { ActionResult } from "@/lib/schemas";

const refresh = () => { revalidatePath("/redes"); revalidatePath("/negocios", "layout"); revalidatePath("/"); };
const isoDate = z.string().refine(isValidISO, "Fecha no válida");
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora no válida");

/** Objetivo del colchón de contenido (días por delante). Preferencia personal en `user_ui_prefs` (RLS: solo la propia). */
export async function setBufferTarget(days: number): Promise<ActionResult> {
  const p = z.number().int().min(1).max(MAX_BUFFER_DAYS).safeParse(days);
  if (!p.success) return { ok: false, error: "Elige entre 1 y 60 días" };
  const { supabase, userId, workspaceId } = await getContext();
  const { error } = await supabase.from("user_ui_prefs").upsert({ user_id: userId, workspace_id: workspaceId, content_buffer_days: p.data }, { onConflict: "user_id,workspace_id" });
  if (error) { console.error("[colchón] objetivo", error.message); return { ok: false, error: "No se pudo guardar" }; }
  refresh();
  return { ok: true };
}

const restSchema = z.object({
  startsOn: isoDate, endsOn: isoDate,
  startTime: hhmm.optional().or(z.literal("")), endTime: hhmm.optional().or(z.literal("")),
  note: z.string().trim().max(120).optional(),
}).refine((r) => r.endsOn >= r.startsOn, { message: "El final no puede ser antes del inicio" })
  .refine((r) => r.startsOn !== r.endsOn || !r.startTime || !r.endTime || r.endTime > r.startTime, { message: "La hora de fin debe ser después de la de inicio" });

/** Nuevo descanso (días u horas). Por persona: RLS por `user_id`. */
export async function addRest(input: z.input<typeof restSchema>): Promise<ActionResult> {
  const p = restSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Revisa las fechas" };
  const d = p.data;
  const { supabase, userId, workspaceId } = await getContext();
  const { error } = await supabase.from("rest_periods").insert({
    workspace_id: workspaceId, user_id: userId, starts_on: d.startsOn, ends_on: d.endsOn,
    start_time: d.startTime || null, end_time: d.endTime || null, note: d.note || null,
  });
  if (error) { console.error("[descanso] guardar", error.message); return { ok: false, error: error.code === "23514" ? "Un descanso puede durar como mucho un año" : "No se pudo guardar" }; }
  refresh();
  return { ok: true };
}

export async function deleteRest(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const { supabase, userId } = await getContext();
  const { error } = await supabase.from("rest_periods").delete().eq("id", id).eq("user_id", userId);
  if (error) return { ok: false, error: "No se pudo borrar" };
  refresh();
  return { ok: true };
}
