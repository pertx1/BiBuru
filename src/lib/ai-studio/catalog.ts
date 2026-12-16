/**
 * Estudio IA · catálogo de modelos (lógica pura, sin Zod: vale en servidor y en cliente).
 * La tabla `studio_models` guarda precio, duraciones, formatos y si está activo; aquí vive CÓMO se le pide cada modelo
 * a fal.ai (`style`) y cómo se lee lo que devuelve. Parámetros comprobados el 16/12/2026 en https://fal.ai/models/<id>/llms.txt.
 */
export type StudioKind = "image" | "video";
export type Aspect = "9:16" | "1:1" | "16:9";
export const ASPECTS: Aspect[] = ["9:16", "1:1", "16:9"];
export const ASPECT_LABEL: Record<Aspect, string> = { "9:16": "Vertical 9:16", "1:1": "Cuadrado 1:1", "16:9": "Horizontal 16:9" };
export type InputStyle = "flux" | "nano" | "seedream" | "ideogram" | "kling" | "veo" | "minimax" | "wan" | "seedance";
export type PriceUnit = "image" | "megapixel" | "second";

/** Estilos cuyo formato de petición está comprobado. Los demás no se pueden activar (precio o parámetros sin confirmar). */
export const SUPPORTED_STYLES: InputStyle[] = ["flux", "nano", "seedream", "kling", "veo", "minimax", "wan"];

export type StudioModel = {
  id: string; kind: StudioKind; label: string; description: string; style: InputStyle;
  endpoint: string | null; endpointI2v: string | null;
  unit: PriceUnit; usdMicroPerUnit: number | null; creditsPerUnit: number | null;
  durations: number[]; aspects: Aspect[]; active: boolean; sort: number;
  priceCheckedOn: string | null; priceSource: string | null; note: string | null;
};

/** Fila de la base de datos → modelo (nunca confiar en lo guardado: formatos desconocidos fuera). */
export function modelFromRow(r: {
  id: string; kind: string; label: string; description: string; style: string; endpoint: string | null; endpoint_i2v: string | null;
  unit: string; usd_micro_per_unit: number | null; credits_per_unit: number | null; durations: number[]; aspects: string[]; active: boolean; sort: number;
  price_checked_on: string | null; price_source: string | null; note: string | null;
}): StudioModel {
  return {
    id: r.id, kind: r.kind === "video" ? "video" : "image", label: r.label, description: r.description, style: r.style as InputStyle,
    endpoint: r.endpoint, endpointI2v: r.endpoint_i2v, unit: (["image", "megapixel", "second"].includes(r.unit) ? r.unit : "image") as PriceUnit,
    usdMicroPerUnit: r.usd_micro_per_unit, creditsPerUnit: r.credits_per_unit,
    durations: (r.durations ?? []).filter((d) => Number.isInteger(d) && d > 0 && d <= 30).sort((a, b) => a - b),
    aspects: ASPECTS.filter((a) => (r.aspects ?? []).includes(a)), active: r.active, sort: r.sort,
    priceCheckedOn: r.price_checked_on, priceSource: r.price_source, note: r.note,
  };
}

/** ¿Se puede usar? Activo, con precio, con un formato de petición conocido y con algún formato de salida. */
export function modelUsable(m: StudioModel): boolean {
  return m.active && m.usdMicroPerUnit != null && SUPPORTED_STYLES.includes(m.style) && !!(m.endpoint || m.endpointI2v) && m.aspects.length > 0
    && (m.kind === "image" || m.durations.length > 0);
}
/** Vídeo que solo funciona desde una imagen (p. ej. Wan). */
export const needsReference = (m: StudioModel) => m.kind === "video" && !m.endpoint && !!m.endpointI2v;
/** Acepta imagen de referencia (solo vídeo: imagen → vídeo). */
export const acceptsReference = (m: StudioModel) => m.kind === "video" && !!m.endpointI2v;
export function endpointFor(m: StudioModel, withRef: boolean): string | null {
  return withRef ? m.endpointI2v : m.endpoint;
}

// ------------------------------------------------------------------ tamaño (para los modelos que cobran por megapíxel)
const FLUX_SIZE: Record<Aspect, { name: string; w: number; h: number }> = {
  "9:16": { name: "portrait_16_9", w: 576, h: 1024 },
  "1:1": { name: "square_hd", w: 1024, h: 1024 },
  "16:9": { name: "landscape_16_9", w: 1024, h: 576 },
};
// Seedream 4.5 pide como mínimo 2560×1440 píxeles en total.
const SEEDREAM_SIZE: Record<Aspect, { width: number; height: number }> = {
  "9:16": { width: 1440, height: 2560 }, "1:1": { width: 2048, height: 2048 }, "16:9": { width: 2560, height: 1440 },
};
/** Megapíxeles que se cobran por imagen (hacia arriba: fal.ai cobra por megapíxel empezado). */
export function billedMegapixels(m: StudioModel, aspect: Aspect): number {
  if (m.style === "flux") { const s = FLUX_SIZE[aspect]; return Math.max(1, Math.ceil((s.w * s.h) / 1_000_000)); }
  if (m.style === "seedream") { const s = SEEDREAM_SIZE[aspect]; return Math.max(1, Math.ceil((s.width * s.height) / 1_000_000)); }
  return 1;
}

// ------------------------------------------------------------------ petición a fal.ai
export type GenerationRequest = { prompt: string; aspect: Aspect; duration: number | null; refUrl: string | null };

/**
 * Cuerpo de la petición a la cola de fal.ai. El filtro de seguridad del proveedor va SIEMPRE encendido
 * (`enable_safety_checker: true` o `safety_tolerance` en el nivel más estricto que admite cada modelo) y nunca se reescribe el texto.
 */
export function buildFalInput(m: StudioModel, r: GenerationRequest): Record<string, unknown> {
  const prompt = r.prompt.trim();
  const dur = r.duration ?? m.durations[0] ?? 5;
  const ref = r.refUrl;
  switch (m.style) {
    case "flux":
      return { prompt, image_size: FLUX_SIZE[r.aspect].name, num_images: 1, enable_safety_checker: true };
    case "nano":
      return { prompt, aspect_ratio: r.aspect, num_images: 1, output_format: "jpeg", safety_tolerance: "1" };
    case "seedream":
      return { prompt, image_size: SEEDREAM_SIZE[r.aspect], num_images: 1, max_images: 1, enable_safety_checker: true };
    case "kling":
      return ref
        ? { prompt, start_image_url: ref, duration: String(dur), generate_audio: false, negative_prompt: "blur, distort, and low quality" }
        : { prompt, duration: String(dur), aspect_ratio: r.aspect, generate_audio: false, negative_prompt: "blur, distort, and low quality", enable_safety_checker: true };
    case "veo":
      return { prompt, ...(ref ? { image_url: ref } : {}), duration: `${dur}s`, aspect_ratio: r.aspect === "1:1" ? "9:16" : r.aspect, resolution: "720p", generate_audio: true, auto_fix: false, safety_tolerance: "1" };
    case "minimax":
      return { prompt, ...(ref ? { image_url: ref } : { aspect_ratio: r.aspect }), duration: dur, resolution: "768P", prompt_expansion_mode: "disabled", enable_safety_checker: true };
    case "wan":
      return { prompt, start_image_url: ref, duration: dur, resolution: "720p", aspect_ratio: r.aspect, enable_prompt_expansion: false, enable_safety_checker: true };
    default:
      throw new Error(`Modelo sin formato de petición: ${m.style}`);
  }
}

export type FalOutput = { url: string; mime: string | null } | { blocked: true } | { error: string };

/** Lee la respuesta de fal.ai: la primera imagen o el vídeo. `has_nsfw_concepts` = rechazado por seguridad. */
export function parseFalOutput(kind: StudioKind, json: unknown): FalOutput {
  const o = (json && typeof json === "object" ? json : {}) as Record<string, unknown>;
  if (Array.isArray(o.has_nsfw_concepts) && o.has_nsfw_concepts.some(Boolean)) return { blocked: true };
  if (kind === "image") {
    const img = Array.isArray(o.images) ? (o.images[0] as Record<string, unknown> | undefined) : undefined;
    if (img && typeof img.url === "string") return { url: img.url, mime: typeof img.content_type === "string" ? img.content_type : null };
    return { error: "El modelo no devolvió ninguna imagen" };
  }
  const v = o.video as Record<string, unknown> | undefined;
  if (v && typeof v.url === "string") return { url: v.url, mime: typeof v.content_type === "string" ? v.content_type : "video/mp4" };
  return { error: "El modelo no devolvió ningún vídeo" };
}

/** Tipo de archivo por la cabecera o por los primeros bytes (nunca se guarda algo que no sea imagen o MP4). */
export function sniffMime(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | "video/mp4" | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (b.length >= 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return "video/mp4";
  return null;
}
export const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4" };
