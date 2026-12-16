import "server-only";
import { getContext } from "@/lib/context";
import { webPushSender } from "@/lib/notifications/push";
import type { AdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { NETWORKS, type AppStatus, type Network } from "./catalog";
import { createDealFrom } from "./deals-bridge";
import { checkRequirements, mergeFollowers, type CreatorFacts, type Followers, type RequirementCheck } from "./requirements";

/** Lecturas del marketplace con la sesión (RLS decide qué se ve: ver la migración 20261217000300). */

export type BrandRow = Database["public"]["Tables"]["brand_profiles"]["Row"];
export type OfferRow = Database["public"]["Tables"]["brand_offers"]["Row"];
export type ApplicationRow = Database["public"]["Tables"]["brand_offer_applications"]["Row"];

export type BoardOffer = OfferRow & {
  brand: { name: string; website: string | null; instagram: string | null } | null;
  accepted: number; applied: number;
  mine: { id: string; status: AppStatus } | null;
  check: RequirementCheck;
};

export type CreatorProfile = { country: string | null; city: string | null; niches: string[]; declared: Followers; about: string | null; exists: boolean };

/** Mi perfil de marca (o null). */
export async function getMyBrand(): Promise<BrandRow | null> {
  const { supabase, userId } = await getContext();
  const { data } = await supabase.from("brand_profiles").select("*").eq("user_id", userId).maybeSingle();
  return data;
}

/** Seguidores de las cuentas conectadas del espacio: última foto de cada cuenta; por red, la cuenta con más. */
export async function syncedFollowers(): Promise<Followers> {
  const { supabase, workspaceId } = await getContext();
  const { data: accs } = await supabase.from("social_accounts").select("id, platform").eq("workspace_id", workspaceId);
  const out: Followers = {};
  if (!accs?.length) return out;
  const { data: days } = await supabase.from("social_daily").select("account_id, day, followers").eq("workspace_id", workspaceId)
    .not("followers", "is", null).order("day", { ascending: false }).limit(Math.min(200, accs.length * 40));
  const latest = new Map<string, number>();
  for (const d of days ?? []) if (!latest.has(d.account_id) && d.followers != null) latest.set(d.account_id, d.followers);
  for (const a of accs) {
    const n = latest.get(a.id);
    const net = a.platform as Network;
    if (n != null && (NETWORKS as readonly string[]).includes(net)) out[net] = Math.max(out[net] ?? 0, n);
  }
  return out;
}

export async function getCreatorProfile(): Promise<CreatorProfile> {
  const { supabase, userId } = await getContext();
  const { data } = await supabase.from("creator_profiles").select("country, city, niches, declared, about").eq("user_id", userId).maybeSingle();
  const declared: Followers = {};
  const raw = (data?.declared ?? {}) as Record<string, unknown>;
  for (const n of NETWORKS) if (typeof raw[n] === "number") declared[n] = raw[n] as number;
  return { country: data?.country ?? null, city: data?.city ?? null, niches: data?.niches ?? [], declared, about: data?.about ?? null, exists: !!data };
}

/** Lo que se compara con los requisitos de cada oferta. */
export async function getCreatorFacts(): Promise<CreatorFacts & { profile: CreatorProfile; displayName: string | null }> {
  const { supabase, userId, displayName } = await getContext();
  const [profile, synced, { data: p }] = await Promise.all([
    getCreatorProfile(), syncedFollowers(),
    supabase.from("profiles").select("age_range").eq("user_id", userId).maybeSingle(),
  ]);
  const merged = mergeFollowers(synced, profile.declared);
  return { ...merged, country: profile.country, city: profile.city, niches: profile.niches, ageRange: p?.age_range ?? null, profile, displayName };
}

export type BoardFilters = { red?: string; tipo?: string; pago?: string; cumplo?: boolean };

/** Tablón: ofertas abiertas visibles (las de marcas aprobadas), con plazas, mi solicitud y si cumplo. */
export async function listBoard(f: BoardFilters = {}): Promise<{ offers: BoardOffer[]; facts: Awaited<ReturnType<typeof getCreatorFacts>> }> {
  const { supabase, userId } = await getContext();
  const today = new Date().toISOString().slice(0, 10);
  let query = supabase.from("brand_offers").select("*, brand:brand_profiles(name, website, instagram)")
    .eq("status", "open").neq("user_id", userId).or(`deadline.is.null,deadline.gte.${today}`).order("created_at", { ascending: false }).limit(100);
  if (f.red && (NETWORKS as readonly string[]).includes(f.red)) query = query.contains("networks", [f.red]);
  if (f.tipo === "post" || f.tipo === "ugc") query = query.eq("kind", f.tipo);
  if (f.pago === "dinero") query = query.in("pay_type", ["fixed", "both"]);
  if (f.pago === "producto") query = query.in("pay_type", ["product", "both"]);
  const [{ data: rows }, facts] = await Promise.all([query, getCreatorFacts()]);
  const offers = (rows ?? []) as unknown as (OfferRow & { brand: BoardOffer["brand"] })[];
  const ids = offers.map((o) => o.id);
  const [{ data: counts }, { data: apps }] = ids.length
    ? await Promise.all([
      supabase.rpc("marketplace_offer_counts", { p_offers: ids }),
      supabase.from("brand_offer_applications").select("id, offer_id, status").eq("user_id", userId).in("offer_id", ids),
    ])
    : [{ data: [] }, { data: [] }];
  const byCount = new Map((counts ?? []).map((c) => [c.offer_id, c]));
  const byApp = new Map((apps ?? []).map((a) => [a.offer_id, { id: a.id, status: a.status as AppStatus }]));
  let list: BoardOffer[] = offers.map((o) => ({
    ...o, accepted: byCount.get(o.id)?.accepted ?? 0, applied: byCount.get(o.id)?.applied ?? 0, mine: byApp.get(o.id) ?? null,
    check: checkRequirements({ ...o, min_followers: o.min_followers as Record<string, unknown> }, facts),
  }));
  if (f.cumplo) list = list.filter((o) => o.check.ok);
  return { offers: list, facts };
}

/** Una oferta (visible para quien llama) con su marca. */
export async function getOffer(id: string) {
  const { supabase } = await getContext();
  const { data } = await supabase.from("brand_offers").select("*, brand:brand_profiles(name, website, instagram, about, status)").eq("id", id).maybeSingle();
  return data as (OfferRow & { brand: { name: string; website: string | null; instagram: string | null; about: string | null; status: string } | null }) | null;
}

/** Mis solicitudes (como creador), con su oferta. */
export async function myApplications() {
  const { supabase, userId } = await getContext();
  const { data } = await supabase.from("brand_offer_applications")
    .select("id, status, message, created_at, decided_at, offer:brand_offers(id, title, kind, pay_type, pay_cents, product_note, brand:brand_profiles(name))")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(200);
  return (data ?? []) as unknown as {
    id: string; status: AppStatus; message: string; created_at: string; decided_at: string | null;
    offer: { id: string; title: string; kind: string; pay_type: string; pay_cents: number | null; product_note: string | null; brand: { name: string } | null } | null;
  }[];
}

/** Ofertas de mi marca con cuántas solicitudes pendientes tiene cada una. */
export async function myOffers() {
  const { supabase, userId } = await getContext();
  const { data: offers } = await supabase.from("brand_offers").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200);
  const ids = (offers ?? []).map((o) => o.id);
  const { data: apps } = ids.length ? await supabase.from("brand_offer_applications").select("offer_id, status").in("offer_id", ids) : { data: [] };
  const count = (id: string, s: string) => (apps ?? []).filter((a) => a.offer_id === id && a.status === s).length;
  return (offers ?? []).map((o) => ({ ...o, pending: count(o.id, "pending"), accepted: count(o.id, "accepted") }));
}

/**
 * Solicitudes de una oferta de mi marca, con sus enlaces (link in bio, media kit) SOLO si RLS deja verlos:
 * con la solicitud aceptada y pagada, o con la facturación apagada (migración 20261217001201).
 */
export async function offerApplications(offerId: string) {
  const { supabase } = await getContext();
  const { data } = await supabase.from("brand_offer_applications").select("id, status, message, profile, created_at, decided_at, fee_cents, fee_status").eq("offer_id", offerId)
    .neq("status", "withdrawn").order("created_at", { ascending: true }).limit(500);
  const apps = data ?? [];
  const { data: links } = apps.length
    ? await supabase.from("brand_offer_application_links").select("application_id, bio, kit").in("application_id", apps.map((a) => a.id))
    : { data: [] };
  const byApp = new Map((links ?? []).map((l) => [l.application_id, l]));
  return apps.map((a) => ({ ...a, links: byApp.get(a.id) ?? null }));
}

// ------------------------------------------------------------------ foto del perfil del creador al apuntarse

export type ApplicantProfile = {
  name: string; followers: Followers; synced: Network[]; country: string | null; city: string | null; niches: string[];
  age: string | null; about: string | null; bio: string | null; kit: string | null;
};

const AGE_SHOWN: Record<string, string> = { "16_17": "16–17", "18_24": "18–24", "25_34": "25–34", "35_plus": "35 o más" };

/**
 * Lo que verá la marca: nombre, seguidores (conectados o declarados), zona, nichos, tramo de edad y enlaces públicos.
 * Los enlaces (`bio`, `kit`) NO van en la foto: se guardan aparte (`brand_offer_application_links`) para que la marca
 * solo los vea con la solicitud aceptada y la comisión pagada (ver `splitApplicantProfile`).
 */
export async function buildApplicantProfile(): Promise<ApplicantProfile> {
  const { supabase, userId } = await getContext();
  const facts = await getCreatorFacts();
  const { data: page } = await supabase.from("bio_pages").select("slug, display_name, published, show_media_kit").eq("user_id", userId).maybeSingle();
  return {
    name: page?.display_name ?? facts.displayName ?? "Creador",
    followers: facts.followers, synced: facts.synced, country: facts.country, city: facts.city, niches: facts.niches,
    age: facts.ageRange ? AGE_SHOWN[facts.ageRange] ?? null : null, about: facts.profile.about,
    bio: page?.published ? `/@${page.slug}` : null,
    kit: page?.published && page.show_media_kit ? `/@${page.slug}/kit` : null,
  };
}

/** Lee la foto guardada (nunca confiar en el jsonb). */
export function parseApplicantProfile(raw: unknown): ApplicantProfile {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const s = (v: unknown, max = 200) => (typeof v === "string" && v ? v.slice(0, max) : null);
  const followers: Followers = {};
  const fr = (r.followers && typeof r.followers === "object" ? r.followers : {}) as Record<string, unknown>;
  for (const n of NETWORKS) if (typeof fr[n] === "number" && fr[n] >= 0) followers[n] = Math.floor(fr[n] as number);
  const synced = Array.isArray(r.synced) ? (r.synced.filter((n) => (NETWORKS as readonly string[]).includes(n as string)) as Network[]) : [];
  const path = (v: unknown) => { const x = s(v, 60); return x && /^\/@[a-z0-9._-]+(\/kit)?$/.test(x) ? x : null; };
  return {
    name: s(r.name, 60) ?? "Creador", followers, synced, country: s(r.country, 60), city: s(r.city, 60),
    niches: Array.isArray(r.niches) ? r.niches.filter((n): n is string => typeof n === "string").slice(0, 8) : [],
    age: s(r.age, 20), about: s(r.about, 400), bio: path(r.bio), kit: path(r.kit),
  };
}

/** Separa la foto (la ve la marca al decidir) de los enlaces de contacto (solo tras aceptar y pagar). */
export function splitApplicantProfile(p: ApplicantProfile): { snapshot: Omit<ApplicantProfile, "bio" | "kit">; links: { bio: string | null; kit: string | null } } {
  const { bio, kit, ...snapshot } = p;
  return { snapshot, links: { bio, kit } };
}

/**
 * Lo que pasa al quedar ACEPTADA (sin comisión, o cuando el webhook confirma el pago): la colaboración en el espacio del
 * creador (`brand_deals`, «aceptada») y su aviso. Idempotente (`deal_ref` y `notification_log`). Nunca lanza.
 */
export async function finishAcceptance(admin: AdminClient, appId: string): Promise<void> {
  try {
    const { data: app } = await admin.from("brand_offer_applications")
      .select("id, user_id, workspace_id, message, status, deal_ref, offer:brand_offers(title, pay_cents, product_note, brand:brand_profiles(name, contact_email))")
      .eq("id", appId).single();
    const offer = app?.offer as unknown as { title: string; pay_cents: number | null; product_note: string | null; brand: { name: string; contact_email: string | null } | null } | null;
    if (!app || !offer || app.status !== "accepted") return;
    const brandName = offer.brand?.name ?? "La marca";
    if (!app.deal_ref) {
      const ref = await createDealFrom(admin, {
        source: "marketplace", workspaceId: app.workspace_id, userId: app.user_id, stage: "accepted", brandName, title: offer.title,
        amountCents: offer.pay_cents, productNote: offer.product_note, contactEmail: offer.brand?.contact_email ?? null, notes: app.message,
        ref: `brand_offer_applications:${app.id}`,
      });
      if (ref) await admin.from("brand_offer_applications").update({ deal_ref: ref }).eq("id", app.id).is("deal_ref", null);
    }
    await notifyApplicant(admin, app.user_id, app.id, "accepted", offer.title, brandName);
  } catch (e) {
    console.error("[marketplace] aceptar:", e instanceof Error ? e.message : e);
  }
}

/** Comisiones del tablón ya cobradas (panel del dueño; clave de servicio). */
export async function marketFeeTotals(admin: AdminClient): Promise<{ count: number; cents: number; due: number }> {
  const [{ data: paid }, { count: due }] = await Promise.all([
    admin.from("brand_offer_applications").select("fee_paid_cents").eq("fee_status", "paid").limit(10_000),
    admin.from("brand_offer_applications").select("id", { count: "exact", head: true }).eq("fee_status", "due"),
  ]);
  return { count: paid?.length ?? 0, cents: (paid ?? []).reduce((s, r) => s + (r.fee_paid_cents ?? 0), 0), due: due ?? 0 };
}

// ------------------------------------------------------------------ avisos

/** Aviso push al creador (una vez por solicitud y estado: notification_log). Nunca lanza. */
export async function notifyApplicant(admin: AdminClient, userId: string, appId: string, status: "accepted" | "rejected", offerTitle: string, brandName: string) {
  try {
    const key = `market:${appId}:${status}`;
    const { data: claimed } = await admin.from("notification_log").upsert({ user_id: userId, dedupe_key: key, kind: "market" }, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true }).select("id");
    if (!claimed?.length) return;
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
    if (!subs?.length) return;
    let send;
    try { send = webPushSender(); } catch { return; }
    const payload = status === "accepted"
      ? { title: `¡${brandName} te ha elegido!`, body: `Te aceptan en «${offerTitle}». Mira los detalles y escríbeles.`, url: "/ofertas/solicitudes", kind: "market", tag: key }
      : { title: `${brandName} ha elegido a otra persona`, body: `«${offerTitle}» no ha salido esta vez. Hay más ofertas en el tablón.`, url: "/ofertas", kind: "market", tag: key };
    const results = await Promise.all(subs.map((s) => send(s, payload)));
    const gone = subs.filter((_, i) => !results[i].ok && (results[i] as { gone: boolean }).gone).map((s) => s.id);
    if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
  } catch (e) {
    console.error("[marketplace] aviso:", e instanceof Error ? e.message : e);
  }
}
