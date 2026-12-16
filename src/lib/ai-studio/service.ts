import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { SOCIAL_BUCKET, STORAGE_LIMIT_BYTES } from "@/lib/social/service";
import { SOCIAL_MAX_FILE } from "@/lib/social/validate";
import { STUDIO_MONTHLY_CREDITS, type PlanId } from "@/lib/billing/plans";
import {
  acceptsReference, buildFalInput, endpointFor, EXT, modelFromRow, modelUsable, needsReference, type Aspect, type StudioModel,
} from "./catalog";
import { generationQuote, monthlyGiftKey, settingsFromRow, withinGlobalCap, type StudioSettings } from "./pricing";
import { providerFor, ProviderError } from "./provider";
import { checkPrompt } from "./safety";

/**
 * Estudio IA en el servidor (clave de servicio: el saldo y las generaciones solo se escriben desde aquí y con las funciones
 * `security definer` de la migración 20261217002000). Cada operación filtra SIEMPRE por la persona.
 */
export const STUDIO_BUCKET = "ai-studio";
/** Los resultados se guardan 30 días (se avisa en la pantalla y en las condiciones). */
export const RESULT_DAYS = 30;
/** Límite de frecuencia por persona. */
export const RATE_PER_HOUR = 12;
export const MAX_PENDING = 3;
/** Una generación que no termina en este tiempo se da por fallida y se devuelve. */
export const STUCK_MINUTES = 30;
const SIGNED_SECONDS = 60 * 60;

/** Tope global del mes en el proveedor, en céntimos (`AI_STUDIO_GLOBAL_MONTHLY_CENTS`, por defecto 50 €). 0 = apagado. */
export function globalCapCents(): number {
  const raw = Number(process.env.AI_STUDIO_GLOBAL_MONTHLY_CENTS ?? 5000);
  return Number.isFinite(raw) && raw >= 0 ? Math.trunc(raw) : 5000;
}

export async function loadSettings(admin: AdminClient): Promise<StudioSettings> {
  const { data } = await admin.from("studio_settings").select("*").eq("id", 1).maybeSingle();
  return settingsFromRow(data);
}
export async function loadModels(admin: AdminClient): Promise<StudioModel[]> {
  const { data, error } = await admin.from("studio_models").select("*").order("sort");
  if (error) throw new Error(error.message);
  return (data ?? []).map(modelFromRow);
}

// ------------------------------------------------------------------ regalos del plan
/** Créditos de regalo del mes por el plan de pago (solo suscripción ya cobrada, no en la prueba). Nunca lanza. */
export async function grantMonthlyGift(admin: AdminClient, userId: string, plan: { plan: PlanId; source: string; trialing: boolean }, today: string): Promise<boolean> {
  const credits = STUDIO_MONTHLY_CREDITS[plan.plan] ?? 0;
  if (credits <= 0 || plan.source !== "subscription" || plan.trialing) return false;
  const { data, error } = await admin.rpc("studio_gift", { p_user: userId, p_key: monthlyGiftKey(today), p_credits: credits, p_note: `Regalo del plan (${today.slice(5, 7)}/${today.slice(0, 4)})` });
  if (error) { console.error("[estudio] regalo:", error.message); return false; }
  return !!data;
}

// ------------------------------------------------------------------ lanzar una generación
export type GenerateInput = {
  userId: string; workspaceId: string; modelId: string; prompt: string; aspect: Aspect; duration: number | null;
  refPath: string | null; refConsent: boolean;
};
export type GenerateResult = { ok: true; id: string; credits: number } | { ok: false; error: string; code?: "blocked" | "credits" | "rate" | "cap" | "config" };

export async function startGeneration(admin: AdminClient, i: GenerateInput): Promise<GenerateResult> {
  const provider = providerFor("fal");
  if (!provider.configured()) return { ok: false, error: "El Estudio IA llega muy pronto.", code: "config" };
  // 1. Seguridad antes de gastar nada.
  const safe = checkPrompt(i.prompt);
  if (!safe.ok) return { ok: false, error: safe.message, code: "blocked" };
  // 2. Modelo y parámetros.
  const [models, settings] = await Promise.all([loadModels(admin), loadSettings(admin)]);
  const model = models.find((m) => m.id === i.modelId);
  if (!model || !modelUsable(model)) return { ok: false, error: "Ese modelo no está disponible" };
  if (!model.aspects.includes(i.aspect)) return { ok: false, error: "Ese formato no está disponible en este modelo" };
  const duration = model.kind === "video" ? i.duration : null;
  if (model.kind === "video" && (duration == null || !model.durations.includes(duration))) return { ok: false, error: "Elige una duración" };
  if (i.refPath && !acceptsReference(model)) return { ok: false, error: "Este modelo no usa imagen de referencia" };
  if (!i.refPath && needsReference(model)) return { ok: false, error: "Este modelo necesita una imagen de partida" };
  if (i.refPath && !i.refConsent) return { ok: false, error: "Marca que la imagen es tuya o que tienes permiso de quien sale" };
  if (i.refPath && !i.refPath.startsWith(`${i.workspaceId}/${i.userId}/ref/`)) return { ok: false, error: "Imagen de referencia no válida" };
  // 3. Frecuencia y tope global.
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const [{ count: lastHour }, { count: pending }, { data: spent }] = await Promise.all([
    admin.from("studio_generations").select("id", { count: "exact", head: true }).eq("user_id", i.userId).gte("created_at", hourAgo),
    admin.from("studio_generations").select("id", { count: "exact", head: true }).eq("user_id", i.userId).in("status", ["queued", "running"]),
    admin.rpc("studio_month_cost"),
  ]);
  if ((lastHour ?? 0) >= RATE_PER_HOUR) return { ok: false, error: `Como mucho ${RATE_PER_HOUR} por hora. Prueba en un rato.`, code: "rate" };
  if ((pending ?? 0) >= MAX_PENDING) return { ok: false, error: `Espera a que terminen las que tienes en marcha (máx. ${MAX_PENDING}).`, code: "rate" };
  const quote = generationQuote(model, i.aspect, duration, settings);
  if (!withinGlobalCap(Number(spent ?? 0), quote.costEurMicro, globalCapCents() || null)) {
    return { ok: false, error: "El Estudio IA ha llegado a su límite de este mes. Vuelve el día 1.", code: "cap" };
  }
  // 4. Reserva (bloquea el saldo; sin créditos, no se crea nada).
  const { data: id, error } = await admin.rpc("studio_reserve", {
    p_user: i.userId, p_ws: i.workspaceId, p_model: model.id, p_prompt: i.prompt.trim(), p_aspect: i.aspect, p_duration: duration as number,
    p_ref_path: i.refPath as string, p_ref_consent: i.refConsent, p_credits: quote.credits, p_cost_usd_micro: quote.costUsdMicro, p_cost_eur_micro: quote.costEurMicro,
  });
  if (error || !id) {
    if (error?.message.includes("insufficient_credits")) return { ok: false, error: "No tienes créditos suficientes. Recarga para seguir.", code: "credits" };
    console.error("[estudio] reservar:", error?.message);
    return { ok: false, error: "No se pudo lanzar. Inténtalo de nuevo." };
  }
  // 5. A la cola del proveedor. Si falla al enviar, se devuelve todo.
  try {
    let refUrl: string | null = null;
    if (i.refPath) {
      const { data: signed, error: e } = await admin.storage.from(STUDIO_BUCKET).createSignedUrl(i.refPath, SIGNED_SECONDS);
      if (e || !signed?.signedUrl) throw new ProviderError("No se encontró la imagen de referencia");
      refUrl = absoluteStorageUrl(signed.signedUrl);
    }
    const endpoint = endpointFor(model, !!refUrl);
    if (!endpoint) throw new ProviderError("Modelo sin destino");
    const job = await provider.submit(endpoint, buildFalInput(model, { prompt: i.prompt, aspect: i.aspect, duration, refUrl }));
    await admin.from("studio_generations").update({ status: "queued", provider_request_id: job.requestId, status_url: job.statusUrl, response_url: job.responseUrl }).eq("id", id);
    return { ok: true, id, credits: quote.credits };
  } catch (e) {
    const msg = e instanceof ProviderError ? e.message : "El proveedor no respondió";
    await admin.rpc("studio_refund", { p_gen: id, p_status: "failed", p_error: msg });
    return { ok: false, error: `${msg}. Te hemos devuelto los créditos.` };
  }
}

/** Supabase devuelve URLs firmadas relativas en algunas versiones: se completan con la URL pública del proyecto. */
function absoluteStorageUrl(u: string): string {
  if (/^https?:\/\//.test(u)) return u;
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  return `${base}/storage/v1${u.startsWith("/") ? "" : "/"}${u}`;
}

// ------------------------------------------------------------------ recoger resultados (polling)
type PendingRow = {
  id: string; user_id: string; workspace_id: string; kind: string; status: string; status_url: string | null; response_url: string | null;
  ref_path: string | null; created_at: string; polls: number; provider: string;
};

async function finish(admin: AdminClient, g: PendingRow, status: "failed" | "blocked", error: string) {
  await admin.rpc("studio_refund", { p_gen: g.id, p_status: status, p_error: error });
  if (g.ref_path) await admin.storage.from(STUDIO_BUCKET).remove([g.ref_path]).catch(() => null);
}

/** Mira una generación pendiente: sigue, termina (se guarda en el bucket) o falla (se devuelve). Nunca lanza. */
export async function pollOne(admin: AdminClient, g: PendingRow): Promise<"pending" | "done" | "failed"> {
  try {
    const age = Date.now() - new Date(g.created_at).getTime();
    if (!g.status_url || !g.response_url) {
      // Reservada pero nunca enviada (se cortó a medias): tras 5 min, se devuelve.
      if (age > 5 * 60_000) { await finish(admin, g, "failed", "No llegó a enviarse"); return "failed"; }
      return "pending";
    }
    if (age > STUCK_MINUTES * 60_000) { await finish(admin, g, "failed", "Tardó demasiado"); return "failed"; }
    const provider = providerFor(g.provider);
    const r = await provider.poll({ statusUrl: g.status_url, responseUrl: g.response_url }, g.kind === "video" ? "video" : "image");
    if (r.state === "failed") { await finish(admin, g, r.blocked ? "blocked" : "failed", r.error); return "failed"; }
    if (r.state !== "done") {
      await admin.from("studio_generations").update({ status: r.state, polls: g.polls + 1 }).eq("id", g.id).in("status", ["queued", "running"]);
      return "pending";
    }
    const out = r.output;
    if ("blocked" in out) { await finish(admin, g, "blocked", "El proveedor lo rechazó por seguridad"); return "failed"; }
    if ("error" in out) { await finish(admin, g, "failed", out.error); return "failed"; }
    const file = await provider.download(out.url);
    if ((g.kind === "video") !== (file.mime === "video/mp4")) { await finish(admin, g, "failed", "El resultado no es del tipo pedido"); return "failed"; }
    const path = `${g.workspace_id}/${g.user_id}/out/${g.id}.${EXT[file.mime]}`;
    const { error: up } = await admin.storage.from(STUDIO_BUCKET).upload(path, file.bytes, { contentType: file.mime, upsert: true });
    if (up) throw new Error(`subir: ${up.message}`);
    const now = new Date();
    await admin.from("studio_generations").update({
      status: "done", result_path: path, result_mime: file.mime, result_bytes: file.bytes.byteLength,
      finished_at: now.toISOString(), expires_at: new Date(now.getTime() + RESULT_DAYS * 86_400_000).toISOString(),
    }).eq("id", g.id).in("status", ["queued", "running"]);
    if (g.ref_path) await admin.storage.from(STUDIO_BUCKET).remove([g.ref_path]).catch(() => null);
    return "done";
  } catch (e) {
    // Error temporal (red, almacenamiento): se reintenta en la siguiente pasada; pasado el tiempo máximo, se devuelve.
    console.error("[estudio] recoger:", g.id, e instanceof Error ? e.message : e);
    return "pending";
  }
}

const PENDING_COLS = "id, user_id, workspace_id, kind, status, status_url, response_url, ref_path, created_at, polls, provider";

/** Recoge las pendientes (de una persona al abrir la pantalla, o de todas desde el cron). */
export async function pollPending(admin: AdminClient, o: { userId?: string; limit?: number } = {}): Promise<{ checked: number; done: number; failed: number }> {
  let q = admin.from("studio_generations").select(PENDING_COLS).in("status", ["queued", "running"]).order("created_at").limit(o.limit ?? 20);
  if (o.userId) q = q.eq("user_id", o.userId);
  const { data } = await q;
  const out = { checked: 0, done: 0, failed: 0 };
  for (const g of (data ?? []) as PendingRow[]) {
    const r = await pollOne(admin, g);
    out.checked++;
    if (r === "done") out.done++;
    if (r === "failed") out.failed++;
  }
  return out;
}

/** Borra del bucket los resultados caducados (30 días). La fila queda en el historial. */
export async function cleanupExpired(admin: AdminClient, limit = 50): Promise<number> {
  const { data } = await admin.from("studio_generations").select("id, result_path").lt("expires_at", new Date().toISOString()).not("result_path", "is", null).limit(limit);
  const rows = data ?? [];
  if (!rows.length) return 0;
  await admin.storage.from(STUDIO_BUCKET).remove(rows.map((r) => r.result_path!)).catch(() => null);
  await admin.from("studio_generations").update({ result_path: null }).in("id", rows.map((r) => r.id));
  return rows.length;
}

/** Pasada del cron (desde /api/cron/social, cada 5 min): recoger y limpiar. Nunca lanza. */
export async function runStudioCron(admin: AdminClient) {
  if (!providerFor("fal").configured()) return { skipped: true };
  try {
    const polled = await pollPending(admin, { limit: 40 });
    const cleaned = await cleanupExpired(admin);
    return { ...polled, cleaned };
  } catch (e) {
    console.error("[estudio] cron:", e instanceof Error ? e.message : e);
    return { error: true };
  }
}

// ------------------------------------------------------------------ archivos
/** URL firmada (1 h) para ver o descargar. Al descargar, el nombre lleva «generado-con-ia» (transparencia). */
export async function signedResult(admin: AdminClient, path: string, download?: string): Promise<string | null> {
  const { data } = await admin.storage.from(STUDIO_BUCKET).createSignedUrl(path, SIGNED_SECONDS, download ? { download } : undefined);
  return data?.signedUrl ? absoluteStorageUrl(data.signedUrl) : null;
}

/** «Usar en una publicación»: borrador de Redes con el archivo copiado a su carpeta (bucket de Redes) y el aviso de IA en las notas. */
export async function generationToDraft(admin: AdminClient, o: { userId: string; workspaceId: string; id: string }): Promise<{ ok: true; postId: string } | { ok: false; error: string }> {
  const { data: g } = await admin.from("studio_generations").select("id, user_id, workspace_id, kind, prompt, status, result_path, result_mime, result_bytes, post_id, model_id, studio_models(label)")
    .eq("id", o.id).eq("user_id", o.userId).eq("workspace_id", o.workspaceId).maybeSingle();
  if (!g || g.status !== "done" || !g.result_path || !g.result_mime) return { ok: false, error: "No está disponible (¿caducó?)" };
  if (g.post_id) {
    const { data: existing } = await admin.from("social_posts").select("id").eq("id", g.post_id).eq("workspace_id", o.workspaceId).maybeSingle();
    if (existing) return { ok: true, postId: existing.id };
  }
  const mime = g.result_mime;
  if (!["image/jpeg", "image/png", "video/mp4"].includes(mime)) return { ok: false, error: "Este formato no se puede publicar. Descárgalo y conviértelo a JPG." };
  if (Number(g.result_bytes ?? 0) > SOCIAL_MAX_FILE) return { ok: false, error: "El archivo pasa de 50 MB." };
  const { data: files } = await admin.from("social_post_files").select("size_bytes").eq("workspace_id", o.workspaceId).is("deleted_at", null).limit(5000);
  const used = (files ?? []).reduce((s, f) => s + Number(f.size_bytes), 0);
  if (used + Number(g.result_bytes ?? 0) > STORAGE_LIMIT_BYTES) return { ok: false, error: "No queda espacio para archivos de Redes (máx. 500 MB)." };
  const { data: blob, error: dl } = await admin.storage.from(STUDIO_BUCKET).download(g.result_path);
  if (dl || !blob) return { ok: false, error: "No se pudo leer el archivo" };
  const label = (g.studio_models as unknown as { label: string } | null)?.label ?? g.model_id;
  const { data: post, error } = await admin.from("social_posts").insert({
    workspace_id: o.workspaceId, user_id: o.userId, title: `Generado con IA · ${label}`.slice(0, 120),
    media_kind: g.kind === "video" ? "reel" : "image",
    notes: `Generado con IA en el Estudio (${label}). Si lo publicas, puedes marcarlo como «contenido generado con IA» en la red.\n\nTexto que se pidió: ${g.prompt}`.slice(0, 5000),
  }).select("id").single();
  if (error || !post) return { ok: false, error: "No se pudo crear el borrador" };
  const path = `${o.workspaceId}/${post.id}/${Date.now()}-ia.${EXT[mime]}`;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const { error: up } = await admin.storage.from(SOCIAL_BUCKET).upload(path, bytes, { contentType: mime });
  if (up) { await admin.from("social_posts").delete().eq("id", post.id); return { ok: false, error: "No se pudo copiar el archivo" }; }
  await admin.from("social_post_files").insert({ workspace_id: o.workspaceId, user_id: o.userId, post_id: post.id, path, mime, size_bytes: bytes.byteLength, position: 0 });
  await admin.from("studio_generations").update({ post_id: post.id }).eq("id", g.id);
  return { ok: true, postId: post.id };
}

/** Sube la imagen de referencia de la persona a SU carpeta del bucket (nunca se piden URLs de fuera). */
export async function uploadReference(admin: AdminClient, o: { userId: string; workspaceId: string; bytes: Uint8Array; mime: "image/jpeg" | "image/png" | "image/webp" }): Promise<string> {
  const path = `${o.workspaceId}/${o.userId}/ref/${crypto.randomUUID()}.${EXT[o.mime]}`;
  const { error } = await admin.storage.from(STUDIO_BUCKET).upload(path, o.bytes, { contentType: o.mime });
  if (error) throw new Error(error.message);
  return path;
}
