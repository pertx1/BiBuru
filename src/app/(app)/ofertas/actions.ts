"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { syncBillingSettings } from "@/lib/billing/plan-by-user";
import { getContext } from "@/lib/context";
import { createFeeCheckout, expireCheckoutSession } from "@/lib/billing/stripe";
import { applySchema, brandSchema, creatorSchema, decideSchema, offerSchema, uuidSchema } from "@/lib/marketplace/schema";
import { buildApplicantProfile, finishAcceptance, notifyApplicant, splitApplicantProfile } from "@/lib/marketplace/service";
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
  // La foto (lo que la marca ve para decidir) va sin enlaces; los enlaces, aparte (la marca los ve al aceptar y pagar).
  const { snapshot, links } = splitApplicantProfile(await buildApplicantProfile());
  const { data, error } = await supabase.from("brand_offer_applications")
    .insert({ offer_id: p.data.offerId, workspace_id: workspaceId, message: p.data.message, profile: snapshot as unknown as { [k: string]: Json } }).select("id").single();
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Ya te habías apuntado a esta oferta" };
    console.error("[ofertas] apuntarse:", error.message);
    return { ok: false, error: "Esta oferta ya no admite solicitudes" };
  }
  if (links.bio || links.kit) {
    const { error: e2 } = await supabase.from("brand_offer_application_links").insert({ application_id: data.id, bio: links.bio, kit: links.kit });
    if (e2) console.error("[ofertas] enlaces:", e2.message);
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

export type DecideResult = ActionResult | { ok: true; payUrl: string };

async function origin() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "localhost"}`;
}

/**
 * Abre el pago de la comisión (Stripe Checkout, pago único) de una solicitud «aceptada · pendiente de pago».
 * La lee con la sesión (RLS: solo la marca dueña de la oferta) y el importe sale de la base de datos, nunca del navegador.
 */
async function feeCheckout(appId: string): Promise<DecideResult> {
  const { supabase, userId, email } = await getContext();
  const { data: app } = await supabase.from("brand_offer_applications")
    .select("id, status, fee_cents, fee_status, fee_session_id, offer:brand_offers(id, title, user_id)").eq("id", appId).maybeSingle();
  const offer = app?.offer as unknown as { id: string; title: string; user_id: string } | null;
  if (!app || !offer || offer.user_id !== userId) return { ok: false, error: "Esta oferta no es tuya" };
  if (app.status !== "awaiting_payment" || app.fee_status !== "due" || !app.fee_cents) return { ok: false, error: "No hay ninguna comisión pendiente" };
  try {
    const admin = createAdminClient();
    if (app.fee_session_id) await expireCheckoutSession(app.fee_session_id);
    const s = await createFeeCheckout({ appId: app.id, offerId: offer.id, offerTitle: offer.title, userId, email, amountCents: app.fee_cents, origin: await origin() });
    await admin.from("brand_offer_applications").update({ fee_session_id: s.id }).eq("id", app.id).eq("fee_status", "due");
    return { ok: true, payUrl: s.url };
  } catch (e) {
    console.error("[ofertas] comisión:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo abrir el pago. Inténtalo de nuevo en un momento." };
  }
}

/**
 * La marca acepta o rechaza. Con la facturación encendida, aceptar deja la solicitud pendiente de la comisión de biburu
 * (10 %, mínimo 5 €) y devuelve la página de pago; la colaboración y el aviso al creador llegan cuando Stripe confirma el pago.
 * Sin facturación (o el dueño de la app), como siempre: colaboración en el espacio del creador y aviso push.
 */
export async function decideApplication(input: unknown): Promise<DecideResult> {
  const p = decideSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Solicitud no válida" };
  const { supabase } = await getContext();
  const admin = createAdminClient();
  // La función decide si hay comisión según `billing_settings`: que sepa si se cobra y quién es el dueño.
  await syncBillingSettings(admin);
  const { data: before } = await supabase.from("brand_offer_applications").select("fee_session_id, status").eq("id", p.data.appId).maybeSingle();
  const { data: status, error } = await supabase.rpc("marketplace_decide", { p_app: p.data.appId, p_accept: p.data.accept });
  if (error) {
    const key = Object.keys(DECIDE_ERRORS).find((k) => error.message.includes(k));
    if (!key) console.error("[ofertas] decidir:", error.message);
    return { ok: false, error: key ? DECIDE_ERRORS[key] : "No se pudo guardar" };
  }
  refresh();
  if (status === "awaiting_payment") return feeCheckout(p.data.appId);
  // Rechazar una pendiente de pago: la página de pago abierta deja de valer.
  if (!p.data.accept && before?.status === "awaiting_payment" && before.fee_session_id) await expireCheckoutSession(before.fee_session_id);
  // Lo que pasa después (colaboración y aviso) no deshace la decisión si falla.
  if (status === "accepted") await finishAcceptance(admin, p.data.appId);
  else if (status === "rejected" && before?.status !== "rejected") {
    try {
      const { data: app } = await admin.from("brand_offer_applications").select("id, user_id, offer:brand_offers(title, brand:brand_profiles(name))").eq("id", p.data.appId).single();
      const offer = app?.offer as unknown as { title: string; brand: { name: string } | null } | null;
      if (app && offer) await notifyApplicant(admin, app.user_id, app.id, "rejected", offer.title, offer.brand?.name ?? "La marca");
    } catch (e) {
      console.error("[ofertas] tras decidir:", e instanceof Error ? e.message : e);
    }
  }
  return { ok: true };
}

/** «Pagar comisión» de una solicitud ya aceptada que quedó pendiente de pago (p. ej. cerró la página de Stripe). */
export async function payMarketFee(appId: string): Promise<DecideResult> {
  if (!uuidSchema.safeParse(appId).success) return { ok: false, error: "Solicitud no válida" };
  return feeCheckout(appId);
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
