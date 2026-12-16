import "server-only";
import { z } from "zod";
import { addDays, formatDate, zonedToUtc } from "@/lib/dates";
import { tiktokModeFor } from "@/lib/social/tiktok-mode";
import { scheduledPostsDeniedFor } from "@/lib/billing/limits-server";
import { IDEA_FORMATS, IDEA_LABELS, IDEA_STATUSES } from "@/lib/ideas/status";
import { listIdeas, netArg, saveIdea } from "./adapters";
import { tool, ToolError, type McpTool } from "./protocol";
import { parseNetworks } from "./rules";
import { businessArg, dayArg, link, today, type McpCtx } from "./tools";

/**
 * Contenido desde la IA: ver, preparar, mover y cancelar publicaciones, e ideas/guiones. Los archivos NO se pueden subir
 * por MCP: programar_publicacion deja un BORRADOR con su fecha y redes, y la persona añade el vídeo y lo programa en la app.
 * Nada se borra: cancelar devuelve la publicación a borrador.
 */
const s = (max: number) => z.string().trim().max(max);
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const STATUS_ES: Record<string, string> = { borrador: "borrador", programada: "programada", publicando: "publicándose", publicada: "publicada", error: "con error" };

function wall(c: McpCtx, iso: string) {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("sv-SE", { timeZone: c.timezone }),
    time: d.toLocaleTimeString("es-ES", { timeZone: c.timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  };
}
const timeArg = (raw: string | undefined) => {
  if (!raw) return undefined;
  const t = raw.trim().replace(/^(\d):/, "0$1:").replace(".", ":");
  if (!HHMM.test(t)) throw new ToolError(`No entiendo la hora «${raw}». Usa 18:30.`);
  return t;
};

async function postOf(c: McpCtx, id: string) {
  const { data } = await c.db.from("social_posts").select("id, title, caption, status, scheduled_at").eq("id", id).eq("workspace_id", c.workspaceId).maybeSingle();
  if (!data) throw new ToolError("No existe esa publicación (mira el id con ver_publicaciones).");
  return data;
}

export const MCP_CONTENT_TOOLS: McpTool<McpCtx>[] = [
  tool({
    name: "ver_publicaciones", title: "Ver publicaciones", readOnly: true,
    description: "Publicaciones de redes (borradores, programadas, publicadas) entre dos fechas, con su id, estado, redes y si les falta el vídeo. Por defecto de hoy a 14 días; sin_fecha = borradores sin fecha.",
    input: z.object({ desde: s(40).optional(), hasta: s(40).optional(), sin_fecha: z.boolean().optional() }),
    async run(c, a) {
      let q = c.db.from("social_posts").select("id, title, caption, status, scheduled_at, social_post_targets(social_accounts(platform)), social_post_files(id, deleted_at)").eq("workspace_id", c.workspaceId);
      if (a.sin_fecha) q = q.is("scheduled_at", null);
      else {
        const from = dayArg(c, a.desde) ?? today(c), to = dayArg(c, a.hasta) ?? addDays(from, 14);
        q = q.gte("scheduled_at", zonedToUtc(from, "00:00", c.timezone).toISOString()).lt("scheduled_at", zonedToUtc(addDays(to, 1), "00:00", c.timezone).toISOString());
      }
      const { data, error } = await q.order("scheduled_at", { ascending: true, nullsFirst: false }).limit(100);
      if (error) throw new Error(error.message);
      if (!data?.length) return "No hay publicaciones en esas fechas.";
      return data.map((p) => {
        const when = p.scheduled_at ? (({ date, time }) => `${formatDate(date)} ${time}`)(wall(c, p.scheduled_at)) : "sin fecha";
        const nets = [...new Set(p.social_post_targets.map((t) => t.social_accounts?.platform).filter(Boolean))].join(" + ") || "sin redes";
        const files = p.social_post_files.filter((f) => !f.deleted_at).length;
        return `- ${when} · ${p.title || p.caption.slice(0, 60) || "Sin título"} · ${STATUS_ES[p.status] ?? p.status} · ${nets}${files || p.status === "publicada" ? "" : " · FALTA el vídeo/foto"} · id: ${p.id}`;
      }).join("\n");
    },
  }),

  tool({
    name: "programar_publicacion", title: "Preparar publicación",
    description: "Prepara una publicación con texto (común o por red), redes, fecha y hora. ANTES confirma con la persona el texto, las redes, el día y la hora. " +
      "Los vídeos/fotos no se pueden subir desde aquí: queda como BORRADOR con su fecha y devuelve el enlace para añadir el archivo y programarla en la app. Díselo a la persona.",
    input: z.object({
      texto: s(2200).default("").describe("Texto común para todas las redes"), hashtags: s(1000).optional(),
      texto_instagram: s(2200).optional(), texto_tiktok: s(2200).optional(),
      redes: z.array(s(20)).max(4).optional().describe("instagram, tiktok o las dos"),
      fecha: s(40).optional().describe("Día de publicación (hoy, mañana, viernes, 2026-12-20…)"), hora: s(5).optional().describe("HH:MM (por defecto 12:00)"),
      tipo: z.enum(["reel", "video", "image", "carousel"]).optional().describe("reel (por defecto), video, image o carousel"),
      titulo: s(120).optional().describe("Nombre interno para reconocerla"), guion: s(5000).optional().describe("Guion o notas para grabar (se guardan en las notas)"),
      negocio: s(120).optional(),
    }),
    async run(c, a) {
      const day = a.fecha ? dayArg(c, a.fecha) : null;
      if (a.fecha && !day) throw new ToolError("Di qué día.");
      const time = timeArg(a.hora) ?? "12:00";
      const businessId = (await businessArg(c, a.negocio)) ?? null;
      const nets = parseNetworks(a.redes);
      if (a.redes?.length && !nets.length) throw new ToolError("Redes: instagram, tiktok o las dos.");
      let accQ = c.db.from("social_accounts").select("id, platform, scopes, username, business_id").eq("workspace_id", c.workspaceId);
      if (nets.length) accQ = accQ.in("platform", nets);
      const { data: accs } = nets.length ? await accQ : { data: [] };
      // Con negocio, sus cuentas; si no tiene, cualquiera de esa red.
      const pick = nets.map((n) => (accs ?? []).filter((x) => x.platform === n)).map((list) => list.find((x) => businessId && x.business_id === businessId) ?? list[0]).filter(Boolean) as NonNullable<typeof accs>;
      const missing = nets.filter((n) => !pick.some((x) => x.platform === n));
      const { data, error } = await c.db.from("social_posts").insert({
        workspace_id: c.workspaceId, user_id: c.userId, business_id: businessId, title: a.titulo || null, caption: a.texto, hashtags: a.hashtags ?? "",
        caption_instagram: a.texto_instagram?.trim() || null, caption_tiktok: a.texto_tiktok?.trim() || null, media_kind: a.tipo ?? "reel",
        scheduled_at: day ? zonedToUtc(day, time, c.timezone).toISOString() : null, notes: a.guion || null, status: "borrador",
      }).select("id").single();
      if (error) throw new Error(error.message);
      if (pick.length) {
        const { error: e2 } = await c.db.from("social_post_targets").insert(pick.map((x) => ({ workspace_id: c.workspaceId, user_id: c.userId, post_id: data.id, account_id: x.id, mode: x.platform === "tiktok" ? tiktokModeFor(x.scopes) : "direct" })));
        if (e2) console.error("[mcp] destinos:", e2.message);
      }
      // Las publicaciones que prepara la IA cuentan en el límite del plan en cuanto se programan (savePost): se avisa ya.
      const full = day ? await scheduledPostsDeniedFor(c.db, { userId: c.userId, workspaceId: c.workspaceId, timezone: c.timezone, monthOf: day }) : null;
      return [
        `Publicación preparada como BORRADOR${day ? ` para el ${formatDate(day)} a las ${time}` : " (sin fecha)"}${pick.length ? ` en ${pick.map((x) => `${x.platform}${x.username ? ` @${x.username}` : ""}`).join(" y ")}` : ""}.`,
        missing.length ? `No hay cuenta conectada de ${missing.join(" ni ")}: se conecta en Ajustes → Redes.` : "",
        "Falta el vídeo o las fotos: no se pueden subir desde aquí. Añádelos en la app y pulsa «Programar»:",
        full ? `Ojo: ${full.error}` : "",
        link(c, `/redes?abrir=${data.id}`), `id: ${data.id}`,
      ].filter(Boolean).join("\n");
    },
  }),

  tool({
    name: "mover_publicacion", title: "Mover publicación",
    description: "Cambia el día y/o la hora de una publicación (borrador o programada). Necesita el id (ver_publicaciones).",
    input: z.object({ id: z.uuid(), fecha: s(40).optional(), hora: s(5).optional() }),
    async run(c, a) {
      if (!a.fecha && !a.hora) throw new ToolError("Di la nueva fecha, la nueva hora o las dos.");
      const p = await postOf(c, a.id);
      if (p.status === "publicando" || p.status === "publicada") throw new ToolError("Esa publicación ya ha salido o está saliendo: no se puede mover.");
      const cur = p.scheduled_at ? wall(c, p.scheduled_at) : null;
      const day = a.fecha ? dayArg(c, a.fecha) : cur?.date;
      if (!day) throw new ToolError("Esa publicación no tiene fecha: dime el día.");
      const time = timeArg(a.hora) ?? cur?.time ?? "12:00";
      const at = zonedToUtc(day, time, c.timezone);
      if (p.status === "programada" && at.getTime() < Date.now() - 60_000) throw new ToolError("Esa hora ya ha pasado: elige una futura.");
      // Igual que en la app: una programada que cambia de mes cuenta en el límite de publicaciones de ese mes.
      if (p.status === "programada") {
        const denied = await scheduledPostsDeniedFor(c.db, { userId: c.userId, workspaceId: c.workspaceId, timezone: c.timezone, monthOf: day, excludePostId: p.id });
        if (denied) throw new ToolError(denied.error);
      }
      const { error } = await c.db.from("social_posts").update({ scheduled_at: at.toISOString() }).eq("id", p.id).eq("workspace_id", c.workspaceId);
      if (error) throw new Error(error.message);
      return `Movida al ${formatDate(day)} a las ${time} (${STATUS_ES[p.status]}).\n${link(c, `/redes?abrir=${p.id}`)}`;
    },
  }),

  tool({
    name: "cancelar_publicacion", title: "Cancelar publicación",
    description: "Cancela una publicación programada: vuelve a borrador (no se borra, conserva texto, fecha y archivos). Confirma antes con la persona.",
    input: z.object({ id: z.uuid() }),
    async run(c, a) {
      const p = await postOf(c, a.id);
      if (p.status === "publicada" || p.status === "publicando") throw new ToolError("Ya ha salido o está saliendo: no se puede cancelar.");
      if (p.status === "borrador") return "Ya era un borrador: no saldrá hasta que se programe.";
      const { error } = await c.db.from("social_posts").update({ status: "borrador" }).eq("id", p.id).eq("workspace_id", c.workspaceId).in("status", ["programada", "error"]);
      if (error) throw new Error(error.message);
      await c.db.from("social_post_targets").update({ status: "pendiente", next_try_at: null }).eq("post_id", p.id).eq("workspace_id", c.workspaceId).in("status", ["pendiente", "error"]);
      return `Cancelada: «${p.title || p.caption.slice(0, 60) || "publicación"}» vuelve a borrador y no saldrá.\n${link(c, `/redes?abrir=${p.id}`)}`;
    },
  }),

  tool({
    name: "apuntar_idea", title: "Apuntar idea o guion",
    description: "Guarda una idea de contenido en «Ideas» (Redes). Si hay guion, mejor por partes: gancho (primeros segundos), guion (desarrollo) y cierre (llamada a la acción); con guion queda en «Guion».",
    input: z.object({
      titulo: s(140).min(1), gancho: s(300).optional(), guion: s(3000).optional().describe("Desarrollo del guion o pasos"), cierre: s(300).optional().describe("Llamada a la acción"),
      notas: s(4000).optional(), red: s(20).optional().describe("instagram, tiktok, youtube u otra"),
      formato: z.enum(IDEA_FORMATS).optional().describe("reel, carrusel, story, post, video o directo"), etiquetas: z.array(s(30)).max(10).optional(), negocio: s(120).optional(),
    }),
    async run(c, a) {
      const businessId = (await businessArg(c, a.negocio)) ?? null;
      const r = await saveIdea(c, { title: a.titulo, notes: a.notas, hook: a.gancho, body: a.guion, cta: a.cierre, network: netArg(a.red), format: a.formato ?? null, tags: a.etiquetas, businessId });
      return `Idea guardada en Ideas (${IDEA_LABELS[r.status]}): «${a.titulo}». Desde la app se pasa a borrador con un toque.\nid: ${r.id}\n${r.href}`;
    },
  }),

  tool({
    name: "ver_ideas", title: "Ver ideas de contenido", readOnly: true,
    description: "Las ideas de contenido y sus guiones (las más recientes primero). estado: idea, guion, grabado o programado.",
    input: z.object({ limite: z.number().int().min(1).max(100).default(30), estado: z.enum(IDEA_STATUSES).optional() }),
    async run(c, a) { return listIdeas(c, { limit: a.limite, status: a.estado }); },
  }),
];
