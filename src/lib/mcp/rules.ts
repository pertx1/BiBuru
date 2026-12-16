/**
 * Reglas puras de las herramientas nuevas del conector (ventas, contenido, ruta): sin base de datos ni Zod, con tests.
 */
import { ORDER_STATUSES, type OrderStatus } from "@/lib/constants";
import { normalizeText } from "@/lib/production/text";

export type Article = { key: string; label: string; quantity: number };

/**
 * Artículo del stock por lo que diga la persona («camiseta negra M», «DTF Luna», «bolsas»): primero el nombre exacto,
 * luego los que contienen todas las palabras. Varias coincidencias = hay que preguntar (no se adivina).
 */
export function matchArticle(query: string, list: Article[]): { hit: Article } | { many: Article[] } | { none: true } {
  const q = normalizeText(query);
  if (!q) return { none: true };
  const exact = list.filter((a) => normalizeText(a.label) === q);
  if (exact.length === 1) return { hit: exact[0] };
  const words = q.split(" ");
  const all = list.filter((a) => { const l = ` ${normalizeText(a.label)} `; return words.every((w) => l.includes(` ${w} `) || (w.length >= 3 && l.includes(w))); });
  if (all.length === 1) return { hit: all[0] };
  if (all.length > 1) return { many: all };
  return { none: true };
}

/** Estado de pedido por palabras («enviado», «en el paquete», «cancelar»…). null si no se entiende. */
export function parseOrderStatus(raw: string): OrderStatus | null {
  const t = normalizeText(raw).replace(/[_-]/g, " ");
  if ((ORDER_STATUSES as readonly string[]).includes(t.replace(/ /g, "_"))) return t.replace(/ /g, "_") as OrderStatus;
  if (/cancel/.test(t)) return "cancelado";
  if (/sin llegar|no ha llegado|no llego|perdid/.test(t)) return "sin_llegar";
  if (/envi|mandad|entregad/.test(t)) return "enviado";
  if (/paquete|empaquet|embalad/.test(t)) return "en_paquete";
  if (/en casa|hecho|terminad|listo/.test(t)) return "en_casa";
  if (/sin hacer|pendiente|por hacer/.test(t)) return "sin_hacer";
  return null;
}

/** Redes de una publicación («instagram», «tiktok», «ig», «las dos»…). */
export type Network = "instagram" | "tiktok";
export function parseNetworks(raw: string[] | undefined): Network[] {
  const out = new Set<Network>();
  for (const r of raw ?? []) {
    const t = normalizeText(r);
    if (/ambas|las dos|todas|both/.test(t)) { out.add("instagram"); out.add("tiktok"); }
    if (/insta|^ig$|reels?/.test(t)) out.add("instagram");
    if (/tik ?tok|^tt$/.test(t)) out.add("tiktok");
  }
  return [...out];
}

/** Paso de la guía de una misión dicho por la persona (1 = el primero) → índice guardado (0…). */
export function stepIndex(n: number, steps: number): number | null {
  return Number.isInteger(n) && n >= 1 && n <= steps ? n - 1 : null;
}

/** Resultados de `search`/`fetch` (formato que piden ChatGPT «deep research» y el conocimiento de empresa). */
export type DocKind = "note" | "task" | "order" | "expense" | "video";
const DOC_KINDS: DocKind[] = ["note", "task", "order", "expense", "video"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const docId = (kind: DocKind, id: string) => `${kind}:${id}`;
export function parseDocId(raw: string): { kind: DocKind; id: string } | null {
  const [kind, id] = raw.trim().split(":");
  return DOC_KINDS.includes(kind as DocKind) && UUID.test(id ?? "") ? { kind: kind as DocKind, id } : null;
}
/** Dirección de la app donde se abre cada cosa. */
export function docPath(kind: DocKind, id: string, businessId: string | null): string {
  switch (kind) {
    case "note": return `/notas/${id}`;
    case "task": return `/tareas/${id}`;
    case "video": return `/favoritos?abrir=${id}`;
    case "order": return businessId ? `/negocios/${businessId}/pedidos?abrir=${id}` : "/negocios";
    case "expense": return businessId ? `/negocios/${businessId}/gastos?abrir=${id}` : "/negocios";
  }
}
