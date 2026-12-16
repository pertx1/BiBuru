"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { linkSchema, pageSchema } from "@/lib/bio/schema";
import { MAX_LINKS } from "@/lib/bio/slug";
import { getContext } from "@/lib/context";
import type { ActionResult } from "@/lib/schemas";

/** Editor del Link in bio. Se puede usar sin plan (con vista previa); que se vea en internet lo decide el plan al pintarla. */

const firstError = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "Revisa los datos";

async function refresh(slug?: string | null) {
  revalidatePath("/bio");
  if (slug) { revalidatePath(`/u/${slug}`); revalidatePath(`/u/${slug}/kit`); }
}

export async function saveBioPage(input: unknown): Promise<ActionResult> {
  const p = pageSchema.safeParse(input);
  if (!p.success) return { ok: false, error: firstError(p.error) };
  const { supabase, userId, workspaceId } = await getContext();
  const { data: existing } = await supabase.from("bio_pages").select("id, slug").eq("user_id", userId).maybeSingle();
  const { data, error } = existing
    ? await supabase.from("bio_pages").update(p.data).eq("id", existing.id).select("id").single()
    : await supabase.from("bio_pages").insert({ ...p.data, workspace_id: workspaceId }).select("id").single();
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Ese nombre ya lo usa otra persona. Prueba otro." };
    if (error.code === "23514") return { ok: false, error: "Ese nombre no se puede usar. Prueba otro." };
    console.error("[bio] página:", error.message);
    return { ok: false, error: "No se pudo guardar" };
  }
  await refresh(existing?.slug);
  await refresh(p.data.slug);
  return { ok: true, id: data.id };
}

export async function saveBioLink(input: unknown): Promise<ActionResult> {
  const p = linkSchema.safeParse(input);
  if (!p.success) return { ok: false, error: firstError(p.error) };
  const { supabase, userId } = await getContext();
  const { data: page } = await supabase.from("bio_pages").select("id, workspace_id, slug").eq("user_id", userId).maybeSingle();
  if (!page) return { ok: false, error: "Primero crea tu página" };
  const { id, ...row } = p.data;
  if (id) {
    const { error } = await supabase.from("bio_links").update(row).eq("id", id).eq("page_id", page.id);
    if (error) { console.error("[bio] botón:", error.message); return { ok: false, error: "No se pudo guardar" }; }
    await refresh(page.slug);
    return { ok: true, id };
  }
  const { data: last, count } = await supabase.from("bio_links").select("position", { count: "exact" }).eq("page_id", page.id).order("position", { ascending: false }).limit(1);
  if ((count ?? 0) >= MAX_LINKS) return { ok: false, error: `Como mucho ${MAX_LINKS} botones` };
  const { data, error } = await supabase.from("bio_links")
    .insert({ ...row, page_id: page.id, workspace_id: page.workspace_id, position: (last?.[0]?.position ?? -1) + 1 }).select("id").single();
  if (error) { console.error("[bio] botón:", error.message); return { ok: false, error: "No se pudo guardar" }; }
  await refresh(page.slug);
  return { ok: true, id: data.id };
}

const uuid = z.string().uuid();

export async function deleteBioLink(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Botón no válido" };
  const { supabase, userId } = await getContext();
  const { error } = await supabase.from("bio_links").delete().eq("id", id).eq("user_id", userId);
  if (error) return { ok: false, error: "No se pudo borrar" };
  await refresh();
  return { ok: true };
}

export async function setBioLinkEnabled(id: string, enabled: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(id).success || typeof enabled !== "boolean") return { ok: false, error: "Botón no válido" };
  const { supabase, userId } = await getContext();
  const { error } = await supabase.from("bio_links").update({ enabled }).eq("id", id).eq("user_id", userId);
  if (error) return { ok: false, error: "No se pudo guardar" };
  await refresh();
  return { ok: true };
}

/** Nuevo orden (lista completa de ids, como queda tras arrastrar). */
export async function reorderBioLinks(ids: string[]): Promise<ActionResult> {
  const p = z.array(uuid).max(100).safeParse(ids);
  if (!p.success) return { ok: false, error: "Orden no válido" };
  const { supabase, userId } = await getContext();
  const results = await Promise.all(p.data.map((id, i) => supabase.from("bio_links").update({ position: i }).eq("id", id).eq("user_id", userId)));
  if (results.some((r) => r.error)) return { ok: false, error: "No se pudo guardar el orden" };
  await refresh();
  return { ok: true };
}

export async function setInquiryStatus(id: string, status: "seen" | "archived" | "new"): Promise<ActionResult> {
  if (!uuid.safeParse(id).success || !["seen", "archived", "new"].includes(status)) return { ok: false, error: "No válido" };
  const { supabase, userId } = await getContext();
  const { error } = await supabase.from("bio_inquiries").update({ status }).eq("id", id).eq("user_id", userId);
  if (error) return { ok: false, error: "No se pudo guardar" };
  await refresh();
  return { ok: true };
}
