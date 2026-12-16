"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { syncBillingSettings } from "@/lib/billing/plan-by-user";
import { zonedToUtc } from "@/lib/dates";
import { invalidateLaunchCache } from "@/lib/launch/server";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";

export type LaunchFormState = { ok?: boolean; error?: string; note?: string };

const schema = z.object({
  mode: z.enum(["off", "prelaunch", "live"]),
  date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida")]),
  time: z.union([z.literal(""), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora no válida")]),
});

/** Páginas que enseñan la fase (franja, precios, comisión): se regeneran al momento en vez de esperar 5 min. */
const PUBLIC = ["/conoce", "/empieza", "/vende", "/crea", "/precios", "/marcas", "/test", "/tiendas", "/centros", "/calculadoras", "/lista"];
function refresh() {
  invalidateLaunchCache();
  for (const p of PUBLIC) revalidatePath(p);
  revalidatePath("/", "layout");
}

async function write(patch: { mode: string; launch_at: string | null }): Promise<string | null> {
  const db = createAdminClient();
  // Que la base de datos sepa también si hay clave de Stripe y quién es el dueño (fase en SQL). Nunca toca el modo.
  await syncBillingSettings(db);
  const { error } = await db.from("billing_settings").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", true);
  return error ? error.message : null;
}

/** Guarda el modo y la fecha/hora de lanzamiento (hora de Madrid). Solo el dueño. */
export async function saveLaunchSettings(_prev: LaunchFormState, fd: FormData): Promise<LaunchFormState> {
  if (!(await isOwner())) return { error: "Solo el dueño puede cambiar esto." };
  const p = schema.safeParse({ mode: fd.get("mode"), date: String(fd.get("date") ?? ""), time: String(fd.get("time") ?? "") });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Revisa los datos" };
  const { mode, date, time } = p.data;
  const launchAt = date ? zonedToUtc(date, time || "12:00", "Europe/Madrid").toISOString() : null;
  try {
    const err = await write({ mode, launch_at: launchAt });
    if (err) throw new Error(err);
  } catch (e) {
    console.error("[lanzamiento] guardar:", e instanceof Error ? e.message : e);
    return { error: "No se pudo guardar. Revisa la clave de servicio de Supabase." };
  }
  refresh();
  return { ok: true, note: mode === "live" && !process.env.STRIPE_SECRET_KEY?.trim() ? "Guardado. Falta la clave de Stripe: hasta que la pongas, sigue en prelanzamiento." : "Guardado." };
}

/** «Lanzar ahora»: modo lanzado y fecha = ahora. Sin clave de Stripe queda preparado (se cobra en cuanto la pongas). */
export async function launchNow(): Promise<LaunchFormState> {
  if (!(await isOwner())) return { error: "Solo el dueño puede lanzar." };
  try {
    const err = await write({ mode: "live", launch_at: new Date().toISOString() });
    if (err) throw new Error(err);
  } catch (e) {
    console.error("[lanzamiento] lanzar:", e instanceof Error ? e.message : e);
    return { error: "No se pudo lanzar. Revisa la clave de servicio de Supabase." };
  }
  refresh();
  return { ok: true, note: process.env.STRIPE_SECRET_KEY?.trim() ? "¡Lanzado! Ya se puede pagar." : "Preparado, pero falta la clave de Stripe: hasta que la pongas no se cobra." };
}
