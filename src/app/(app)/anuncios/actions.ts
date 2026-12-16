"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/context";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";

type Result = { ok: true } | { ok: false; error: string };
const https = z.string().trim().max(500).regex(/^https:\/\/\S+$/, "Tiene que empezar por https://");

const adSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(1, "Pon un título").max(80),
  body: z.string().trim().max(200).optional(),
  image_url: https.optional().or(z.literal("")),
  link_url: z.string().trim().max(500).regex(/^(https:\/\/\S+|\/[^/]\S*)$/, "Enlace https://… o una ruta de la app (/planes)"),
  cta: z.string().trim().max(30).optional(),
  placements: z.array(z.enum(["home", "orders", "redes"])).min(1, "Elige al menos una pantalla"),
  weight: z.number().int().min(1).max(100),
  starts_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  ends_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  active: z.boolean(),
});
export type AdInput = z.input<typeof adSchema>;

async function ownerAdmin() {
  if (!(await isOwner())) return null;
  return createAdminClient();
}
const refresh = () => { revalidatePath("/anuncios"); revalidatePath("/"); };

/** Crear o cambiar un anuncio propio (solo el dueño). Las fechas son días completos en Madrid. */
export async function saveAd(input: AdInput): Promise<Result> {
  const p = adSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  const admin = await ownerAdmin();
  if (!admin) return { ok: false, error: "Solo el dueño puede hacer esto" };
  const { userId } = await getContext();
  const d = p.data;
  const { zonedToUtc, addDays } = await import("@/lib/dates");
  const row = {
    title: d.title, body: d.body || null, image_url: d.image_url || null, link_url: d.link_url, cta: d.cta || null,
    placements: d.placements, weight: d.weight, active: d.active,
    starts_at: d.starts_on ? zonedToUtc(d.starts_on, "00:00").toISOString() : null,
    ends_at: d.ends_on ? zonedToUtc(addDays(d.ends_on, 1), "00:00").toISOString() : null,
  };
  if (row.starts_at && row.ends_at && row.ends_at <= row.starts_at) return { ok: false, error: "La fecha de fin tiene que ser después de la de inicio" };
  const { error } = d.id
    ? await admin.from("house_ads").update(row).eq("id", d.id)
    : await admin.from("house_ads").insert({ ...row, created_by: userId });
  if (error) { console.error("[anuncios] save:", error.message); return { ok: false, error: "No se pudo guardar" }; }
  refresh();
  return { ok: true };
}

export async function deleteAd(id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const admin = await ownerAdmin();
  if (!admin) return { ok: false, error: "Solo el dueño puede hacer esto" };
  const { error } = await admin.from("house_ads").delete().eq("id", id);
  if (error) return { ok: false, error: "No se pudo borrar" };
  refresh();
  return { ok: true };
}
