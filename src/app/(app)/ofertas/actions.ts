"use server";

import { revalidatePath } from "next/cache";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { syncBillingSettings } from "@/lib/billing/plan-by-user";
import { getContext } from "@/lib/context";
import { createDealFrom } from "@/lib/marketplace/deals-bridge";
import { applySchema, brandSchema, creatorSchema, decideSchema, offerSchema, uuidSchema } from "@/lib/marketplace/schema";
import { buildApplicantProfile, notifyApplicant } from "@/lib/marketplace/service";
import { isOwner } from "@/lib/owner-server";
import type { ActionResult } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

/** Acciones del marketplace. Toda entrada pasa por Zod; RLS y las funciones de la migración deciden quién puede qué. */

const firstError = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "Revisa los datos";

function refresh() {
  revalidatePath("/ofertas", "layout");
}

/** «Soy una marca»: crea o actualiza mi perfil de marca (queda «En revisión» hasta que el dueño lo apruebe). */
export async function saveBrand(input: unknown): Promise<ActionResult> {
  const p = brandSchema.safeParse(input);
  if (!p.success) return { ok: false, error: firstError(p.error) };
  const { supabase, userId, workspaceId } = await getContext();
  const { data: existing } = await supabase.from("brand_profiles").select("id").eq("user_id", userId).maybeSingle();
  const { data, error } = existing
    ? await supabase.from("brand_profiles").update(p.data).eq("id", existing.id).select("id").single()
    : await supabase.from("brand_profiles").insert({ ...p.data, workspace_id: workspaceId }).select("id").single();
  if (error) { console.error("[ofertas] marca:", error.message); return { ok: false, error: "No se pudo guardar la marca" }; }
  refresh();
  return { ok: true, id: data.id };
}

/** Crea o edita una oferta de mi marca. Publicar es gratis en la v1 (listing_fee_cents queda null). */
export async function saveOffer(input: unknown, id?: string): Promise<ActionResult> {
  const p = offerSchema.safeParse(input);
  if (!p.success) return { ok: false, error: firstError(p.error) };
  if (id && !uuidSchema.safeParse(id).success) return { ok: false, error: "Oferta no válida" };
  const { supabase, userId } = await getContext();
  const { data: brand } = await supabase.from("brand_profiles").select("id").eq("user_id", userId).maybeSingle();
  if (!brand) return { ok: false, error: "Primero crea tu perfil de marca" };
  const row = { ...p.data, min_followers: p.data.min_followers as { [k: string]: Json } };
  const { data, error } = id
    ? await supabase.from("brand_offers").update(row).eq("id", id).eq("user_id", userId).select("id").single()
    : await supabase.from("brand_offers").insert({ ...row, brand_id: brand.id }).select("id").single();
  if (error) { console.error("[ofertas] oferta:", error.message); return { ok: false, error: "No se pudo guardar la oferta" }; }
  refresh();
  return { ok: true, id: data.id };
}

export async function setOfferStatus(id: string, status: "open" | "closed" | "draft"): Promise<ActionResult> {
  if (!uuidSchema.safeParse(id).success || !["open", "closed", "draft"].includes(status)) return { ok: false, error: "Oferta no válida" };
  const { supabase, userId } = await getContext();
  const { error, count } = await supabase.from("brand_offers").update({ status }, { count: "exact" }).eq("id", id).eq("user_id", userId);
  if (error || !count) return { ok: false, error: "No se pudo cambiar" };
  refresh();
  return { ok: true };
}

export async function deleteOffer(id: string): Promise<ActionResult> {
  if (!uuidSchema.safeParse(id).success) return { ok: false, error: "Oferta no válida" };
  const { supabase, userId } = await getContext();
  const { error } = await supabase.from("brand_offers").delete().eq("id", id).eq("user_id", userId);
  if (error) return { ok: false, error: "No se pudo borrar" };
  refresh();
  return { ok: true };
}

/** Ficha del creador (nichos, zona, seguidores que declara). */
export async function saveCreatorProfile(input: unknown): Promise<ActionResult> {
  const p = creatorSchema.safeParse(input);
  if (!p.success) return { ok: false, error: firstError(p.error) };
  const { supabase, userId, workspaceId } = await getContext();
  const row = { ...p.data, declared: p.data.declared as { [k: string]: Json } };
  const { data: existing } = await supabase.from("creator_profiles").select("id").eq("user_id", userId).maybeSingle();
  const { error } = existing
    ? await supabase.from("creator_profiles").update(row).eq("id", existing.id)
    : await supabase.from("creator_profiles").insert({ ...row, workspace_id: workspaceId });
  if (error) { console.error("[ofertas] ficha:", error.message); return { ok: false, error: "No se pudo guardar tu ficha" }; }
  refresh();
  return { ok: true };
}

/** Apuntarse a una oferta: función de pago (marketplace, Pro). La foto del perfil la hace el servidor. */
export async function applyToOffer(input: unknown): Promise<ActionResult> {
  const p = applySchema.safeParse(input);
  if (!p.success) return { ok: false, error: firstError(p.error) };
  const ent = await getEntitlements();
  if (!ent.can("marketplace")) return { ok: false, error: "Apuntarte a ofertas va con el plan Pro o superior", upgrade: "marketplace" };
  // La política de la tabla también comprueba el plan (`billing_plan_of`): que sepa si se cobra y quién es el dueño.
  await syncBillingSettings(createAdminClient());
  const { supabase, workspaceId } = await getContext();
  const profile = await buildApplicantProfile();
  const { data, error } = await supabase.from("brand_offer_applications")
    .insert({ offer_id: p.data.offerId, workspace_id: workspaceId, message: p.data.message, profile: profile as unknown as { [k: string]: Json } }).select("id").single();
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Ya te habías apuntado a esta oferta" };
    console.error("[ofertas] apuntarse:", error.message);
    return { ok: false, error: "Esta oferta ya no admite solicitudes" };
  }
  refresh();
  return { ok: true, id: data.id };
}

export async function withdrawApplication(appId: string): Promise<ActionResult> {
  if (!uuidSchema.safeParse(appId).success) return { ok: false, error: "Solicitud no válida" };
  const { supabase } = await getContext();
  const { data, error } = await supabase.rpc("marketplace_withdraw", { p_app: appId });
  if (error || !data) return { ok: false, error: "Ya no se puede retirar" };
  refresh();
  return { ok: true };
}

const DECIDE_ERRORS: Record<string, string> = {
  no_slots: "Ya no quedan plazas: amplía las plazas de la oferta para aceptar a más gente",
  already_decided: "Esta solicitud ya estaba decidida",
  forbidden: "Esta oferta no es tuya",
};

/** La marca acepta o rechaza. Al aceptar, colaboración en el espacio del creador (brand_deals) y aviso push. */
export async function decideApplication(input: unknown): Promise<ActionResult> {
  const p = decideSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Solicitud no válida" };
  const { supabase } = await getContext();
  const { error } = await supabase.rpc("marketplace_decide", { p_app: p.data.appId, p_accept: p.data.accept });
  if (error) {
    const key = Object.keys(DECIDE_ERRORS).find((k) => error.message.includes(k));
    if (!key) console.error("[ofertas] decidir:", error.message);
    return { ok: false, error: key ? DECIDE_ERRORS[key] : "No se pudo guardar" };
  }
  // Lo que pasa después (colaboración y aviso) no deshace la decisión si falla.
  try {
    const admin = createAdminClient();
    const { data: app } = await admin.from("brand_offer_applications")
      .select("id, user_id, workspace_id, message, status, deal_ref, offer:brand_offers(title, pay_cents, product_note, brand:brand_profiles(name, contact_email))")
      .eq("id", p.data.appId).single();
    const offer = app?.offer as unknown as { title: string; pay_cents: number | null; product_note: string | null; brand: { name: string; contact_email: string | null } | null } | null;
    if (app && offer) {
      const brandName = offer.brand?.name ?? "La marca";
      if (p.data.accept && !app.deal_ref) {
        const ref = await createDealFrom(admin, {
          source: "marketplace", workspaceId: app.workspace_id, userId: app.user_id, stage: "accepted", brandName, title: offer.title,
          amountCents: offer.pay_cents, productNote: offer.product_note, contactEmail: offer.brand?.contact_email ?? null, notes: app.message,
          ref: `brand_offer_applications:${app.id}`,
        });
        if (ref) await admin.from("brand_offer_applications").update({ deal_ref: ref }).eq("id", app.id);
      }
      await notifyApplicant(admin, app.user_id, app.id, p.data.accept ? "accepted" : "rejected", offer.title, brandName);
    }
  } catch (e) {
    console.error("[ofertas] tras decidir:", e instanceof Error ? e.message : e);
  }
  refresh();
  return { ok: true };
}

/** Moderación (solo el dueño de la app): aprobar o rechazar una marca. */
export async function moderateBrand(input: { brandId: string; approve: boolean; note?: string }): Promise<ActionResult> {
  if (!(await isOwner())) return { ok: false, error: "Solo el dueño de la app puede moderar marcas" };
  if (!uuidSchema.safeParse(input.brandId).success || typeof input.approve !== "boolean") return { ok: false, error: "Marca no válida" };
  const note = typeof input.note === "string" ? input.note.trim().slice(0, 300) || null : null;
  const { error } = await createAdminClient().rpc("marketplace_moderate_brand", { p_brand: input.brandId, p_approve: input.approve, p_note: note ?? undefined });
  if (error) { console.error("[ofertas] moderar:", error.message); return { ok: false, error: "No se pudo guardar" }; }
  refresh();
  return { ok: true };
}
