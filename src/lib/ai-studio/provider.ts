import "server-only";
import { assertPublicUrl } from "@/lib/net/safe-fetch";
import { parseFalOutput, sniffMime, type FalOutput, type StudioKind } from "./catalog";

/**
 * Proveedor de imagen y vídeo del Estudio IA. Hoy solo fal.ai (REST de su cola, sin SDK); la interfaz deja añadir otro
 * (p. ej. Replicate) sin tocar el resto. La clave `FAL_KEY` solo vive en el servidor y nunca se imprime.
 * `AI_STUDIO_TEST_BASE` (solo pruebas locales, ignorada en Vercel) manda todo a un fal.ai falso (`scripts/e2e/fake-fal.mjs`).
 */
export type SubmitResult = { requestId: string; statusUrl: string; responseUrl: string };
export type PollResult =
  | { state: "queued" | "running" }
  | { state: "done"; output: FalOutput }
  | { state: "failed"; error: string; blocked: boolean };
export type Downloaded = { bytes: Uint8Array; mime: "image/jpeg" | "image/png" | "image/webp" | "video/mp4" };

export interface StudioProvider {
  readonly name: string;
  configured(): boolean;
  submit(endpoint: string, input: Record<string, unknown>): Promise<SubmitResult>;
  poll(job: { statusUrl: string; responseUrl: string }, kind: StudioKind): Promise<PollResult>;
  download(url: string): Promise<Downloaded>;
}

export class ProviderError extends Error {
  constructor(message: string, readonly status = 0) { super(message); }
}

const FAL_QUEUE = "https://queue.fal.run";
/** Hosts de los que se aceptan resultados (CDN de fal.ai). Cualquier otro se rechaza (anti-SSRF). */
const RESULT_HOSTS = ["fal.media", "fal.run", "fal.ai"];
const MAX_RESULT_BYTES = 100 * 1024 * 1024;

function testBase(): string | null {
  const t = process.env.AI_STUDIO_TEST_BASE;
  return t && !process.env.VERCEL ? t.replace(/\/+$/, "") : null;
}
const queueBase = () => testBase() ?? FAL_QUEUE;
const falKey = () => process.env.FAL_KEY?.trim() || null;

/** Solo URLs de la propia cola (las de estado y resultado vienen de fal.ai; nunca se llama a otro sitio con la clave). */
export function isQueueUrl(raw: string, base = queueBase()): boolean {
  try {
    const u = new URL(raw), b = new URL(base);
    return u.origin === b.origin && !u.username && !u.password;
  } catch { return false; }
}
/** ¿Es del CDN de resultados de fal.ai (o del fal.ai falso de las pruebas)? */
export function isResultUrl(raw: string, test = testBase()): boolean {
  try {
    const u = new URL(raw);
    if (test && u.origin === new URL(test).origin) return true;
    if (u.protocol !== "https:" || u.username || u.password) return false;
    return RESULT_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))
      || (u.hostname === "storage.googleapis.com" && u.pathname.startsWith("/falserverless/"));
  } catch { return false; }
}

async function falFetch(url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const key = falKey();
  if (!key) throw new ProviderError("El Estudio IA no está configurado", 503);
  return fetch(url, {
    ...init,
    headers: { Authorization: `Key ${key}`, Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
    signal: AbortSignal.timeout(init.timeoutMs ?? 20_000),
    redirect: "error",
  }).catch((e) => { throw new ProviderError(e?.name === "TimeoutError" ? "fal.ai tardó demasiado" : "fal.ai no responde"); });
}

/** Mensaje de error corto y sin datos internos. Los rechazos por contenido se marcan como «bloqueado». */
function falError(status: number, json: unknown): { error: string; blocked: boolean } {
  const text = JSON.stringify(json ?? "").toLowerCase();
  const blocked = text.includes("content_policy") || text.includes("nsfw") || text.includes("safety") || text.includes("moderation");
  if (blocked) return { error: "El proveedor lo rechazó por seguridad", blocked: true };
  if (status === 422) return { error: "El modelo no aceptó la petición", blocked: false };
  if (status === 429) return { error: "El proveedor está saturado, prueba en un rato", blocked: false };
  return { error: `El proveedor falló (${status || "sin respuesta"})`, blocked: false };
}

export const falProvider: StudioProvider = {
  name: "fal",
  configured: () => !!falKey(),
  async submit(endpoint, input) {
    if (!/^[a-z0-9][a-z0-9./_-]{2,120}$/.test(endpoint) || endpoint.includes("..")) throw new ProviderError("Modelo no válido", 400);
    const res = await falFetch(`${queueBase()}/${endpoint}`, { method: "POST", body: JSON.stringify(input) });
    const json = (await res.json().catch(() => ({}))) as { request_id?: string; status_url?: string; response_url?: string };
    if (!res.ok) { const e = falError(res.status, json); throw new ProviderError(e.error, res.status); }
    if (!json.request_id || !json.status_url || !json.response_url || !isQueueUrl(json.status_url) || !isQueueUrl(json.response_url)) {
      throw new ProviderError("Respuesta inesperada del proveedor", 502);
    }
    return { requestId: json.request_id, statusUrl: json.status_url, responseUrl: json.response_url };
  },
  async poll(job, kind) {
    if (!isQueueUrl(job.statusUrl) || !isQueueUrl(job.responseUrl)) return { state: "failed", error: "Petición no válida", blocked: false };
    const res = await falFetch(job.statusUrl, { method: "GET" });
    const st = (await res.json().catch(() => ({}))) as { status?: string; error?: unknown };
    if (!res.ok) {
      // 404/410: la petición ya no existe. Otros errores: se reintenta en la siguiente pasada.
      if (res.status === 404 || res.status === 410) return { state: "failed", error: "El proveedor perdió la petición", blocked: false };
      throw new ProviderError(`Estado no disponible (${res.status})`, res.status);
    }
    if (st.status === "IN_QUEUE") return { state: "queued" };
    if (st.status === "IN_PROGRESS") return { state: "running" };
    if (st.status !== "COMPLETED") return { state: "running" };
    const out = await falFetch(job.responseUrl, { method: "GET" });
    const json = await out.json().catch(() => ({}));
    if (!out.ok) { const e = falError(out.status, json); return { state: "failed", ...e }; }
    return { state: "done", output: parseFalOutput(kind, json) };
  },
  async download(url) {
    if (!isResultUrl(url)) throw new ProviderError("Resultado de un sitio no permitido", 400);
    let current = url;
    for (let hop = 0; hop < 3; hop++) {
      // Fuera de las pruebas, además, el host debe resolver a una IP pública.
      if (!testBase() || new URL(current).origin !== new URL(testBase()!).origin) await assertPublicUrl(current);
      const res = await fetch(current, { redirect: "manual", signal: AbortSignal.timeout(90_000) })
        .catch(() => { throw new ProviderError("No se pudo descargar el resultado"); });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) throw new ProviderError("Redirección sin destino");
        current = new URL(loc, current).toString();
        if (!isResultUrl(current)) throw new ProviderError("Redirección a un sitio no permitido");
        continue;
      }
      if (!res.ok || !res.body) throw new ProviderError(`Descarga fallida (${res.status})`);
      const len = Number(res.headers.get("content-length") ?? 0);
      if (len > MAX_RESULT_BYTES) throw new ProviderError("El resultado es demasiado grande");
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_RESULT_BYTES) { await reader.cancel(); throw new ProviderError("El resultado es demasiado grande"); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(Buffer.concat(chunks.map((c) => Buffer.from(c))));
      const mime = sniffMime(bytes);
      if (!mime) throw new ProviderError("El resultado no es una imagen ni un vídeo");
      return { bytes, mime };
    }
    throw new ProviderError("Demasiadas redirecciones");
  },
};

/** Proveedor que se usa. Un segundo proveedor (Replicate) se elegiría aquí por modelo. */
export function providerFor(name: string): StudioProvider {
  if (name === "fal") return falProvider;
  throw new ProviderError(`Proveedor desconocido: ${name}`);
}
export const studioConfigured = () => falProvider.configured();
