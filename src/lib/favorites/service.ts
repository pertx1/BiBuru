import "server-only";
import { after } from "next/server";
import { addTagsTo, resolveBusiness, type Actor } from "@/lib/ai/actors";
import { AiBlockedError, priceFor, runAi, type AiContext } from "@/lib/ai/run";
import { rateLimitOf, videoErrorMessage } from "@/lib/ai/errors";
import { estimateVideoCostMicros, VIDEO_TOKENS_PER_SECOND_LOW } from "@/lib/ai/pricing";
import { videoFps } from "@/lib/ai/thinking";
import { geminiProvider, getModelNames } from "@/lib/ai/gemini";
import type { Json } from "@/lib/supabase/database.types";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";
import { buildVideoPrompt, parseVideoAnalysis, videoAnalysisJsonSchema } from "./analysis";
import { categoryPaths, resolveProposed } from "@/lib/categories/tree";
import { decryptSecret } from "./crypto";
import { resolveTiktokShort, tiktokOembedStatus, youtubeOembed } from "./oembed";
import { FeedError, fetchPlaylistFeed } from "./rss";
import { classifyVideoUrl, firstUrl, hashtags, isTiktokImageHost } from "./url";
import { deleteGeminiFile, uploadGeminiFile } from "@/lib/ai/gemini";
import { fetchTiktokInfo, fetchTiktokVideo, tiktokDownloadEnabled, type TiktokInfo, type TiktokVideo } from "./tiktok-video";
import { isOwnerEmail } from "@/lib/owner";
import { RECAT_BATCH, recategorizeBatch } from "./recategorize";
import { tiktokUrlFor } from "./tiktok-export";
import { GoogleError, likedPage, playlistPage, refreshAccessToken, videoDetails, type YtVideo } from "./youtube";

export type VideoMeta = { title?: string | null; channel?: string | null; thumbnail?: string | null; durationSec?: number | null; publishedAt?: string | null };
export type AddResult = { ok: true; id: string; duplicate: boolean; source: string; unavailable?: boolean } | { ok: false; error: string };

/** Guarda un enlace de vídeo en Favoritos (sin duplicados). El análisis lo hace la cola, no esta función. */
export async function addVideoByUrl(a: Actor, raw: string, o: { via?: "manual" | "youtube_like" | "youtube_playlist"; originList?: string; meta?: VideoMeta } = {}): Promise<AddResult> {
  const text = firstUrl(raw) ?? raw.trim();
  let ref = classifyVideoUrl(text);
  if (!ref) return { ok: false, error: "Eso no parece un enlace válido (debe empezar por https://)." };
  if (ref.source === "tiktok" && ref.short) {
    const full = await resolveTiktokShort(ref.url);
    if (full) ref = classifyVideoUrl(full) ?? ref;
  }

  // ¿Ya está? Primero por id del vídeo; después por URL.
  let dup = ref.externalId ? await a.supabase.from("saved_videos").select("id").eq("workspace_id", a.workspaceId).eq("source", ref.source).eq("external_id", ref.externalId).maybeSingle() : null;
  if (!dup?.data) dup = await a.supabase.from("saved_videos").select("id").eq("workspace_id", a.workspaceId).eq("url", ref.url).maybeSingle();
  if (dup?.data) return { ok: true, id: dup.data.id, duplicate: true, source: ref.source };

  let meta: VideoMeta = o.meta ?? {};
  let unavailable = false;
  if (!o.meta) {
    const oe = ref.source === "youtube" ? await youtubeOembed(ref.url) : ref.source === "tiktok" ? await tiktokOembedStatus(ref.url) : null;
    if (oe === "unavailable") unavailable = true;
    else if (oe) meta = { title: oe.title, channel: oe.author, thumbnail: oe.thumbnail };
  }
  const fallbackTitle = ref.source === "other" ? new URL(ref.url).hostname.replace(/^www\./, "") : ref.source === "tiktok" ? "Vídeo de TikTok" : "Vídeo de YouTube";
  const { data, error } = await a.supabase.from("saved_videos").insert({
    workspace_id: a.workspaceId, user_id: a.userId, source: ref.source, external_id: ref.externalId, url: ref.url,
    title: (meta.title ?? fallbackTitle).slice(0, 300), channel: meta.channel ?? null, thumbnail_url: meta.thumbnail ?? null,
    duration_sec: meta.durationSec ?? null, published_at: meta.publishedAt ?? null, added_via: o.via ?? "manual", origin_list: o.originList ?? null,
    // Privado o borrado: se guarda marcado y no entra en la cola de análisis.
    ...(unavailable ? { unavailable: true, analysis_status: "error", analysis_error: "Vídeo privado o borrado en TikTok: no se puede analizar." } : {}),
  }).select("id").single();
  if (error) {
    if (error.code === "23505") return { ok: true, id: "", duplicate: true, source: ref.source }; // carrera: ya existe
    return { ok: false, error: "No se pudo guardar el vídeo" };
  }
  return { ok: true, id: data.id, duplicate: false, source: ref.source, unavailable };
}

/** Portada de TikTok como imagen para el modelo (solo de sus servidores de imágenes, máx. 3 MB). */
export async function fetchCoverImage(url: string | null, f: typeof fetch = fetch): Promise<{ mimeType: string; data: string } | null> {
  if (!url || !isTiktokImageHost(url)) return null;
  const res = await f(url, { signal: AbortSignal.timeout(8000), redirect: "error" }).catch(() => null);
  const type = res?.headers.get("content-type")?.split(";")[0].trim() ?? "";
  if (!res?.ok || !/^image\/(jpeg|png|webp|heic|heif)$/.test(type)) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0 || buf.length > 3 * 1024 * 1024) return null;
  return { mimeType: type, data: buf.toString("base64") };
}

// ------------------------------------------------------------------ token de Google (solo servidor)
async function accessTokenFor(admin: AdminClient, userId: string): Promise<string | null> {
  const { data } = await admin.from("integrations").select("refresh_token_enc").eq("user_id", userId).eq("provider", "google").maybeSingle();
  if (!data) return null;
  try {
    return await refreshAccessToken(decryptSecret(data.refresh_token_enc));
  } catch (e) {
    if (e instanceof GoogleError && e.revoked) await admin.from("integrations").update({ last_sync_error: "Google ha retirado el acceso: vuelve a conectar la cuenta." } as never).eq("user_id", userId).eq("provider", "google");
    return null;
  }
}

// ------------------------------------------------------------------ análisis
export type AnalyzeOutcome = "ready" | "needs_confirm" | "retry" | "blocked" | "rate_limited" | "queued" | "error" | "skipped";
export const TIKTOK_PLACEHOLDER = "Vídeo de TikTok";
/** Un análisis «en curso» más antiguo que esto se considera colgado y no bloquea a los demás. */
const LOCK_STALE_MS = 6 * 60_000;
/** Vídeos analizándose a la vez por espacio (VIDEO_CONCURRENCY, 1–4; por defecto 2). Más rápido sin chocar con el límite de Gemini. */
export const videoConcurrency = () => Math.min(4, Math.max(1, Number(process.env.VIDEO_CONCURRENCY) || 2));
const RETRY_MINUTES = [5, 15, 60];
const UNKNOWN_DURATION_ESTIMATE_SEC = 30 * 60;

/** `tiktokDownload`: si se puede bajar el vídeo de TikTok (solo el dueño). Sin decidir = se mira el correo del usuario. */
type Ctx = AiContext & { videoLongMinutes: number; tiktokDownload?: boolean };

/** Dueño por id de usuario (cron y tareas en segundo plano, sin sesión): `isOwnerEmail` con su correo. 10 min en memoria. */
const ownerCache = new Map<string, { owner: boolean; at: number }>();
async function isOwnerUser(admin: AdminClient, userId: string): Promise<boolean> {
  const hit = ownerCache.get(userId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.owner;
  const { data, error } = await admin.auth.admin.getUserById(userId).catch(() => ({ data: null, error: true }));
  if (error || !data?.user) return false; // ante la duda, la vía oficial
  const owner = isOwnerEmail(data.user.email);
  ownerCache.set(userId, { owner, at: Date.now() });
  return owner;
}
/** ¿Se baja el vídeo de TikTok para este usuario? (dueño y sin `TIKTOK_DOWNLOAD=off`). */
export async function tiktokDownloadFor(admin: AdminClient, userId: string): Promise<boolean> {
  if (!tiktokDownloadEnabled(true)) return false;
  return isOwnerUser(admin, userId);
}

/** Coste estimado (micro-€) de analizar un vídeo con el modelo de vídeo; para pedir confirmación. */
export async function estimateVideoCost(ctx: Pick<AiContext, "supabase" | "workspaceId" | "models">, durationSec: number | null): Promise<number> {
  return estimateVideoCostMicros(durationSec ?? UNKNOWN_DURATION_ESTIMATE_SEC, await priceFor(ctx, ctx.models.video), 1500, VIDEO_TOKENS_PER_SECOND_LOW);
}

/**
 * Analiza un vídeo guardado. YouTube se envía a Gemini por su URL; el resto (y el análisis «ligero») usan solo el texto
 * disponible (título, autor, descripción), y la ficha lo indica. Un vídeo largo no se analiza sin confirmación.
 */
export async function analyzeVideo(ctx: Ctx, videoId: string, o: { mode?: "video" | "light" | "upload"; confirmed?: boolean } = {}): Promise<AnalyzeOutcome> {
  const { supabase, workspaceId } = ctx;
  const { data: v } = await supabase.from("saved_videos").select("*").eq("id", videoId).eq("workspace_id", workspaceId).maybeSingle();
  if (!v || (v.analysis_status === "ready" && !o.mode && !v.upload_path) || v.analysis_status === "analyzing") return "skipped";
  // Un archivo subido pendiente manda: el análisis es del vídeo completo.
  if (v.upload_path && !o.mode) o = { ...o, mode: "upload" };
  if (v.unavailable && o.mode !== "upload") {
    // Privado o borrado: no se analiza por enlace (sí si la persona sube el archivo).
    await supabase.from("saved_videos").update({ analysis_status: "error", analysis_error: "Vídeo privado o borrado en TikTok: no se puede analizar por enlace. Puedes subir el archivo." }).eq("id", videoId).eq("workspace_id", workspaceId);
    return "error";
  }
  const save = (patch: Record<string, unknown>) => supabase.from("saved_videos").update(patch as never).eq("id", videoId).eq("workspace_id", workspaceId);
  const admin = createAdminClient();

  // Duración (si falta) y descripción, con el token de la persona. Cuesta 1 unidad de cuota de YouTube.
  let description: string | null = null;
  let duration = v.duration_sec;
  if (v.source === "youtube" && v.external_id) {
    const token = await accessTokenFor(admin, v.user_id);
    if (token) {
      const d = await videoDetails(token, [v.external_id]).catch(() => [] as YtVideo[]);
      if (d[0]) { description = d[0].description; if (duration == null) { duration = d[0].durationSec; await save({ duration_sec: duration }); } }
    }
  }

  const upload = o.mode === "upload" && !!v.upload_path;
  const textOnly = v.source !== "youtube" && !upload;
  const light = o.mode === "light";
  // TikTok: con la cuenta del dueño se intenta bajar el vídeo (página con cookies → tikwm) para que la IA lo vea entero;
  // si no (otras cuentas o falla), título, autor y portada por el oEmbed oficial y, para verlo entero, la persona lo sube.
  const tryTiktok = v.source === "tiktok" && !upload && !v.unavailable && /\/video\/\d+/.test(v.url);
  const tryDownload = tryTiktok && !light && (ctx.tiktokDownload ?? await tiktokDownloadFor(admin, ctx.userId));
  const isLong = !upload && !textOnly && !light && (duration == null ? false : duration > ctx.videoLongMinutes * 60);
  if (isLong && !o.confirmed) { await save({ analysis_status: "needs_confirm", analysis_error: null }); return "needs_confirm"; }

  // Se reclama el vídeo (nadie más lo analiza a la vez) y, si ya hay otro vídeo analizándose en este espacio, se
  // queda en la cola: varios vídeos a la vez superan el límite por minuto de Gemini (era el error al analizar varios).
  const claimed = await supabase.from("saved_videos").update({ analysis_status: "analyzing", analysis_attempts: v.analysis_attempts + 1 })
    .eq("id", videoId).eq("workspace_id", workspaceId).neq("analysis_status", "analyzing").select("id");
  if (!claimed.data?.length) return "skipped";
  const busy = await supabase.from("saved_videos").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId)
    .eq("analysis_status", "analyzing").neq("id", videoId).gt("updated_at", new Date(Date.now() - LOCK_STALE_MS).toISOString());
  if ((busy.count ?? 0) >= videoConcurrency()) {
    await save({ analysis_status: "pending", analysis_attempts: v.analysis_attempts, analysis_error: null, analysis_next_try_at: null });
    return "queued";
  }

  let geminiFile: string | null = null;
  try {
    let tk: TiktokInfo | null = null;
    let tkVideo: TiktokVideo | null = null;
    if (tryTiktok) {
      if (tryDownload) tkVideo = await fetchTiktokVideo(v.url).catch(() => null);
      tk = tkVideo?.info ?? await fetchTiktokInfo(v.url).catch(() => null);
      // Importados del archivo de TikTok: solo traen el número del vídeo; título, autor y portada salen del oEmbed.
      if (tk && (v.title === TIKTOK_PLACEHOLDER || !v.channel || !v.thumbnail_url)) {
        const patch = {
          ...(v.title === TIKTOK_PLACEHOLDER && tk.title ? { title: tk.title } : {}),
          ...(!v.channel && tk.author ? { channel: tk.author, ...(v.external_id ? { url: `https://www.tiktok.com/@${tk.author}/video/${v.external_id}` } : {}) } : {}),
          ...(!v.thumbnail_url && tk.cover ? { thumbnail_url: tk.cover } : {}),
        };
        if (Object.keys(patch).length) { await save(patch); Object.assign(v, patch); }
      }
      if (!tk && v.added_via === "tiktok_import" && v.title === TIKTOK_PLACEHOLDER) throw new Error("No se pudo abrir este TikTok (¿borrado o privado?). Se reintenta solo.");
      if (tkVideo?.durationSec && duration == null) { duration = tkVideo.durationSec; await save({ duration_sec: duration }); }
      if (tkVideo && !o.confirmed && duration != null && duration > ctx.videoLongMinutes * 60) {
        await save({ analysis_status: "needs_confirm", analysis_error: null, analysis_attempts: v.analysis_attempts });
        return "needs_confirm";
      }
    }
    const a: Actor = { supabase, workspaceId, userId: v.user_id, timezone: ctx.timezone };
    const [biz, cats] = await Promise.all([
      supabase.from("businesses").select("name, description").eq("workspace_id", workspaceId).eq("archived", false).limit(30),
      supabase.from("video_categories").select("id, name, parent_id, pinned").eq("workspace_id", workspaceId),
    ]);
    const useText = (textOnly && !tkVideo) || light;
    const tags = v.source === "tiktok" ? hashtags(v.title) : [];
    const info = `${v.source === "tiktok" ? "Descripción" : "Título"}: ${v.title}\nAutor: ${v.channel ?? "desconocido"}\nEnlace: ${v.url}${description ? `\nDescripción: ${description}` : ""}${tags.length ? `\nHashtags: ${tags.map((t) => `#${t}`).join(" ")}` : ""}${v.notes ? `\nNota de la persona (tenla en cuenta): ${v.notes.slice(0, 1500)}` : ""}`;
    // TikTok sin vídeo (no se pudo bajar): la portada va como imagen.
    const cover = useText && v.source === "tiktok" ? await fetchCoverImage(v.thumbnail_url) : null;
    let parts: unknown[];
    // Vídeo en bytes (subido o bajado de TikTok): dentro de la petición si cabe; si no, por la Files API de Gemini.
    const fromBytes = async (bytes: Buffer, mimeType: string, durationSec: number | null) => {
      const fps = videoFps(durationSec);
      const meta = fps ? { videoMetadata: { fps } } : {};
      const ask = { text: `Analiza este vídeo (lo que se ve y lo que se dice).\n${info}` };
      if (bytes.length <= INLINE_VIDEO_MAX) return [{ inlineData: { mimeType, data: bytes.toString("base64") }, ...meta }, ask];
      const g = await uploadGeminiFile(bytes, mimeType);
      geminiFile = g.name;
      return [{ fileData: { fileUri: g.uri, mimeType }, ...meta }, ask];
    };
    if (upload) {
      const file = await admin.storage.from("video-uploads").download(v.upload_path!);
      if (file.error || !file.data) throw new Error("No se encontró el vídeo subido. Vuelve a subirlo.");
      parts = await fromBytes(Buffer.from(await file.data.arrayBuffer()), file.data.type || "video/mp4", v.upload_duration_sec);
    } else if (tkVideo && !light) parts = await fromBytes(tkVideo.bytes, tkVideo.mimeType, duration);
    else if (useText) parts = cover ? [{ text: `${info}\nTe adjunto la imagen de portada del vídeo.` }, { inlineData: cover }] : [{ text: info }];
    else { const fps = videoFps(duration); parts = [{ fileData: { fileUri: v.url }, ...(fps ? { videoMetadata: { fps } } : {}) }, { text: `Analiza este vídeo.\n${info}` }]; }
    const estimated = useText ? 0 : await estimateVideoCost(ctx, upload ? v.upload_duration_sec : duration);
    const res = await runAi(ctx, light ? "video_light" : useText ? "video_light" : "video", {
      model: useText ? ctx.models.fast : ctx.models.video,
      system: buildVideoPrompt({ businesses: biz.data ?? [], categories: categoryPaths(cats.data ?? []), textOnly: useText, light, cover: !!cover }),
      // Margen amplio: en los modelos que «piensan», el pensamiento cuenta dentro de este tope y cortaba el JSON.
      contents: [{ role: "user", parts: parts as never }], jsonSchema: videoAnalysisJsonSchema(), temperature: 0.2, maxOutputTokens: 8192,
      ...(useText ? {} : { mediaResolution: "low" as const }), thinking: "low",
    }, { estimatedMicros: estimated });
    const an = parseVideoAnalysis(res.text);
    if (!an) throw new Error("La IA no devolvió un análisis válido");

    // Categoría: ruta («IA › Claude») o nombre; si es nueva, se crea dentro de su padre si lo trae.
    const pick = resolveProposed(an.category, cats.data ?? []);
    let categoryId = pick.id;
    if (!categoryId) {
      const ins = await supabase.from("video_categories").insert({ workspace_id: workspaceId, user_id: v.user_id, name: pick.name, parent_id: pick.parentId }).select("id").single();
      let again = supabase.from("video_categories").select("id").eq("workspace_id", workspaceId).ilike("name", pick.name);
      again = pick.parentId ? again.eq("parent_id", pick.parentId) : again.is("parent_id", null);
      categoryId = ins.data?.id ?? (await again.maybeSingle()).data?.id ?? null;
    }
    const b = await resolveBusiness(a, an.business);
    await save({
      analysis_status: "ready", analysis_mode: useText ? (light && (!textOnly || tryTiktok) ? "light" : "text") : "video", analysis_error: null, analysis_next_try_at: null,
      analysis_basis: upload || !useText ? "video_completo" : cover ? "texto_portada" : "texto",
      analysis_cost_micros: v.analysis_cost_micros + res.costMicros, summary: an.summary, key_points: an.key_points as unknown as Json, actions: an.actions as unknown as Json,
      // Si ya tenía categoría o negocio (p. ej. elegidos a mano), se respetan al volver a analizar.
      // La IA ya clasifica con el árbol: no hace falta reordenarlo después. Lo elegido a mano se respeta.
      utility: an.utility, category_id: v.category_manual ? v.category_id : (v.category_id ?? categoryId), recategorized_at: new Date().toISOString(),
      ...(v.business_id ? {} : { business_id: b?.id ?? null, business_reason: b ? an.business_reason : null }),
      // Con descarga: si se bajó el vídeo. Sin ella: si el oEmbed respondió. Un TikTok largo con «Análisis ligero» queda
      // como «light» y el cron no lo vuelve a poner en cola (no se pregunta otra vez).
      ...(tryTiktok ? { tiktok_fetch: (tryDownload ? tkVideo : tk) ? "ok" : "failed" } : {}),
    });
    if (an.tags.length) await addTagsTo(a, "video", videoId, an.tags);
    if (upload) await dropUpload(admin, videoId, v.upload_path!);
    return "ready";
  } catch (e) {
    if (e instanceof AiBlockedError) {
      const wait = e.reason === "busy" ? 2 : e.reason === "blocked" ? 6 * 60 : 60;
      await save({ analysis_status: "pending", analysis_error: e.message.slice(0, 300), analysis_next_try_at: new Date(Date.now() + wait * 60_000).toISOString(), analysis_attempts: v.analysis_attempts });
      return "blocked";
    }
    // Límite de Gemini (429): vuelve a la cola con la espera que pide, sin gastar un intento.
    const rl = rateLimitOf(e);
    if (rl) {
      await save({ analysis_status: "pending", analysis_error: videoErrorMessage(e), analysis_next_try_at: new Date(Date.now() + rl.waitMs).toISOString(), analysis_attempts: v.analysis_attempts });
      return "rate_limited";
    }
    const attempts = v.analysis_attempts + 1;
    const msg = videoErrorMessage(e);
    if (attempts >= 4) {
      await save({ analysis_status: "error", analysis_error: msg, analysis_next_try_at: null });
      if (upload) await dropUpload(admin, videoId, v.upload_path!); // no se guarda el vídeo si no se puede analizar
      return "error";
    }
    await save({ analysis_status: "pending", analysis_error: msg, analysis_next_try_at: new Date(Date.now() + RETRY_MINUTES[attempts - 1] * 60_000).toISOString() });
    return "retry";
  } finally {
    if (geminiFile) await deleteGeminiFile(geminiFile).catch(() => {});
  }
}

/** Hasta este tamaño el vídeo va dentro de la petición (Gemini admite ~20 MB por petición; base64 ocupa un 33 % más). */
export const INLINE_VIDEO_MAX = 14 * 1024 * 1024;

/** Borra el archivo subido y la referencia (el vídeo solo se guarda mientras se analiza). */
async function dropUpload(admin: AdminClient, videoId: string, path: string) {
  await admin.storage.from("video-uploads").remove([path]).catch(() => null);
  await admin.from("saved_videos").update({ upload_path: null }).eq("id", videoId);
}

/** Contexto de IA de un usuario concreto, con la clave de servicio (cola en segundo plano). */
export async function adminVideoContext(admin: AdminClient, userId: string, workspaceId: string, o: { owner?: boolean } = {}): Promise<Ctx | null> {
  const { data: p } = await admin.from("profiles").select("timezone, ai_monthly_budget_cents, video_long_minutes").eq("user_id", userId).maybeSingle();
  if (!p) return null;
  return { supabase: admin, workspaceId, userId, timezone: p.timezone, budgetCents: p.ai_monthly_budget_cents, provider: geminiProvider(), models: getModelNames(), videoLongMinutes: p.video_long_minutes,
    ...(o.owner === undefined ? {} : { tiktokDownload: tiktokDownloadEnabled(o.owner) }) };
}

/** Tras estos resultados se sigue con el siguiente de la cola; con los demás (límite, presupuesto, otro en curso) se para. */
const KEEP_GOING: AnalyzeOutcome[] = ["ready", "needs_confirm", "retry", "error", "skipped"];

/** Siguiente vídeo pendiente de un espacio cuya espera ya ha pasado (el más antiguo primero). */
async function nextDue(admin: AdminClient, workspaceId: string, skip: Set<string>) {
  const { data } = await admin.from("saved_videos").select("id, user_id").eq("workspace_id", workspaceId).eq("analysis_status", "pending")
    .or(`analysis_next_try_at.is.null,analysis_next_try_at.lte.${new Date().toISOString()}`).order("created_at").limit(skip.size + 1);
  return (data ?? []).find((r) => !skip.has(r.id)) ?? null;
}

/** Analiza un vídeo y luego el resto de la cola del espacio, mientras quede tiempo. Si Gemini pide esperar poco, espera aquí. */
async function analyzeAndDrain(userId: string, workspaceId: string, videoId: string, budgetMs: number) {
  const started = Date.now();
  const admin = createAdminClient();
  const ctxs = new Map<string, Ctx | null>();
  const ctxFor = async (uid: string) => { if (!ctxs.has(uid)) ctxs.set(uid, await adminVideoContext(admin, uid, workspaceId)); return ctxs.get(uid)!; };
  const first = await ctxFor(userId);
  if (!first) return;
  const seen = new Set([videoId]);
  let r = await analyzeVideo(first, videoId);
  for (let rounds = 0; rounds < 50; rounds++) {
    if (!KEEP_GOING.includes(r) && r !== "rate_limited") break;
    if (Date.now() - started > budgetMs) break;
    let next = await nextDue(admin, workspaceId, seen);
    if (!next) {
      // Nada listo ya: si alguno espera a Gemini poco tiempo (≤ 45 s), se espera aquí en vez de dejarlo al cron.
      const { data: soon } = await admin.from("saved_videos").select("id, analysis_next_try_at").eq("workspace_id", workspaceId).eq("analysis_status", "pending")
        .lte("analysis_next_try_at", new Date(Date.now() + 45_000).toISOString()).order("analysis_next_try_at").limit(1).maybeSingle();
      if (!soon?.analysis_next_try_at) break;
      const wait = Math.max(0, new Date(soon.analysis_next_try_at).getTime() - Date.now());
      if (Date.now() - started + wait > budgetMs) break;
      await new Promise((res) => setTimeout(res, wait + 250));
      seen.delete(soon.id);
      next = await nextDue(admin, workspaceId, seen);
      if (!next) break;
    }
    seen.add(next.id);
    const ctx = await ctxFor(next.user_id);
    if (!ctx) break;
    r = await analyzeVideo(ctx, next.id);
  }
}

/** Cola local de cada espacio en esta instancia: varios `analyzeSoon` de una petición se reparten entre `videoConcurrency()` trabajadores. */
const local = new Map<string, { ids: string[]; workers: number }>();

/**
 * Lanza el análisis de un vídeo recién guardado una vez enviada la respuesta (no hace esperar a la persona).
 * Como mucho `videoConcurrency()` vídeos a la vez por espacio: con más, Gemini corta con 429.
 */
export function analyzeSoon(userId: string, workspaceId: string, videoId: string) {
  after(async () => {
    const q = local.get(workspaceId) ?? { ids: [], workers: 0 };
    local.set(workspaceId, q);
    q.ids.push(videoId);
    const runs: Promise<void>[] = [];
    while (q.workers < videoConcurrency() && q.ids.length) {
      q.workers++;
      runs.push((async () => {
        try {
          for (let id = q.ids.shift(); id; id = q.ids.shift()) await analyzeAndDrain(userId, workspaceId, id, 150_000);
        } catch (e) { console.error("[videos] analyzeSoon:", e instanceof Error ? e.message : e); }
        finally { q.workers--; if (!q.workers && !q.ids.length) local.delete(workspaceId); }
      })());
    }
    await Promise.all(runs);
  });
}

/** Errores antiguos (texto técnico de Gemini) que no eran culpa del vídeo. Los mensajes nuevos van en español y no encajan. */
const RECOVERABLE = ["RESOURCE_EXHAUSTED", "429", "quota", "UNAVAILABLE", "overloaded", "análisis válido"];
/** TikTok del dueño analizados sin ver el vídeo que vuelven a la cola en cada pasada (sin saturar a TikTok ni a Gemini). */
const TIKTOK_UPGRADE_BATCH = 5;

/** Cola (cron): hasta `limit` vídeos pendientes por pasada, de uno en uno y sin pasarse del tiempo de la función. */
export async function processVideoQueue(admin: AdminClient, limit = 6, budgetMs = 40_000, onlyUsers: Set<string> | null = null) {
  const started = Date.now();
  const now = new Date().toISOString();
  // Un análisis que lleva más de 10 minutos «en curso» se quedó colgado (la función se cortó): vuelve a la cola.
  await admin.from("saved_videos").update({ analysis_status: "pending" }).eq("analysis_status", "analyzing").lt("updated_at", new Date(Date.now() - 10 * 60_000).toISOString());
  // Los que fallaron por el límite de Gemini o por respuesta cortada (antes de este arreglo) vuelven solos a la cola.
  await admin.from("saved_videos").update({ analysis_status: "pending", analysis_attempts: 0, analysis_error: null, analysis_next_try_at: null })
    .eq("analysis_status", "error").or(RECOVERABLE.map((t) => `analysis_error.ilike.%${t}%`).join(","));
  // TikTok del dueño analizados solo con texto (antes de bajar el vídeo o con la vía oficial): vuelven a la cola una vez;
  // tras intentarlo, `tiktok_fetch` queda en «ok» con el vídeo o en «failed», y no se repite.
  if (tiktokDownloadEnabled(true)) {
    const { data: old } = await admin.from("saved_videos").select("id, user_id").eq("source", "tiktok").eq("analysis_status", "ready")
      .or("tiktok_fetch.is.null,tiktok_fetch.eq.ok").eq("unavailable", false).like("url", "%/video/%").or("analysis_mode.is.null,analysis_mode.neq.light")
      .or("analysis_basis.is.null,analysis_basis.neq.video_completo").order("created_at", { ascending: false }).limit(TIKTOK_UPGRADE_BATCH * 4);
    const ids: string[] = [];
    for (const r of old ?? []) if (ids.length < TIKTOK_UPGRADE_BATCH && await tiktokDownloadFor(admin, r.user_id)) ids.push(r.id);
    if (ids.length) await admin.from("saved_videos").update({ analysis_status: "pending", analysis_attempts: 0, analysis_error: null, analysis_next_try_at: null })
      .in("id", ids).eq("analysis_status", "ready");
  }
  let pending = admin.from("saved_videos").select("id, user_id, workspace_id")
    .eq("analysis_status", "pending").or(`analysis_next_try_at.is.null,analysis_next_try_at.lte.${now}`);
  // Favoritos es solo del dueño: los vídeos de otras cuentas se quedan en la cola, sin gastar IA.
  if (onlyUsers) pending = pending.in("user_id", [...onlyUsers]);
  const { data: rows } = onlyUsers && !onlyUsers.size ? { data: [] } : await pending.order("created_at").limit(limit);
  const out: Record<AnalyzeOutcome, number> = { ready: 0, needs_confirm: 0, retry: 0, blocked: 0, rate_limited: 0, queued: 0, error: 0, skipped: 0 };
  const stopped = new Set<string>(); // espacios al límite o con otro análisis en curso: se dejan para la próxima pasada
  let processed = 0;
  for (const r of rows ?? []) {
    if (Date.now() - started > budgetMs) break;
    if (stopped.has(r.workspace_id)) continue;
    const ctx = await adminVideoContext(admin, r.user_id, r.workspace_id);
    if (!ctx) continue;
    const res = await analyzeVideo(ctx, r.id);
    out[res]++;
    processed++;
    if (!KEEP_GOING.includes(res)) stopped.add(r.workspace_id);
  }
  return { processed, ...out };
}

// ------------------------------------------------------------------ sincronización con YouTube
export type SyncResult = { added: number; skipped: number; error?: string };

/** Importa «Me gusta» y las listas elegidas. Sin duplicados; para cuando una página ya es toda conocida. */
export async function syncYoutube(admin: AdminClient, integration: { user_id: string; workspace_id: string; sync_likes: boolean; sync_playlists: Json; last_sync_at: string | null }, o: { maxNew?: number } = {}): Promise<SyncResult> {
  const first = integration.last_sync_at === null;
  let budget = o.maxNew ?? (first ? 25 : 50);
  const a: Actor = { supabase: admin, workspaceId: integration.workspace_id, userId: integration.user_id, timezone: "Europe/Madrid" };
  const result: SyncResult = { added: 0, skipped: 0 };
  const mark = (patch: Record<string, unknown>) => admin.from("integrations").update(patch as never).eq("user_id", integration.user_id).eq("provider", "google");
  try {
    const token = await accessTokenFor(admin, integration.user_id);
    if (!token) { const error = "No se pudo renovar el acceso de Google; vuelve a conectar la cuenta."; await mark({ last_sync_error: error }); return { ...result, error }; }

    const importList = async (videos: YtVideo[], via: "youtube_like" | "youtube_playlist", origin: string) => {
      const known = new Set(((await admin.from("saved_videos").select("external_id").eq("workspace_id", a.workspaceId).eq("source", "youtube").in("external_id", videos.map((x) => x.id))).data ?? []).map((x) => x.external_id));
      let allKnown = true;
      for (const v of videos) {
        if (known.has(v.id)) { result.skipped++; continue; }
        allKnown = false;
        if (budget <= 0) continue;
        const r = await addVideoByUrl(a, `https://www.youtube.com/watch?v=${v.id}`, { via, originList: origin, meta: { title: v.title, channel: v.channel, thumbnail: v.thumbnail, durationSec: v.durationSec, publishedAt: v.publishedAt } });
        if (r.ok && !r.duplicate) { result.added++; budget--; }
      }
      return allKnown;
    };

    if (integration.sync_likes) {
      let page: string | undefined;
      for (let i = 0; i < 6 && budget > 0; i++) {
        const p = await likedPage(token, page);
        const allKnown = await importList(p.videos, "youtube_like", "Me gusta");
        if (allKnown || !p.next) break;
        page = p.next;
      }
    }
    const lists = Array.isArray(integration.sync_playlists) ? (integration.sync_playlists as { id: string; title: string }[]) : [];
    for (const l of lists) {
      let page: string | undefined;
      for (let i = 0; i < 3 && budget > 0; i++) {
        const p = await playlistPage(token, l.id, page);
        const allKnown = await importList(p.ids.length ? await videoDetails(token, p.ids) : [], "youtube_playlist", l.title);
        if (allKnown || !p.next) break;
        page = p.next;
      }
    }
    await mark({ last_sync_at: new Date().toISOString(), last_sync_error: null, last_sync_added: result.added });
  } catch (e) {
    const error = (e instanceof Error ? e.message : "Error al sincronizar").slice(0, 300);
    await mark({ last_sync_error: error });
    return { ...result, error };
  }
  return result;
}

// ------------------------------------------------------------------ listas por RSS (sin Google Cloud)
export type FeedRow = { id: string; workspace_id: string; user_id: string; playlist_id: string; title: string };
export type FeedSyncResult = SyncResult & { newIds: string[] };

/** Lee una lista pública por RSS y guarda en Favoritos los vídeos que aún no están. No lanza: deja el error en la fila. */
export async function syncPlaylistFeed(admin: AdminClient, feed: FeedRow, f: typeof fetch = fetch): Promise<FeedSyncResult> {
  const a: Actor = { supabase: admin, workspaceId: feed.workspace_id, userId: feed.user_id, timezone: "Europe/Madrid" };
  const result: FeedSyncResult = { added: 0, skipped: 0, newIds: [] };
  const now = new Date().toISOString();
  try {
    const { title, entries } = await fetchPlaylistFeed(feed.playlist_id, f);
    const ids = entries.map((e) => e.id);
    const known = new Set(ids.length ? ((await admin.from("saved_videos").select("external_id").eq("workspace_id", a.workspaceId).eq("source", "youtube").in("external_id", ids)).data ?? []).map((x) => x.external_id) : []);
    for (const e of entries) {
      if (known.has(e.id)) { result.skipped++; continue; }
      const r = await addVideoByUrl(a, `https://www.youtube.com/watch?v=${e.id}`, { via: "youtube_playlist", originList: title ?? feed.title, meta: { title: e.title, channel: e.channel, thumbnail: e.thumbnail, publishedAt: e.publishedAt } });
      if (r.ok && !r.duplicate) { result.added++; result.newIds.push(r.id); }
    }
    await admin.from("youtube_feeds").update({ last_checked_at: now, last_error: null, last_added: result.added, ...(title ? { title } : {}) }).eq("id", feed.id);
  } catch (e) {
    const error = e instanceof FeedError ? e.message : "No se pudo leer la lista. Se reintentará más tarde.";
    if (!(e instanceof FeedError)) console.error("[videos] feed:", e instanceof Error ? e.message : e);
    await admin.from("youtube_feeds").update({ last_checked_at: now, last_error: error }).eq("id", feed.id);
    return { ...result, error };
  }
  return result;
}

/** Revisa las listas que llevan más de `staleMinutes` sin mirarse (desde el cron y al abrir Favoritos). */
export async function syncStaleFeeds(admin: AdminClient, o: { workspaceId?: string; staleMinutes?: number; limit?: number; onlyUsers?: Set<string> | null } = {}) {
  const cutoff = new Date(Date.now() - (o.staleMinutes ?? 60) * 60_000).toISOString();
  let q = admin.from("youtube_feeds").select("id, workspace_id, user_id, playlist_id, title")
    .or(`last_checked_at.is.null,last_checked_at.lt.${cutoff}`).order("last_checked_at", { ascending: true, nullsFirst: true }).limit(o.limit ?? 5);
  if (o.workspaceId) q = q.eq("workspace_id", o.workspaceId);
  if (o.onlyUsers) q = q.in("user_id", [...o.onlyUsers]);
  const { data } = o.onlyUsers && !o.onlyUsers.size ? { data: [] } : await q;
  let added = 0, errors = 0;
  for (const feed of data ?? []) {
    const r = await syncPlaylistFeed(admin, feed);
    added += r.added;
    if (r.error) errors++;
  }
  return { feeds: data?.length ?? 0, added, errors };
}

// ------------------------------------------------------------------ importar del archivo de TikTok
export type TiktokImportResult = { added: number; duplicates: number; firstId?: string };

/** Guarda los vídeos (por número) que aún no están; el análisis lo hace la cola, de 2 en 2. Sin red: es rápido aunque sean cientos. */
export async function importTiktokIds(a: Actor, items: { id: string; date: string | null }[], origin: string): Promise<TiktokImportResult> {
  const out: TiktokImportResult = { added: 0, duplicates: 0 };
  for (let i = 0; i < items.length; i += 200) {
    const chunk = items.slice(i, i + 200);
    const { data: known } = await a.supabase.from("saved_videos").select("external_id").eq("workspace_id", a.workspaceId).eq("source", "tiktok").in("external_id", chunk.map((x) => x.id));
    const have = new Set((known ?? []).map((k) => k.external_id));
    const rows = chunk.filter((x) => !have.has(x.id)).map((x) => ({
      workspace_id: a.workspaceId, user_id: a.userId, source: "tiktok", external_id: x.id, url: tiktokUrlFor(x.id), title: TIKTOK_PLACEHOLDER,
      added_via: "tiktok_import", origin_list: origin,
    }));
    out.duplicates += chunk.length - rows.length;
    if (!rows.length) continue;
    let { data, error } = await a.supabase.from("saved_videos").insert(rows).select("id");
    if (error?.code === "23505") {
      // Alguno se guardó a la vez por otro lado: uno a uno, saltando los repetidos.
      data = [];
      for (const r of rows) { const one = await a.supabase.from("saved_videos").insert(r).select("id").maybeSingle(); if (one.data) data.push(one.data); else out.duplicates++; }
      error = null;
    }
    if (error) throw new Error("No se pudieron guardar los vídeos");
    out.added += data?.length ?? 0;
    out.firstId ??= data?.[0]?.id;
  }
  return out;
}

// ------------------------------------------------------------------ reordenar categorías (sin volver a analizar)
/** Tandas de vídeos analizados pendientes de reordenar, de un espacio o de cualquiera (cron), mientras quede tiempo. */
export async function recategorizePending(admin: AdminClient, o: { workspaceId?: string; budgetMs?: number; onlyUsers?: Set<string> | null } = {}): Promise<{ batches: number; changed: number }> {
  const started = Date.now();
  const out = { batches: 0, changed: 0 };
  const touched = new Set<string>();
  while (Date.now() - started < (o.budgetMs ?? 25_000)) {
    let q = admin.from("saved_videos").select("id, title, channel, summary, category_id, workspace_id, user_id")
      .is("recategorized_at", null).eq("analysis_status", "ready").eq("category_manual", false);
    if (o.workspaceId) q = q.eq("workspace_id", o.workspaceId);
    if (o.onlyUsers) q = q.in("user_id", [...o.onlyUsers]);
    const { data: first } = o.onlyUsers && !o.onlyUsers.size ? { data: null } : await q.order("created_at").limit(1).maybeSingle();
    if (!first) {
      // Todo reordenado: fuera las categorías que se han quedado vacías.
      for (const ws of touched) await deleteEmptyCategories(admin, ws).catch(() => []);
      break;
    }
    const { data: cand } = await admin.from("saved_videos").select("id")
      .eq("workspace_id", first.workspace_id).is("recategorized_at", null).eq("analysis_status", "ready").eq("category_manual", false).order("created_at").limit(RECAT_BATCH);
    // Se reclama la tanda (solo las filas que sigan sin marcar): si hay otra pasada a la vez (p. ej. precargas de la página), no se repite.
    const { data: rows } = await admin.from("saved_videos").update({ recategorized_at: new Date().toISOString() })
      .eq("workspace_id", first.workspace_id).in("id", (cand ?? []).map((r) => r.id)).is("recategorized_at", null)
      .select("id, title, channel, summary, category_id");
    if (!rows?.length) { if (cand?.length) continue; break; }
    const ctx = await adminVideoContext(admin, first.user_id, first.workspace_id);
    if (!ctx) break;
    try {
      const r = await recategorizeBatch(ctx, rows);
      out.batches++; out.changed += r.changed;
      touched.add(first.workspace_id);
    } catch (e) {
      // Sin presupuesto o Gemini al límite: se sueltan para la próxima pasada.
      await admin.from("saved_videos").update({ recategorized_at: null }).in("id", rows.map((r) => r.id));
      console.error("[videos] reordenar:", e instanceof Error ? e.message : e);
      break;
    }
  }
  return out;
}

/**
 * Borra las categorías vacías: sin vídeos, notas, tareas ni subcategorías. Se quedan las fijadas (📌), las que tienen
 * descripción y las creadas hace menos de un día. Repite hasta que no queda ninguna (al borrar una hija, el padre puede quedar vacío).
 */
export async function deleteEmptyCategories(db: AdminClient | Actor["supabase"], workspaceId: string): Promise<string[]> {
  const removed: string[] = [];
  for (let round = 0; round < 6; round++) {
    const [cats, v, n, t] = await Promise.all([
      db.from("video_categories").select("id, name, parent_id, pinned, description, created_at").eq("workspace_id", workspaceId),
      db.from("saved_videos").select("category_id").eq("workspace_id", workspaceId).not("category_id", "is", null).limit(20000),
      db.from("notes").select("category_id").eq("workspace_id", workspaceId).not("category_id", "is", null).limit(20000),
      db.from("tasks").select("category_id").eq("workspace_id", workspaceId).not("category_id", "is", null).limit(20000),
    ]);
    if (cats.error || v.error || n.error || t.error) break;
    const used = new Set([...v.data, ...n.data, ...t.data].map((r) => r.category_id));
    const parents = new Set(cats.data.map((c) => c.parent_id).filter(Boolean));
    // Tampoco las que tienen descripción o se crearon hace menos de un día (un proyecto recién empezado aún no tiene nada).
    const fresh = Date.now() - 24 * 3600_000;
    const empty = cats.data.filter((c) => !c.pinned && !c.description?.trim() && new Date(c.created_at).getTime() < fresh && !used.has(c.id) && !parents.has(c.id));
    if (!empty.length) break;
    await db.from("video_categories").delete().eq("workspace_id", workspaceId).in("id", empty.map((c) => c.id));
    removed.push(...empty.map((c) => c.name));
  }
  return removed;
}
