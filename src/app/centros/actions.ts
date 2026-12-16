"use server";

import { z } from "zod";
import { cleanUtm } from "@/lib/funnel/events";
import { createAdminClient } from "@/lib/supabase/admin";

export type LeadState = { ok?: boolean; error?: string; fields?: Record<string, string> };

const opt = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(max).optional());
const leadSchema = z.object({
  center: z.string().trim().min(2, "Pon el nombre del centro").max(120),
  contact: z.string().trim().min(1, "Pon tu nombre").max(120),
  email: z.email("Revisa el correo").max(254),
  phone: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().regex(/^\+?[\d\s().-]{6,20}$/, "Revisa el teléfono").optional()),
  role: opt(80),
  city: opt(80),
  students: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.coerce.number().int("Pon un número de alumnos").min(1).max(100000).optional()),
  message: opt(1000),
});

/**
 * «Pide información» de /centros. Se guarda en `leads` (solo servidor, por `submit_lead`, que limita: 3 por correo al día y 30
 * por hora) y no se envía ningún correo. Contra bots: campo trampa invisible (`web`) y un mínimo de 3 s entre cargar y enviar.
 */
export async function requestInfo(_prev: LeadState, fd: FormData): Promise<LeadState> {
  const raw = Object.fromEntries(["center", "contact", "email", "phone", "role", "city", "students", "message"].map((k) => [k, String(fd.get(k) ?? "")]));
  // Bot: rellenó el campo trampa o envió demasiado rápido. Se responde igual que si fuera bien (no da pistas).
  const started = Number(fd.get("t") ?? 0);
  if (String(fd.get("web") ?? "") !== "" || !started || Date.now() - started < 3000) return { ok: true };
  const p = leadSchema.safeParse(raw);
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Revisa los datos", fields: raw };
  const d = p.data;
  try {
    const { data, error } = await createAdminClient().rpc("submit_lead", {
      p_center: d.center, p_contact: d.contact, p_email: d.email, p_phone: d.phone ?? "", p_role: d.role ?? "", p_city: d.city ?? "",
      p_students: d.students ?? (null as unknown as number), p_message: d.message ?? "", p_source: cleanUtm(String(fd.get("src") ?? "")) ?? "",
    });
    if (error) throw new Error(error.message);
    if (data === "limit") return { error: "Hemos recibido muchas solicitudes ahora mismo. Inténtalo dentro de un rato.", fields: raw };
  } catch (e) {
    console.error("[centros]", e instanceof Error ? e.message : e);
    return { error: "No se pudo enviar. Inténtalo de nuevo en un momento.", fields: raw };
  }
  return { ok: true };
}
