import "server-only";
import { getContext } from "@/lib/context";
import { instagramConfig } from "./instagram";
import { aggregateDaily } from "./stats";

export const socialConfigured = () => ({
  instagram: !!instagramConfig() && !!process.env.TOKEN_ENCRYPTION_KEY,
  tiktok: !!process.env.TIKTOK_CLIENT_KEY?.trim() && !!process.env.TIKTOK_CLIENT_SECRET?.trim() && !!process.env.TOKEN_ENCRYPTION_KEY,
});

const ACC_COLS = "id, platform, username, display_name, avatar_url, business_id, status, last_error, token_expires_at, last_snapshot_on, account_type, scopes, followers_count, last_sync_at, sync_error, rate_limited_until, inbox_synced_at";

/** Cuentas del espacio (o de un negocio). Si la base aún no tiene las columnas nuevas, vuelve a las de antes. */
export async function listSocialAccounts(businessId?: string) {
  const { supabase, workspaceId } = await getContext();
  let q = supabase.from("social_accounts").select(ACC_COLS).eq("workspace_id", workspaceId).order("created_at");
  if (businessId) q = q.eq("business_id", businessId);
  const { data, error } = await q;
  if (!error) return data ?? [];
  let old = supabase.from("social_accounts").select("id, platform, username, display_name, avatar_url, business_id, status, last_error, token_expires_at, last_snapshot_on, account_type, scopes").eq("workspace_id", workspaceId).order("created_at");
  if (businessId) old = old.eq("business_id", businessId);
  const r = await old;
  return (r.data ?? []).map((a) => ({ ...a, followers_count: null, last_sync_at: null, sync_error: null, rate_limited_until: null, inbox_synced_at: null }));
}
export type SocialAccountView = Awaited<ReturnType<typeof listSocialAccounts>>[number];

/** Por cuenta: fotos de seguidores de los últimos 8 días (para «+12 hoy», «+85 esta semana»). */
export async function accountsExtras(ids: string[], since: string) {
  if (!ids.length) return { daily: [] as { account_id: string; day: string; followers: number | null }[] };
  const { supabase, workspaceId } = await getContext();
  const { data } = await supabase.from("social_daily").select("account_id, day, followers").eq("workspace_id", workspaceId).in("account_id", ids).gte("day", since).limit(2000);
  return { daily: data ?? [] };
}

/** Estadísticas de una o varias cuentas (varias = suma día a día de todas sus redes). */
export async function accountStats(accountIds: string | string[], from: string, to: string, prevFrom: string) {
  const ids = Array.isArray(accountIds) ? accountIds : [accountIds];
  const { supabase, workspaceId } = await getContext();
  const [daily, media] = await Promise.all([
    supabase.from("social_daily").select("day, followers, reach, views, interactions").eq("workspace_id", workspaceId).in("account_id", ids).gte("day", prevFrom).lte("day", to).order("day").limit(5000),
    supabase.from("social_media").select("id, account_id, media_type, caption, permalink, thumbnail_url, posted_at, reach, views, interactions, likes, comments, shares, saves").eq("workspace_id", workspaceId).in("account_id", ids).order("posted_at", { ascending: false }).limit(300),
  ]);
  return { daily: aggregateDaily(daily.data ?? []), media: media.data ?? [], from };
}

export async function listPosts(limit = 100) {
  const { supabase, workspaceId } = await getContext();
  const { data } = await supabase.from("social_posts")
    .select("id, title, caption, hashtags, caption_instagram, caption_tiktok, media_kind, scheduled_at, status, business_id, notes, source_video_id, created_at, social_post_targets(id, account_id, mode, status, error, permalink, privacy, published_at, external_id, next_try_at), social_post_files(id, path, mime, size_bytes, position, deleted_at)")
    .eq("workspace_id", workspaceId).order("scheduled_at", { ascending: false, nullsFirst: true }).limit(limit);
  return data ?? [];
}

/** Métricas de lo publicado desde BiBuru (las guarda la foto diaria en social_media): clave «cuenta:id externo». */
export async function postMetrics(posts: { social_post_targets: { account_id: string; external_id: string | null }[] }[]) {
  const ids = posts.flatMap((p) => p.social_post_targets.filter((t) => t.external_id).map((t) => t.external_id!));
  if (!ids.length) return {} as Record<string, PostMetric>;
  const { supabase, workspaceId } = await getContext();
  const { data } = await supabase.from("social_media").select("account_id, external_id, views, likes, comments, shares, saves").eq("workspace_id", workspaceId).in("external_id", ids.slice(0, 300));
  return Object.fromEntries((data ?? []).map((m) => [`${m.account_id}:${m.external_id}`, { views: m.views, likes: m.likes, comments: m.comments, shares: m.shares, saves: m.saves }])) as Record<string, PostMetric>;
}
export type PostMetric = { views: number | null; likes: number | null; comments: number | null; shares: number | null; saves: number | null };

/** Espacio usado por los archivos aún no borrados (para no pasar del plan gratuito). */
export async function storageUsed() {
  const { supabase, workspaceId } = await getContext();
  const { data } = await supabase.from("social_post_files").select("size_bytes").eq("workspace_id", workspaceId).is("deleted_at", null).limit(5000);
  return (data ?? []).reduce((s, f) => s + Number(f.size_bytes), 0);
}

/**
 * Ideas para Contenido (maqueta 059, «ideas con Buru»): vídeos de Favoritos ya analizados, con ideas accionables, que no
 * se han archivado ni aplicado y que aún no se han usado como idea de una publicación. Los más útiles primero.
 */
export async function ideaVideos(businessId: string | null, limit = 3) {
  const { supabase, workspaceId } = await getContext();
  let q = supabase.from("saved_videos").select("id, title, source, summary, actions, utility, duration_sec, business_id")
    .eq("workspace_id", workspaceId).eq("analysis_status", "ready").in("status", ["por_ver", "visto"])
    .order("utility", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(30);
  if (businessId) q = q.eq("business_id", businessId);
  const [{ data }, used] = await Promise.all([q, supabase.from("social_posts").select("source_video_id").eq("workspace_id", workspaceId).not("source_video_id", "is", null).limit(1000)]);
  const taken = new Set((used.data ?? []).map((p) => p.source_video_id));
  return (data ?? []).filter((v) => !taken.has(v.id) && Array.isArray(v.actions) && v.actions.length > 0).slice(0, limit)
    .map((v) => ({ id: v.id, title: v.title, source: v.source, idea: String((v.actions as unknown[])[0] ?? ""), ideas: (v.actions as unknown[]).length, utility: v.utility, durationSec: v.duration_sec }));
}
