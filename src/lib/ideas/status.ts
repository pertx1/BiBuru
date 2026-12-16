/**
 * Banco de ideas y guiones (para todas las cuentas). Lógica pura, sin Zod: vale en el cliente.
 * Estado: idea › guion › grabado › programado. El guion tiene gancho (0–2 s), desarrollo y llamada a la acción.
 */
export const IDEA_STATUSES = ["idea", "guion", "grabado", "programado"] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];
export const IDEA_LABELS: Record<IdeaStatus, string> = { idea: "Idea", guion: "Guion", grabado: "Grabado", programado: "Programado" };

export const IDEA_NETWORKS = ["instagram", "tiktok", "youtube", "otra"] as const;
export type IdeaNetwork = (typeof IDEA_NETWORKS)[number];
export const IDEA_FORMATS = ["reel", "carrusel", "story", "post", "video", "directo"] as const;
export type IdeaFormat = (typeof IDEA_FORMATS)[number];
export const FORMAT_LABELS: Record<IdeaFormat, string> = { reel: "Reel / vídeo corto", carrusel: "Carrusel", story: "Story", post: "Foto", video: "Vídeo largo", directo: "Directo" };

/** El plan gratis ve hasta estas ideas (las más recientes); el resto, con Básico. */
export const FREE_IDEAS_LIMIT = 10;
export const MAX_TAGS = 10;

export function isIdeaStatus(s: string | null | undefined): s is IdeaStatus {
  return !!s && (IDEA_STATUSES as readonly string[]).includes(s);
}
export function nextIdeaStatus(s: IdeaStatus): IdeaStatus | null {
  const i = IDEA_STATUSES.indexOf(s);
  return i < 0 || i === IDEA_STATUSES.length - 1 ? null : IDEA_STATUSES[i + 1];
}

/** «#moda, Detrás de cámaras ,moda» → ["moda", "detrás de cámaras"] (sin #, en minúscula, sin repetir, máx. 10 de 30). */
export function parseTags(raw: string): string[] {
  const out: string[] = [];
  for (const t of raw.split(/[,\n]/)) {
    const v = t.trim().replace(/^#+/, "").replace(/\s+/g, " ").toLowerCase().slice(0, 30);
    if (v && !out.includes(v)) out.push(v);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

export type ScriptParts = { hook?: string | null; body?: string | null; cta?: string | null };
export const hasScript = (s: ScriptParts) => !!(s.hook?.trim() || s.body?.trim() || s.cta?.trim());

/** Texto del borrador a partir del guion: gancho, desarrollo y llamada a la acción en párrafos (máx. 2.200). */
export function scriptToCaption(i: ScriptParts & { title?: string | null; notes?: string | null }): string {
  const parts = hasScript(i) ? [i.hook, i.body, i.cta] : [i.title, i.notes];
  return parts.map((p) => p?.trim()).filter(Boolean).join("\n\n").slice(0, 2200);
}

/**
 * Lo que ve cada plan: con `ideas` todo; sin él, las FREE_IDEAS_LIMIT más recientes (por creación) y cuántas quedan ocultas.
 * Nunca se borra nada: al pasar a Básico vuelven a verse todas.
 */
export function visibleIdeas<T extends { created_at: string }>(ideas: T[], unlocked: boolean): { shown: T[]; hidden: number } {
  if (unlocked) return { shown: ideas, hidden: 0 };
  const keep = new Set([...ideas].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, FREE_IDEAS_LIMIT));
  const shown = ideas.filter((x) => keep.has(x));
  return { shown, hidden: ideas.length - shown.length };
}
export const canAddIdea = (count: number, unlocked: boolean) => unlocked || count < FREE_IDEAS_LIMIT;

/** Recuento por estado (para las cápsulas de filtro). */
export function countByStatus(ideas: { status: string }[]): Record<IdeaStatus, number> {
  const out = { idea: 0, guion: 0, grabado: 0, programado: 0 };
  for (const i of ideas) if (isIdeaStatus(i.status)) out[i.status]++;
  return out;
}
