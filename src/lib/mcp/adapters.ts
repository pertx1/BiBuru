import "server-only";
import { formatDate } from "@/lib/dates";
import { ensureCategory, categories, link, type McpCtx } from "./tools";
import { descendantIds, resolveProposed } from "@/lib/categories/tree";

/**
 * Adaptadores de «Ideas y guiones» y «Colaboraciones» para el conector.
 *
 * TODO(ideas/colaboraciones): otras ramas crean las tablas propias (`content_ideas`, colaboraciones). Esta rama no las ve,
 * así que, mientras tanto, cada idea o colaboración se guarda como NOTA en un proyecto fijo («Ideas de contenido» /
 * «Colaboraciones»): no hace falta migración y no choca con esas tablas. Al juntar ramas, sustituir el cuerpo de
 * `saveEntry`/`listEntries` (por tipo) por inserciones/lecturas en sus tablas; las herramientas no cambian.
 */
export type EntryKind = "idea" | "collab";
const PROJECT: Record<EntryKind, { name: string; description: string }> = {
  idea: { name: "Ideas de contenido", description: "Ideas y guiones para publicar, apuntados desde la app o desde tu IA." },
  collab: { name: "Colaboraciones", description: "Marcas y creadores con los que colaboras: qué se acordó, importe, fechas y estado." },
};

export async function saveEntry(c: McpCtx, kind: EntryKind, e: { title: string; body: string; businessId: string | null }): Promise<{ id: string; href: string; project: string }> {
  const cat = await ensureCategory(c, PROJECT[kind].name, { pinned: false, description: PROJECT[kind].description });
  const { data, error } = await c.db.from("notes").insert({ workspace_id: c.workspaceId, user_id: c.userId, title: e.title.slice(0, 200), body: e.body || e.title, category_id: cat.id, business_id: e.businessId }).select("id").single();
  if (error) throw new Error(error.message);
  return { id: data.id, href: link(c, `/notas/${data.id}`), project: cat.path };
}

export async function listEntries(c: McpCtx, kind: EntryKind, limit = 30): Promise<string> {
  const cats = await categories(c);
  const r = resolveProposed(PROJECT[kind].name, cats);
  if (!r.id) return kind === "idea" ? "Aún no hay ideas apuntadas." : "Aún no hay colaboraciones apuntadas.";
  const { data } = await c.db.from("notes").select("id, title, body, updated_at").eq("workspace_id", c.workspaceId).in("category_id", descendantIds(cats, r.id)).order("updated_at", { ascending: false }).limit(limit);
  if (!data?.length) return kind === "idea" ? "Aún no hay ideas apuntadas." : "Aún no hay colaboraciones apuntadas.";
  return data.map((n) => `- ${n.title || "Sin título"} (${formatDate(n.updated_at.slice(0, 10))}) · id: ${n.id}${n.body && n.body !== n.title ? `\n  ${n.body.slice(0, 240).replace(/\n/g, " ")}` : ""}`).join("\n");
}
