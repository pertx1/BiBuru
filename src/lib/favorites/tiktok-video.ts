/**
 * Datos públicos de un TikTok por la vía OFICIAL: el oEmbed de TikTok (https://developers.tiktok.com/doc/embed-videos),
 * que da título, autor y portada de cualquier vídeo público. No se baja el vídeo: TikTok no tiene API para eso y
 * bajarlo desde la página o servicios como tikwm.com va contra sus condiciones (decisión del 14/12: «100 % legal»).
 * Para que la IA vea el vídeo entero, la persona lo sube ella misma («Subir el vídeo»).
 * Solo se contacta con www.tiktok.com, con tiempo máximo y sin seguir redirecciones (anti-SSRF).
 */
type Fetch = typeof fetch;
export type TiktokInfo = { title: string | null; author: string | null; cover: string | null };

const OEMBED = "https://www.tiktok.com/oembed";

/** Enlaces de vídeo de TikTok que acepta el oEmbed (`/@usuario/video/<número>`). */
export function isTiktokVideoUrl(raw: string): boolean {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  return u.protocol === "https:" && !u.username && !u.port && /(^|\.)tiktok\.com$/i.test(u.hostname) && /\/video\/\d+/.test(u.pathname);
}

const str = (v: unknown) => (typeof v === "string" && v.startsWith("https://") ? v : null);
const txt = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Respuesta del oEmbed: `title`, `author_unique_id` (o `author_name`) y `thumbnail_url`. */
export function parseOembed(json: unknown): TiktokInfo | null {
  const j = json as { title?: unknown; author_unique_id?: unknown; author_name?: unknown; thumbnail_url?: unknown } | null;
  if (!j || typeof j !== "object") return null;
  const info: TiktokInfo = {
    title: txt(j.title, 300),
    author: txt(j.author_unique_id, 200) ?? txt(j.author_name, 200),
    cover: str(j.thumbnail_url),
  };
  return info.title || info.author || info.cover ? info : null;
}

/**
 * Solo pruebas locales (scripts/e2e): manda la petición a un TikTok falso (`https://host/ruta` → `<base>/host/ruta`).
 * Nunca se activa en Vercel.
 */
function target(url: string): string {
  const base = process.env.TIKTOK_FETCH_TEST_BASE;
  if (!base || process.env.VERCEL) return url;
  const u = new URL(url);
  return `${base}/${u.hostname}${u.pathname}${u.search}`;
}

/** Título, autor y portada de un TikTok público; null si no se puede (privado, borrado, enlace no válido). */
export async function fetchTiktokInfo(pageUrl: string, o: { f?: Fetch } = {}): Promise<TiktokInfo | null> {
  if (!isTiktokVideoUrl(pageUrl)) return null;
  const f = o.f ?? fetch;
  const res = await f(target(`${OEMBED}?url=${encodeURIComponent(pageUrl)}`), {
    redirect: "error", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) return null;
  return parseOembed(await res.json().catch(() => null));
}
