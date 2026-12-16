import "server-only";
import { getContext } from "@/lib/context";
import { KINDS } from "@/lib/onboarding/catalog";
import type { Attribution } from "@/lib/attribution/links";
import type { TemplateFamily } from "@/lib/ideas/templates";

/** Lecturas de Crear: colaboraciones, ideas y atribución. Todas filtran por el espacio (y la RLS lo vuelve a comprobar). */

const DEAL_COLS = "id, business_id, brand, contact_name, contact_email, contact_instagram, contact_phone, amount_cents, currency, expected_pay_date, status, networks, notes, paid_cents, due_cents, last_reminder_at, status_changed_at, created_at, updated_at";

export async function listDeals(businessId?: string | null) {
  const { supabase, workspaceId } = await getContext();
  let q = supabase.from("brand_deals")
    .select(`${DEAL_COLS}, brand_deal_deliverables(id, kind, due_on, status, post_id, created_at, social_posts(id, status, scheduled_at)), brand_deal_payments(id, paid_on, amount_cents, method, note, created_at)`)
    .eq("workspace_id", workspaceId).order("updated_at", { ascending: false }).limit(500);
  if (businessId) q = q.eq("business_id", businessId);
  const { data, error } = await q;
  if (error) throw new Error(`colaboraciones: ${error.message}`);
  return (data ?? []).map((d) => ({
    ...d, amount_cents: Number(d.amount_cents), paid_cents: Number(d.paid_cents), due_cents: Number(d.due_cents ?? 0),
    brand_deal_deliverables: [...d.brand_deal_deliverables].sort((a, b) => (a.due_on ?? "9").localeCompare(b.due_on ?? "9") || a.created_at.localeCompare(b.created_at)),
    brand_deal_payments: [...d.brand_deal_payments].map((p) => ({ ...p, amount_cents: Number(p.amount_cents) })).sort((a, b) => b.paid_on.localeCompare(a.paid_on)),
  }));
}
export type DealView = Awaited<ReturnType<typeof listDeals>>[number];

/** Solo lo que deben las marcas (para el widget y «Me deben las marcas»). */
export async function listDueDeals(businessId?: string | null) {
  const { supabase, workspaceId } = await getContext();
  let q = supabase.from("brand_deals")
    .select("id, brand, contact_name, contact_email, contact_instagram, contact_phone, amount_cents, paid_cents, due_cents, status, expected_pay_date, last_reminder_at, business_id, brand_deal_deliverables(kind)")
    .eq("workspace_id", workspaceId).gt("due_cents", 0).limit(200);
  if (businessId) q = q.eq("business_id", businessId);
  const { data } = await q;
  return (data ?? []).map((d) => ({ ...d, amount_cents: Number(d.amount_cents), paid_cents: Number(d.paid_cents), due_cents: Number(d.due_cents ?? 0) }));
}

export async function countActiveDeals(): Promise<number> {
  const { supabase, workspaceId } = await getContext();
  const { count } = await supabase.from("brand_deals").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId)
    .in("status", ["propuesta", "aceptada", "entregada", "facturada"]);
  return count ?? 0;
}

export async function listIdeas(businessId?: string | null) {
  const { supabase, workspaceId } = await getContext();
  let q = supabase.from("content_ideas")
    .select("id, business_id, title, notes, network, format, tags, status, hook, body, cta, template_id, deal_id, post_id, created_at, updated_at")
    .eq("workspace_id", workspaceId).order("updated_at", { ascending: false }).limit(1000);
  if (businessId) q = q.eq("business_id", businessId);
  const { data, error } = await q;
  if (error) throw new Error(`ideas: ${error.message}`);
  return data ?? [];
}
export type IdeaView = Awaited<ReturnType<typeof listIdeas>>[number];

export async function countIdeas(): Promise<number> {
  const { supabase, workspaceId } = await getContext();
  const { count } = await supabase.from("content_ideas").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId);
  return count ?? 0;
}

/** Familia de plantillas: la del negocio elegido o la del primero que tenga tipo; null = todas. */
export function familyOf(businesses: { id: string; kind?: string | null; is_general?: boolean | null }[], businessId?: string | null): TemplateFamily | null {
  const pick = businessId ? businesses.find((b) => b.id === businessId) : businesses.find((b) => !b.is_general && b.kind);
  const kind = KINDS.find((k) => k.id === pick?.kind);
  return kind?.family ?? null;
}

/** Pedidos y euros que trajo cada publicación (todas las fechas). */
export async function loadAttribution(): Promise<Record<string, Attribution>> {
  const { supabase, workspaceId } = await getContext();
  const { data, error } = await supabase.rpc("post_attribution", { ws: workspaceId });
  if (error) { console.error("[atribución]", error.message); return {}; }
  return Object.fromEntries((data ?? []).map((r) => [r.post_id, { orders: Number(r.orders_count), cents: Number(r.revenue_cents) }]));
}

export type TrackingLinkView = { id: string; post_id: string; code: string; dest_kind: string; dest_value: string; clicks: number; last_click_at: string | null };
export async function loadTrackingLinks(): Promise<Record<string, TrackingLinkView>> {
  const { supabase, workspaceId } = await getContext();
  const { data } = await supabase.from("tracking_links").select("id, post_id, code, dest_kind, dest_value, clicks, last_click_at").eq("workspace_id", workspaceId).limit(1000);
  return Object.fromEntries((data ?? []).map((l) => [l.post_id, { ...l, clicks: Number(l.clicks) }]));
}

/** Último destino usado (para rellenar el siguiente enlace sin volver a escribirlo). */
export async function lastLinkDestination(): Promise<{ kind: string; value: string } | null> {
  const { supabase, workspaceId } = await getContext();
  const { data } = await supabase.from("tracking_links").select("dest_kind, dest_value").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return data ? { kind: data.dest_kind, value: data.dest_value } : null;
}

/** Publicaciones para «¿De qué publicación vino?» del pedido: las de los últimos 90 días y las próximas, con su código. */
export async function sourcePostOptions(businessId?: string | null, keepId?: string | null) {
  const { supabase, workspaceId } = await getContext();
  const since = new Date(Date.now() - 90 * 86400_000).toISOString();
  const [{ data: posts }, { data: links }] = await Promise.all([
    supabase.from("social_posts").select("id, title, caption, scheduled_at, status, business_id").eq("workspace_id", workspaceId)
      .or(`scheduled_at.gte.${since},created_at.gte.${since}`).order("scheduled_at", { ascending: false, nullsFirst: false }).limit(80),
    supabase.from("tracking_links").select("post_id, code").eq("workspace_id", workspaceId).limit(1000),
  ]);
  const codes = new Map((links ?? []).map((l) => [l.post_id, l.code]));
  let list = (posts ?? []).filter((p) => !businessId || !p.business_id || p.business_id === businessId);
  if (keepId && !list.some((p) => p.id === keepId)) {
    const { data: kept } = await supabase.from("social_posts").select("id, title, caption, scheduled_at, status, business_id").eq("workspace_id", workspaceId).eq("id", keepId).maybeSingle();
    if (kept) list = [kept, ...list];
  }
  return list.map((p) => ({ id: p.id, title: p.title || p.caption.slice(0, 50) || "Publicación sin texto", scheduled_at: p.scheduled_at, code: codes.get(p.id) ?? null }));
}
export type SourcePostOption = Awaited<ReturnType<typeof sourcePostOptions>>[number];
