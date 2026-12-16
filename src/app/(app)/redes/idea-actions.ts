"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { getContext } from "@/lib/context";
import { isValidISO, zonedToUtc } from "@/lib/dates";
import { canAddIdea, IDEA_FORMATS, IDEA_NETWORKS, IDEA_STATUSES, MAX_TAGS, scriptToCaption, type IdeaFormat } from "@/lib/ideas/status";
import { ideaFromTemplate, TEMPLATE_BY_ID } from "@/lib/ideas/templates";
import type { ActionResult } from "@/lib/schemas";

const uuid = z.uuid();
const empty = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const optText = (max: number) => z.preprocess(empty, z.string().trim().max(max).nullish());
const refresh = () => { revalidatePath("/redes"); revalidatePath("/calendario"); revalidatePath("/"); revalidatePath("/ruta"); };
const LIMIT_MSG = "El plan gratis guarda 10 ideas. Pasa a Básico para tener todas las que quieras.";

/** ¿Cabe otra idea en el plan? (el gratis guarda 10). */
async function roomForIdea(): Promise<boolean> {
  const ent = await getEntitlements();
  if (ent.can("ideas")) return true;
  const { supabase, workspaceId } = await getContext();
  const { count } = await supabase.from("content_ideas").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId);
  return canAddIdea(count ?? 0, false);
}

/** Captura rápida: solo el título (en menos de 5 segundos). */
export async function quickIdea(input: { title: string; businessId?: string | null }): Promise<ActionResult> {
  const p = z.object({ title: z.string().trim().min(1, "Escribe la idea").max(140), businessId: z.preprocess(empty, uuid.nullish()) }).safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Escribe la idea" };
  if (!(await roomForIdea())) return { ok: false, error: LIMIT_MSG, upgrade: "ideas" };
  const { supabase, workspaceId, userId } = await getContext();
  const { data, error } = await supabase.from("content_ideas").insert({ workspace_id: workspaceId, user_id: userId, title: p.data.title, business_id: p.data.businessId ?? null }).select("id").single();
  if (error) { console.error("[ideas] crear", error.message); return { ok: false, error: "No se pudo guardar la idea" }; }
  refresh();
  return { ok: true, id: data.id };
}

const ideaSchema = z.object({
  id: uuid,
  title: z.string().trim().min(1, "La idea necesita un título").max(140),
  notes: optText(4000),
  network: z.preprocess(empty, z.enum(IDEA_NETWORKS).nullish()),
  format: z.preprocess(empty, z.enum(IDEA_FORMATS).nullish()),
  tags: z.array(z.string().trim().min(1).max(30)).max(MAX_TAGS),
  status: z.enum(IDEA_STATUSES),
  hook: optText(300), body: optText(3000), cta: optText(300),
  dealId: z.preprocess(empty, uuid.nullish()),
  businessId: z.preprocess(empty, uuid.nullish()),
});
export type IdeaInput = z.input<typeof ideaSchema>;

export async function saveIdea(input: IdeaInput): Promise<ActionResult> {
  const p = ideaSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Revisa la idea" };
  const d = p.data;
  const { supabase, workspaceId } = await getContext();
  const { error } = await supabase.from("content_ideas").update({
    title: d.title, notes: d.notes ?? null, network: d.network ?? null, format: d.format ?? null, tags: d.tags, status: d.status,
    hook: d.hook ?? null, body: d.body ?? null, cta: d.cta ?? null, deal_id: d.dealId ?? null, business_id: d.businessId ?? null,
  }).eq("id", d.id).eq("workspace_id", workspaceId);
  if (error) { console.error("[ideas] guardar", error.message); return { ok: false, error: "No se pudo guardar" }; }
  refresh();
  return { ok: true, id: d.id };
}

export async function setIdeaStatus(id: string, status: string): Promise<ActionResult> {
  const p = z.object({ id: uuid, status: z.enum(IDEA_STATUSES) }).safeParse({ id, status });
  if (!p.success) return { ok: false, error: "Datos no válidos" };
  const { supabase, workspaceId } = await getContext();
  const { error } = await supabase.from("content_ideas").update({ status: p.data.status }).eq("id", id).eq("workspace_id", workspaceId);
  if (error) return { ok: false, error: "No se pudo guardar" };
  refresh();
  return { ok: true };
}

export async function deleteIdea(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const { supabase, workspaceId } = await getContext();
  const { error } = await supabase.from("content_ideas").delete().eq("id", id).eq("workspace_id", workspaceId);
  if (error) return { ok: false, error: "No se pudo borrar" };
  refresh();
  return { ok: true };
}

/** Idea nueva desde una plantilla de guion (función `ideas`: plan Básico o superior). */
export async function ideaFromTemplateAction(templateId: string, businessId?: string | null): Promise<ActionResult> {
  const t = TEMPLATE_BY_ID.get(String(templateId));
  if (!t) return { ok: false, error: "Plantilla no encontrada" };
  const biz = uuid.nullish().safeParse(businessId ?? null);
  if (!biz.success) return { ok: false, error: "Datos no válidos" };
  const ent = await getEntitlements();
  if (!ent.can("ideas")) return { ok: false, error: "Las plantillas de guion están en el plan Básico.", upgrade: "ideas" };
  const { supabase, workspaceId, userId } = await getContext();
  const { data, error } = await supabase.from("content_ideas").insert({ workspace_id: workspaceId, user_id: userId, business_id: biz.data ?? null, ...ideaFromTemplate(t) }).select("id").single();
  if (error) { console.error("[ideas] plantilla", error.message); return { ok: false, error: "No se pudo crear la idea" }; }
  refresh();
  return { ok: true, id: data.id };
}

const MEDIA_OF: Record<IdeaFormat, "image" | "carousel" | "reel"> = { reel: "reel", video: "reel", directo: "reel", carrusel: "carousel", story: "image", post: "image" };

/**
 * «Pasar a borrador»: crea la publicación con la fecha elegida (12:00 si no hay hora) y el texto del guion,
 * y la idea pasa a «programado» (ya está en el calendario y llena el colchón).
 */
export async function ideaToDraft(input: { id: string; date: string; time?: string | null }): Promise<{ ok: true; postId: string } | { ok: false; error: string }> {
  const p = z.object({ id: uuid, date: z.string().refine(isValidISO, "Elige una fecha"), time: z.preprocess(empty, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullish()) }).safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Elige una fecha" };
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const { data: idea } = await supabase.from("content_ideas").select("id, title, notes, format, hook, body, cta, business_id, post_id").eq("id", p.data.id).eq("workspace_id", workspaceId).maybeSingle();
  if (!idea) return { ok: false, error: "Idea no encontrada" };
  const scheduled = zonedToUtc(p.data.date, p.data.time ?? "12:00", timezone).toISOString();
  if (idea.post_id) {
    // Ya tenía borrador: solo se mueve la fecha (si sigue en borrador).
    const { data: post } = await supabase.from("social_posts").select("id, status").eq("id", idea.post_id).eq("workspace_id", workspaceId).maybeSingle();
    if (post) {
      if (post.status === "borrador") await supabase.from("social_posts").update({ scheduled_at: scheduled }).eq("id", post.id).eq("workspace_id", workspaceId);
      await supabase.from("content_ideas").update({ status: "programado" }).eq("id", idea.id);
      refresh();
      return { ok: true, postId: post.id };
    }
  }
  const { data: post, error } = await supabase.from("social_posts").insert({
    workspace_id: workspaceId, user_id: userId, title: idea.title.slice(0, 120), caption: scriptToCaption(idea),
    media_kind: idea.format ? MEDIA_OF[idea.format as IdeaFormat] ?? "reel" : "reel", business_id: idea.business_id, scheduled_at: scheduled,
    notes: idea.notes?.slice(0, 5000) ?? null,
  }).select("id").single();
  if (error) { console.error("[ideas] borrador", error.message); return { ok: false, error: "No se pudo crear el borrador" }; }
  await supabase.from("content_ideas").update({ status: "programado", post_id: post.id }).eq("id", idea.id).eq("workspace_id", workspaceId);
  refresh();
  return { ok: true, postId: post.id };
}
