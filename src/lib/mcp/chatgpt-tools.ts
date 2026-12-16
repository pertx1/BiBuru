import "server-only";
import { z } from "zod";
import { formatDate } from "@/lib/dates";
import { formatEUR } from "@/lib/money";
import { tool, ToolError, type McpTool } from "./protocol";
import { docId, docPath, parseDocId, type DocKind } from "./rules";
import { link, type McpCtx } from "./tools";

/**
 * `search` y `fetch` con el formato que piden ChatGPT «deep research» y el conocimiento de empresa (y que usan algunos
 * clientes MCP para «buscar en tus datos»): resultado = UN texto con JSON. En el modo desarrollador de ChatGPT el resto de
 * herramientas también sirven; estas dos son el mínimo para los modos de solo lectura. Solo leen.
 */
const KINDS = new Set<DocKind>(["note", "task", "order", "expense", "video"]);
const KIND_ES: Record<DocKind, string> = { note: "Nota", task: "Tarea", order: "Pedido", expense: "Gasto", video: "Vídeo" };

export const MCP_CHATGPT_TOOLS: McpTool<McpCtx>[] = [
  tool({
    name: "search", title: "Buscar (ChatGPT)", readOnly: true,
    description: "Busca en BiBuru (notas, tareas, pedidos, gastos y vídeos guardados). Devuelve JSON {results:[{id,title,url}]}; usa fetch con el id para leer uno entero.",
    input: z.object({ query: z.string().trim().min(1).max(200) }),
    async run(c, a) {
      const { data, error } = await c.db.rpc("search_all", { ws: c.workspaceId, q: a.query, max_rows: 20 });
      if (error) throw new Error(error.message);
      const results = (data ?? []).filter((r) => KINDS.has(r.kind as DocKind)).map((r) => ({
        id: docId(r.kind as DocKind, r.id), title: `${KIND_ES[r.kind as DocKind]}: ${r.title}${r.happened_on ? ` (${formatDate(r.happened_on)})` : ""}`,
        url: link(c, docPath(r.kind as DocKind, r.id, r.business_id || null)),
      }));
      return JSON.stringify({ results });
    },
  }),

  tool({
    name: "fetch", title: "Leer un resultado (ChatGPT)", readOnly: true,
    description: "Lee entero un resultado de search por su id (p. ej. «note:…», «order:…»). Devuelve JSON {id,title,text,url,metadata}.",
    input: z.object({ id: z.string().trim().min(3).max(60) }),
    async run(c, a) {
      const ref = parseDocId(a.id);
      if (!ref) throw new ToolError("Id no válido: usa el que devuelve search.");
      const ws = c.workspaceId;
      let doc: { title: string; text: string; business: string | null; meta: Record<string, string> } | null = null;
      if (ref.kind === "note") {
        const { data } = await c.db.from("notes").select("title, body, updated_at, business_id").eq("id", ref.id).eq("workspace_id", ws).maybeSingle();
        if (data) doc = { title: data.title || "Nota", text: data.body, business: data.business_id, meta: { actualizada: data.updated_at.slice(0, 10) } };
      } else if (ref.kind === "task") {
        const { data } = await c.db.from("tasks").select("title, notes, due_date, due_time, status, business_id").eq("id", ref.id).eq("workspace_id", ws).maybeSingle();
        if (data) doc = { title: data.title, text: [data.due_date ? `Fecha: ${formatDate(data.due_date)}${data.due_time ? ` ${data.due_time.slice(0, 5)}` : ""}` : "Sin fecha", `Estado: ${data.status === "done" ? "hecha" : "pendiente"}`, data.notes ?? ""].filter(Boolean).join("\n"), business: data.business_id, meta: { estado: data.status } };
      } else if (ref.kind === "order") {
        const { data } = await c.db.from("orders").select("customer, order_date, channel, status, total_cents, due_cents, notes, business_id, order_items(product_name, color, size, quantity, unit_price_cents)").eq("id", ref.id).eq("workspace_id", ws).maybeSingle();
        if (data) doc = {
          title: `Pedido de ${data.customer ?? "sin cliente"} (${formatDate(data.order_date)})`, business: data.business_id, meta: { estado: data.status },
          text: [`Total: ${formatEUR(data.total_cents)} · Pendiente de cobro: ${formatEUR(Number(data.due_cents ?? 0))}`, data.channel ? `Canal: ${data.channel}` : "",
            ...data.order_items.map((i) => `- ${i.quantity}× ${i.product_name}${i.color ? ` ${i.color}` : ""}${i.size ? ` ${i.size}` : ""} a ${formatEUR(i.unit_price_cents)}`), data.notes ?? ""].filter(Boolean).join("\n"),
        };
      } else if (ref.kind === "expense") {
        const { data } = await c.db.from("expenses").select("concept, amount_cents, expense_date, supplier, business_id").eq("id", ref.id).eq("workspace_id", ws).maybeSingle();
        if (data) doc = { title: `Gasto: ${data.concept ?? "sin concepto"}`, text: `${formatEUR(data.amount_cents)} el ${formatDate(data.expense_date)}${data.supplier ? ` · ${data.supplier}` : ""}`, business: data.business_id, meta: {} };
      } else {
        const { data } = await c.db.from("saved_videos").select("title, url, summary, notes").eq("id", ref.id).eq("workspace_id", ws).maybeSingle();
        if (data) doc = { title: data.title, text: [data.url, data.summary ?? "", data.notes ?? ""].filter(Boolean).join("\n\n"), business: null, meta: {} };
      }
      if (!doc) throw new ToolError("No existe en BiBuru.");
      return JSON.stringify({ id: a.id, title: doc.title, text: doc.text, url: link(c, docPath(ref.kind, ref.id, doc.business)), metadata: { tipo: KIND_ES[ref.kind], ...doc.meta } });
    },
  }),
];
