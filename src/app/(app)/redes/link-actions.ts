"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DEST_KINDS, generateCode, normalizeDest } from "@/lib/attribution/links";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { getContext } from "@/lib/context";
import type { ActionResult } from "@/lib/schemas";

const uuid = z.uuid();
const refresh = () => { revalidatePath("/redes"); revalidatePath("/negocios", "layout"); };

/**
 * Enlace de seguimiento de una publicación (uno por publicación; si ya hay, se cambia el destino y se conserva el código
 * y los clics). Función `attribution` (plan Pro).
 */
export async function saveTrackingLink(input: { postId: string; kind: string; value: string }): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  const p = z.object({ postId: uuid, kind: z.enum(DEST_KINDS), value: z.string().trim().min(1, "Escribe adónde lleva").max(500) }).safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Revisa el destino" };
  const ent = await getEntitlements();
  if (!ent.can("attribution")) return { ok: false, error: "Los enlaces con código están en el plan Pro." };
  const dest = normalizeDest(p.data.kind, p.data.value);
  if (!dest) return { ok: false, error: p.data.kind === "whatsapp" ? "Teléfono no válido (con prefijo si no es de España)" : p.data.kind === "instagram" ? "Usuario de Instagram no válido" : "Dirección no válida (https://…)" };
  const { supabase, workspaceId, userId } = await getContext();
  const { data: post } = await supabase.from("social_posts").select("id").eq("id", p.data.postId).eq("workspace_id", workspaceId).maybeSingle();
  if (!post) return { ok: false, error: "Publicación no encontrada" };
  const { data: existing } = await supabase.from("tracking_links").select("id, code").eq("post_id", post.id).eq("workspace_id", workspaceId).maybeSingle();
  if (existing) {
    const { error } = await supabase.from("tracking_links").update({ dest_kind: p.data.kind, dest_value: dest }).eq("id", existing.id);
    if (error) return { ok: false, error: "No se pudo guardar" };
    refresh();
    return { ok: true, code: existing.code };
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateCode();
    const { error } = await supabase.from("tracking_links").insert({ workspace_id: workspaceId, user_id: userId, post_id: post.id, code, dest_kind: p.data.kind, dest_value: dest });
    if (!error) { refresh(); return { ok: true, code }; }
    if (error.code !== "23505") { console.error("[enlaces] crear", error.message); return { ok: false, error: "No se pudo crear el enlace" }; }
  }
  return { ok: false, error: "No se pudo crear el enlace, inténtalo otra vez" };
}

export async function deleteTrackingLink(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const { supabase, workspaceId } = await getContext();
  const { error } = await supabase.from("tracking_links").delete().eq("id", id).eq("workspace_id", workspaceId);
  if (error) return { ok: false, error: "No se pudo borrar" };
  refresh();
  return { ok: true };
}
