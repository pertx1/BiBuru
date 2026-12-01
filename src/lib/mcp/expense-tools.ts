import "server-only";
import { z } from "zod";
import { ActionError, resolveBusiness, resolveExpense } from "@/lib/ai/actors";
import { formatDate } from "@/lib/dates";
import { equalSplit, formatPercent, parsePercent, splitError, splitShares, type Split } from "@/lib/expenses/split";
import { formatEUR } from "@/lib/money";
import { normalizeText } from "@/lib/production/text";
import { tool, ToolError, type McpTool } from "./protocol";
import { actor, dayArg, link, type McpCtx } from "./tools";

/**
 * Apuntar gastos desde Claude. Es la única herramienta que escribe dinero: Claude debe confirmar con la persona importe,
 * negocio y reparto antes de llamarla (así lo dice la descripción). Se apunta un solo gasto; con reparto, cada negocio
 * cuenta su parte (igual que en la app). No borra ni edita gastos: eso se hace en la app con el enlace que devuelve.
 */
const s = (max: number) => z.string().trim().max(max);
const amountSchema = z.union([z.number().positive().max(1_000_000), s(20).min(1)]).describe("Importe en euros: 12.5 o «12,50»");

/** «12,50» / «12.50» / «1.234,56» / 12.5 → céntimos. */
export function amountToCents(v: number | string): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v > 0 ? Math.round(v * 100) : null;
  let t = v.replace(/€|eur(os)?/gi, "").replace(/\s/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, "");
  t = t.replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const c = Math.round(Number(t) * 100);
  return c > 0 && c <= 100_000_000 ? c : null;
}

export const MCP_EXPENSE_TOOLS: McpTool<McpCtx>[] = [
  tool({
    name: "apuntar_gasto", title: "Apuntar gasto",
    description: "Apunta un gasto en BiBuru. ANTES de llamarla, confirma con la persona el importe, el negocio (o el reparto) y la fecha. " +
      "Sin negocio pero con reparto, se apunta en «Gastos generales». Reparto: lista de negocios con porcentaje (deben sumar 100) o sin porcentajes para repartir a partes iguales. " +
      "Categoría por nombre (si no existe, se crea). repetir = cada semana/mes/año (se genera solo).",
    input: z.object({
      importe: amountSchema,
      concepto: s(120).min(1).describe("Qué es: «Alquiler local», «Gasolina»…"),
      negocio: s(120).optional().describe("Negocio al que va entero (si no se reparte)"),
      reparto: z.array(z.object({ negocio: s(120).min(1), porcentaje: z.union([z.number().positive().max(100), s(10)]).optional() })).min(2).max(20).optional()
        .describe("Repartir entre negocios: [{negocio, porcentaje}] (sin porcentaje = a partes iguales)"),
      fecha: s(40).optional().describe("hoy (por defecto), ayer, 2026-11-30, 30/11/2026…"),
      categoria: s(60).optional(), proveedor: s(120).optional(), metodo_pago: s(40).optional().describe("Tarjeta, Bizum, efectivo…"),
      repetir: z.enum(["semanal", "mensual", "anual"]).optional(),
    }),
    async run(c, a) {
      const cents = amountToCents(a.importe);
      if (!cents) throw new ToolError("El importe no es válido: pon por ejemplo 12,50.");
      const date = a.fecha ? dayArg(c, a.fecha) : null;
      const who = actor(c);

      // Reparto: negocios y porcentajes (o a partes iguales).
      let splits: (Split & { name: string })[] = [];
      if (a.reparto) {
        const bizs = await Promise.all(a.reparto.map((r) => resolveBusiness(who, r.negocio)));
        const missing = a.reparto.find((_, i) => !bizs[i]);
        if (missing) throw new ToolError(`No encuentro el negocio «${missing.negocio}».`);
        const given = a.reparto.map((r) => (r.porcentaje === undefined ? null : parsePercent(String(r.porcentaje))));
        if (given.some((p) => p === null) && given.some((p) => p !== null)) throw new ToolError("Pon porcentaje a todos los negocios del reparto, o a ninguno (a partes iguales).");
        if (a.reparto.some((r, i) => r.porcentaje !== undefined && given[i] === null)) throw new ToolError("Algún porcentaje no es válido (entre 0,01 y 100).");
        const pcts = given.every((p) => p === null) ? equalSplit(bizs.length) : (given as number[]);
        splits = bizs.map((b, i) => ({ business_id: b!.id, name: b!.name, percent_bp: pcts[i] }));
        const bad = splitError(splits);
        if (bad) throw new ToolError(bad);
      }

      // Negocio donde se apunta: el dicho; con reparto y sin negocio, «Gastos generales» (o el primero del reparto).
      let business = a.negocio;
      if (!business) {
        if (!splits.length) throw new ToolError("Dime de qué negocio es el gasto, o cómo se reparte entre negocios.");
        const { data: gen } = await c.db.from("businesses").select("name").eq("workspace_id", c.workspaceId).eq("is_general", true).eq("archived", false).limit(1).maybeSingle();
        business = gen?.name ?? splits[0].name;
      }

      // Categoría: la que exista con ese nombre, o una nueva.
      let category = a.categoria ?? null;
      if (category) {
        const { data: cats } = await c.db.from("expense_categories").select("name").eq("workspace_id", c.workspaceId);
        const q = normalizeText(category);
        const hit = cats?.find((x) => normalizeText(x.name) === q) ?? cats?.find((x) => normalizeText(x.name).includes(q) || q.includes(normalizeText(x.name)));
        if (hit) category = hit.name;
        else {
          const { error } = await c.db.from("expense_categories").insert({ workspace_id: c.workspaceId, user_id: c.userId, name: category.charAt(0).toUpperCase() + category.slice(1) });
          if (error && error.code !== "23505") throw new Error(error.message);
        }
      }

      let r;
      try {
        r = await resolveExpense(who, { business, amount_eur: cents / 100, concept: a.concepto, category, supplier: a.proveedor ?? null, payment_method: a.metodo_pago ?? null, date });
      } catch (e) { throw new ToolError(e instanceof ActionError ? e.message : "No se pudo preparar el gasto."); }
      const recurrence = a.repetir ? ({ semanal: "weekly", mensual: "monthly", anual: "yearly" } as const)[a.repetir] : null;
      const { data, error } = await c.db.from("expenses").insert({
        workspace_id: c.workspaceId, user_id: c.userId, business_id: r.business.id, expense_date: r.date, concept: r.concept, category_id: r.category?.id ?? null,
        amount_cents: r.amount_cents, supplier: r.supplier, payment_method: r.payment_method, recurrence,
      }).select("id").single();
      if (error) throw new Error(error.message);
      if (splits.length) {
        const { error: se } = await c.db.from("expense_splits").insert(splits.map((x) => ({ workspace_id: c.workspaceId, user_id: c.userId, expense_id: data.id, business_id: x.business_id, percent_bp: x.percent_bp })));
        if (se) { await c.db.from("expenses").delete().eq("id", data.id).eq("workspace_id", c.workspaceId); throw new Error(se.message); }
      }
      const shares = splits.length ? splitShares(r.amount_cents, splits).map((x) => `${splits.find((y) => y.business_id === x.business_id)?.name} ${formatPercent(x.percent_bp)} = ${formatEUR(x.amount_cents)}`).join(", ") : "";
      return [
        `Gasto apuntado: ${r.concept ?? "Gasto"} · ${formatEUR(r.amount_cents)} · ${formatDate(r.date)} · en ${r.business.name}${r.category ? ` · ${r.category.name}` : ""}${r.supplier ? ` · ${r.supplier}` : ""}${recurrence ? ` · se repite ${a.repetir}` : ""}`,
        shares ? `Reparto: ${shares}` : "",
        `Para cambiarlo o borrarlo: ${link(c, `/negocios/${r.business.id}/gastos?abrir=${data.id}`)}`,
      ].filter(Boolean).join("\n");
    },
  }),
];
