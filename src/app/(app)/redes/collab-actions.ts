"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import {
  ACTIVE_STATUSES, canAddActive, DEAL_NETWORKS, DEAL_STATUSES, DELIVERABLE_KINDS, deliverableMediaKind, deliverableTitle, isActive, nextStatus,
  PAYMENT_METHODS, remainingOf, type DealStatus,
} from "@/lib/collabs/status";
import { getContext } from "@/lib/context";
import { isValidISO, todayISO, zonedToUtc } from "@/lib/dates";
import { toCents } from "@/lib/money";
import type { ActionResult } from "@/lib/schemas";

const uuid = z.uuid();
const isoDate = z.string().refine(isValidISO, "Fecha no válida");
const empty = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const optText = (max: number) => z.preprocess(empty, z.string().trim().max(max).nullish());
const refresh = () => { revalidatePath("/redes"); revalidatePath("/calendario"); revalidatePath("/"); revalidatePath("/negocios", "layout"); };
/** Marcar «Cobrada» a mano apunta un cobro por lo que falte: así lo cobrado siempre suma como ingreso. */
async function settleRemainder(supabase: Awaited<ReturnType<typeof getContext>>["supabase"], ids: { workspaceId: string; userId: string; timezone: string }, dealId: string) {
  const { data: deal } = await supabase.from("brand_deals").select("amount_cents, paid_cents").eq("id", dealId).eq("workspace_id", ids.workspaceId).maybeSingle();
  const left = deal ? remainingOf({ amount_cents: Number(deal.amount_cents), paid_cents: Number(deal.paid_cents) }) : 0;
  if (left <= 0) return null;
  const { data } = await supabase.from("brand_deal_payments").insert({
    workspace_id: ids.workspaceId, user_id: ids.userId, deal_id: dealId, paid_on: todayISO(new Date(), ids.timezone), amount_cents: left, note: "Cobro completo",
  }).select("id").single();
  return data?.id ?? null;
}

const LIMIT_MSG = "Has llegado a las colaboraciones activas de tu plan. Cierra alguna (cobrada o perdida) o sube de plan.";

const dealSchema = z.object({
  id: uuid.optional(),
  brand: z.string().trim().min(1, "Pon el nombre de la marca").max(80),
  contactName: optText(80),
  contactEmail: z.preprocess(empty, z.email("Correo no válido").max(254).nullish()),
  contactInstagram: z.preprocess(empty, z.string().trim().max(31).regex(/^@?[A-Za-z0-9._]{1,30}$/, "Usuario de Instagram no válido").nullish()),
  contactPhone: z.preprocess(empty, z.string().trim().max(20).regex(/^\+?[\d\s().-]{6,20}$/, "Teléfono no válido").nullish()),
  amount: z.preprocess(empty, z.union([z.string(), z.number()]).nullish()),
  expectedPayDate: z.preprocess(empty, isoDate.nullish()),
  status: z.enum(DEAL_STATUSES),
  networks: z.array(z.enum(DEAL_NETWORKS)).max(4),
  businessId: z.preprocess(empty, uuid.nullish()),
  notes: optText(2000),
});
export type DealInput = z.input<typeof dealSchema>;

/** Crea o actualiza una colaboración. Las activas nuevas respetan el límite del plan (`activeCollabs`). */
export async function saveDeal(input: DealInput): Promise<ActionResult> {
  const p = dealSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Revisa los datos" };
  const d = p.data;
  const amount = d.amount == null ? 0 : toCents(d.amount);
  if (amount == null || amount < 0 || amount > 100_000_000) return { ok: false, error: "Importe no válido" };
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const row = {
    brand: d.brand, contact_name: d.contactName ?? null, contact_email: d.contactEmail ?? null, contact_instagram: d.contactInstagram?.replace(/^@/, "") ?? null,
    contact_phone: d.contactPhone ?? null, amount_cents: amount, expected_pay_date: d.expectedPayDate ?? null, status: d.status, networks: d.networks,
    business_id: d.businessId ?? null, notes: d.notes ?? null,
  };
  const { data: existing } = d.id ? await supabase.from("brand_deals").select("id, status").eq("id", d.id).eq("workspace_id", workspaceId).maybeSingle() : { data: null };
  // Límite del plan: solo al abrir una activa más (alta nueva, o reabrir una cobrada o perdida).
  if (isActive(d.status) && (!existing || !isActive(existing.status as DealStatus))) {
    const ent = await getEntitlements();
    const { count } = await supabase.from("brand_deals").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId).in("status", ACTIVE_STATUSES);
    if (!canAddActive(count ?? 0, ent.limits.activeCollabs)) return { ok: false, error: LIMIT_MSG };
  }
  if (existing) {
    const { error } = await supabase.from("brand_deals").update(row).eq("id", existing.id).eq("workspace_id", workspaceId);
    if (error) { console.error("[colaboraciones] guardar", error.message); return { ok: false, error: "No se pudo guardar" }; }
    if (d.status === "cobrada") await settleRemainder(supabase, { workspaceId, userId, timezone }, existing.id);
    refresh();
    return { ok: true, id: existing.id };
  }
  const { data, error } = await supabase.from("brand_deals").insert({ ...row, ...(d.id ? { id: d.id } : {}), workspace_id: workspaceId, user_id: userId }).select("id").single();
  if (error) { console.error("[colaboraciones] crear", error.message); return { ok: false, error: "No se pudo guardar" }; }
  if (d.status === "cobrada") await settleRemainder(supabase, { workspaceId, userId, timezone }, data.id);
  refresh();
  return { ok: true, id: data.id };
}

export async function deleteDeal(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const { supabase, workspaceId } = await getContext();
  const { error } = await supabase.from("brand_deals").delete().eq("id", id).eq("workspace_id", workspaceId);
  if (error) return { ok: false, error: "No se pudo borrar" };
  refresh();
  return { ok: true };
}

/**
 * Deslizar = avanzar un paso. Llegar a «Cobrada» apunta un cobro por lo que falte (así cuenta como ingreso);
 * devuelve el estado anterior y ese cobro para «Deshacer».
 */
export async function advanceDeal(id: string): Promise<{ ok: true; previous: DealStatus; status: DealStatus; paymentId: string | null } | { ok: false; error: string }> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const { data: deal } = await supabase.from("brand_deals").select("id, status, amount_cents, paid_cents").eq("id", id).eq("workspace_id", workspaceId).maybeSingle();
  if (!deal) return { ok: false, error: "Colaboración no encontrada" };
  const previous = deal.status as DealStatus;
  const next = nextStatus(previous);
  if (!next) return { ok: false, error: "Ya está cerrada" };
  const paymentId = next === "cobrada" ? await settleRemainder(supabase, { workspaceId, userId, timezone }, id) : null;
  const { error } = await supabase.from("brand_deals").update({ status: next }).eq("id", id).eq("workspace_id", workspaceId);
  if (error) return { ok: false, error: "No se pudo cambiar el estado" };
  refresh();
  return { ok: true, previous, status: next, paymentId };
}

/** Cambia el estado (selector del detalle o «Deshacer»; con `dropPaymentId` quita el cobro automático). */
export async function setDealStatus(id: string, status: DealStatus, dropPaymentId?: string | null): Promise<ActionResult> {
  const p = z.object({ id: uuid, status: z.enum(DEAL_STATUSES), drop: uuid.nullish() }).safeParse({ id, status, drop: dropPaymentId });
  if (!p.success) return { ok: false, error: "Datos no válidos" };
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const { data: deal } = await supabase.from("brand_deals").select("status").eq("id", id).eq("workspace_id", workspaceId).maybeSingle();
  if (!deal) return { ok: false, error: "Colaboración no encontrada" };
  if (isActive(status) && !isActive(deal.status as DealStatus)) {
    const ent = await getEntitlements();
    const { count } = await supabase.from("brand_deals").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId).in("status", ACTIVE_STATUSES);
    if (!canAddActive(count ?? 0, ent.limits.activeCollabs)) return { ok: false, error: LIMIT_MSG };
  }
  if (p.data.drop) await supabase.from("brand_deal_payments").delete().eq("id", p.data.drop).eq("deal_id", id).eq("workspace_id", workspaceId);
  if (status === "cobrada" && !p.data.drop) await settleRemainder(supabase, { workspaceId, userId, timezone }, id);
  const { error } = await supabase.from("brand_deals").update({ status }).eq("id", id).eq("workspace_id", workspaceId);
  if (error) return { ok: false, error: "No se pudo cambiar el estado" };
  refresh();
  return { ok: true };
}

/** Entregable nuevo: crea su borrador en Contenido con la fecha (a las 12:00), así llena el colchón y sale en el calendario. */
export async function addDeliverable(input: { dealId: string; kind: string; dueOn?: string | null }): Promise<ActionResult> {
  const p = z.object({ dealId: uuid, kind: z.enum(DELIVERABLE_KINDS), dueOn: z.preprocess(empty, isoDate.nullish()) }).safeParse(input);
  if (!p.success) return { ok: false, error: "Revisa el entregable" };
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const { data: deal } = await supabase.from("brand_deals").select("id, brand, business_id").eq("id", p.data.dealId).eq("workspace_id", workspaceId).maybeSingle();
  if (!deal) return { ok: false, error: "Colaboración no encontrada" };
  const { count } = await supabase.from("brand_deal_deliverables").select("id", { count: "exact", head: true }).eq("deal_id", deal.id);
  if ((count ?? 0) >= 30) return { ok: false, error: "Como mucho 30 entregables por colaboración" };
  const { data: post, error: postErr } = await supabase.from("social_posts").insert({
    workspace_id: workspaceId, user_id: userId, title: deliverableTitle(deal.brand, p.data.kind), media_kind: deliverableMediaKind(p.data.kind),
    business_id: deal.business_id, notes: `Colaboración con ${deal.brand}.`,
    ...(p.data.dueOn ? { scheduled_at: zonedToUtc(p.data.dueOn, "12:00", timezone).toISOString() } : {}),
  }).select("id").single();
  if (postErr) { console.error("[colaboraciones] borrador", postErr.message); return { ok: false, error: "No se pudo crear el borrador" }; }
  const { data, error } = await supabase.from("brand_deal_deliverables")
    .insert({ workspace_id: workspaceId, user_id: userId, deal_id: deal.id, kind: p.data.kind, due_on: p.data.dueOn ?? null, post_id: post.id }).select("id").single();
  if (error) { console.error("[colaboraciones] entregable", error.message); return { ok: false, error: "No se pudo guardar" }; }
  refresh();
  return { ok: true, id: data.id };
}

export async function setDeliverableDone(id: string, done: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const { supabase, workspaceId } = await getContext();
  const { error } = await supabase.from("brand_deal_deliverables").update({ status: done ? "hecho" : "pendiente" }).eq("id", id).eq("workspace_id", workspaceId);
  if (error) return { ok: false, error: "No se pudo guardar" };
  refresh();
  return { ok: true };
}

/** Quita el entregable. Su borrador se borra solo si sigue en borrador (lo programado o publicado se queda). */
export async function deleteDeliverable(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const { supabase, workspaceId } = await getContext();
  const { data: d } = await supabase.from("brand_deal_deliverables").select("id, post_id").eq("id", id).eq("workspace_id", workspaceId).maybeSingle();
  if (!d) return { ok: false, error: "No encontrado" };
  const { error } = await supabase.from("brand_deal_deliverables").delete().eq("id", id).eq("workspace_id", workspaceId);
  if (error) return { ok: false, error: "No se pudo borrar" };
  if (d.post_id) {
    const { count } = await supabase.from("social_post_files").select("id", { count: "exact", head: true }).eq("post_id", d.post_id);
    if (!count) await supabase.from("social_posts").delete().eq("id", d.post_id).eq("workspace_id", workspaceId).eq("status", "borrador");
  }
  refresh();
  return { ok: true };
}

const paymentSchema = z.object({
  dealId: uuid, amount: z.union([z.string(), z.number()]), paidOn: isoDate, method: z.enum(PAYMENT_METHODS), note: optText(300),
});

/** Cobro (parcial o total). Cuenta como ingreso del negocio de la colaboración (trigger → `incomes`). */
export async function addDealPayment(input: z.input<typeof paymentSchema>): Promise<ActionResult> {
  const p = paymentSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Revisa el cobro" };
  const cents = toCents(p.data.amount);
  if (!cents || cents <= 0 || cents > 100_000_000) return { ok: false, error: "Importe no válido" };
  const { supabase, workspaceId, userId } = await getContext();
  const { data: deal } = await supabase.from("brand_deals").select("id").eq("id", p.data.dealId).eq("workspace_id", workspaceId).maybeSingle();
  if (!deal) return { ok: false, error: "Colaboración no encontrada" };
  const { data, error } = await supabase.from("brand_deal_payments").insert({
    workspace_id: workspaceId, user_id: userId, deal_id: deal.id, amount_cents: cents, paid_on: p.data.paidOn, method: p.data.method, note: p.data.note ?? null,
  }).select("id").single();
  if (error) { console.error("[colaboraciones] cobro", error.message); return { ok: false, error: "No se pudo apuntar el cobro" }; }
  refresh();
  return { ok: true, id: data.id };
}

export async function deleteDealPayment(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const { supabase, workspaceId } = await getContext();
  const { error } = await supabase.from("brand_deal_payments").delete().eq("id", id).eq("workspace_id", workspaceId);
  if (error) return { ok: false, error: "No se pudo borrar" };
  refresh();
  return { ok: true };
}

/** «Recordar pago» a la marca: apunta cuándo (para «Recordado hace N días»). */
export async function markDealReminded(id: string): Promise<{ ok: true; at: string } | { ok: false; error: string }> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const { supabase, workspaceId } = await getContext();
  const at = new Date().toISOString();
  const { error } = await supabase.from("brand_deals").update({ last_reminder_at: at }).eq("id", id).eq("workspace_id", workspaceId);
  if (error) return { ok: false, error: "No se pudo guardar" };
  refresh();
  return { ok: true, at };
}
