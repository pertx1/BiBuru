import "server-only";
import { cache } from "react";
import { can, type PlanId } from "@/lib/billing/plans";
import { getContext } from "@/lib/context";
import { planForUserId as billingPlanForUserId } from "@/lib/billing/plan-by-user";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { parsePublicBio, type PublicBio } from "./kit";

/**
 * Plan de OTRA cuenta (la dueña de una página pública), sin su sesión: la lectura real de facturación
 * (`planForUserId` de billing; sin Stripe = sin límites). Si la base de datos falla, Gratis (activa, con la marca).
 */
export async function planForUserId(admin: AdminClient, userId: string): Promise<PlanId> {
  try { return await billingPlanForUserId(admin, userId); }
  catch (e) { console.error("[bio] plan:", e instanceof Error ? e.message : e); return "free"; }
}

/** `branded`: marca «Hecho con biburu» (plan Gratis). Con un plan de pago (bioPro) se quita. */
export type PublicBioView = { bio: PublicBio; active: boolean; kitActive: boolean; branded: boolean };

/**
 * Página pública: datos por `bio_public` (solo publicadas, sin ids de persona) y si está ACTIVA según el plan de su dueña
 * (linkInBio: también en Gratis, con la marca «Hecho con biburu»; sin ella con bioPro; el media kit para compartir, mediaKit).
 * Sin clave de servicio no se puede comprobar el plan: se trata como Gratis (activa y con la marca).
 */
export const loadPublicBio = cache(async (slug: string): Promise<PublicBioView | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("bio_public", { p_slug: slug });
  if (error) { console.error("[bio] pública:", error.message); return null; }
  const bio = parsePublicBio(data);
  if (!bio) return null;
  let plan: PlanId = "free";
  try {
    const admin = createAdminClient();
    const { data: row } = await admin.from("bio_pages").select("user_id").eq("slug", bio.slug).maybeSingle();
    if (row) plan = await planForUserId(admin, row.user_id);
  } catch (e) {
    console.error("[bio] plan:", e instanceof Error ? e.message : e);
  }
  return { bio, active: can(plan, "linkInBio"), kitActive: can(plan, "mediaKit") && !!bio.kit, branded: !can(plan, "bioPro") };
});

/** Mi página (editor) con sus botones, clics de 30 días y consultas. */
export async function loadMyBio() {
  const { supabase, userId, workspaceId, displayName } = await getContext();
  const { data: page } = await supabase.from("bio_pages").select("*").eq("user_id", userId).maybeSingle();
  if (!page) return { page: null, links: [], clicks: {}, inquiries: [], displayName, workspaceId } as const;
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const [{ data: links }, { data: clicks }, { data: inquiries }] = await Promise.all([
    supabase.from("bio_links").select("*").eq("page_id", page.id).order("position").order("created_at"),
    supabase.from("bio_clicks").select("link_id, clicks").gte("day", since),
    supabase.from("bio_inquiries").select("id, name, email, company, message, budget, status, created_at").eq("page_id", page.id).neq("status", "archived").order("created_at", { ascending: false }).limit(50),
  ]);
  const byLink: Record<string, number> = {};
  for (const c of clicks ?? []) byLink[c.link_id] = (byLink[c.link_id] ?? 0) + c.clicks;
  return { page, links: links ?? [], clicks: byLink, inquiries: inquiries ?? [], displayName, workspaceId } as const;
}
