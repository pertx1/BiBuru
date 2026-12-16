import "server-only";
import { z } from "zod";
import { addDays, formatDate, nowLocal } from "@/lib/dates";
import type { Json } from "@/lib/supabase/database.types";
import { loadRuta, progressRow, type RutaCtx } from "@/lib/ruta/service";
import { rescheduleTasks, snoozeTask } from "@/lib/tasks/service";
import { DEAL_LABELS, DEAL_STATUSES, DELIVERABLE_KINDS, PAYMENT_METHODS } from "@/lib/collabs/status";
import { formatEUR } from "@/lib/money";
import { findDeal, listDeals, netArg, payDeal, saveDeal } from "./adapters";
import { amountToCents } from "./expense-tools";
import { tool, ToolError, type McpTool } from "./protocol";
import { stepIndex } from "./rules";
import { businessArg, dayArg, link, today, type McpCtx } from "./tools";

/** Tareas (posponer), Ruta (misión actual y pasos) y Colaboraciones. Todo filtrado por el espacio (y la persona) de la clave. */
const s = (max: number) => z.string().trim().max(max);
const rutaCtx = (c: McpCtx): RutaCtx => ({ db: c.db, workspaceId: c.workspaceId, userId: c.userId, timezone: c.timezone });

export const MCP_MORE_TOOLS: McpTool<McpCtx>[] = [
  tool({
    name: "posponer_tarea", title: "Posponer tarea",
    description: "Pospone una tarea pendiente: a otro día (hasta = «mañana», «lunes», 2026-12-20…; por defecto, mañana) o solo el aviso 15 o 60 minutos (minutos). Necesita el id (listar_tareas).",
    input: z.object({ id: z.uuid(), hasta: s(40).optional(), dias: z.number().int().min(1).max(365).optional().describe("Días a sumar a la fecha actual de la tarea"), minutos: z.union([z.literal(15), z.literal(60)]).optional() }),
    async run(c, a) {
      const ctx = { supabase: c.db, workspaceId: c.workspaceId, userId: c.userId, timezone: c.timezone };
      if (a.minutos) {
        const at = await snoozeTask(ctx, a.id, a.minutos);
        if (!at) throw new ToolError("No hay ninguna tarea pendiente con ese id.");
        return `Te vuelvo a avisar a las ${nowLocal(new Date(at), c.timezone).time.slice(0, 5)}.`;
      }
      const { data: t } = await c.db.from("tasks").select("id, title, due_date, status").eq("id", a.id).eq("workspace_id", c.workspaceId).maybeSingle();
      if (!t || t.status !== "open") throw new ToolError("No hay ninguna tarea pendiente con ese id.");
      const base = t.due_date && t.due_date > today(c) ? t.due_date : today(c);
      const day = a.hasta ? dayArg(c, a.hasta) : addDays(base, a.dias ?? 1);
      if (!day) throw new ToolError("Di a qué día.");
      const n = await rescheduleTasks(ctx, [a.id], day);
      if (!n) throw new ToolError("No se pudo posponer.");
      return `«${t.title}» pospuesta al ${formatDate(day)}.\n${link(c, `/tareas/${a.id}`)}`;
    },
  }),

  tool({
    name: "ver_ruta", title: "Ver mi ruta", readOnly: true,
    description: "La ruta de la persona (camino por etapas para empezar a ganar dinero en redes): progreso, racha y la misión actual con su porqué y sus pasos (marcados o no).",
    input: z.object({}),
    async run(c) {
      const r = await loadRuta(rutaCtx(c));
      const v = r.view, m = v.next;
      const stage = v.stages[v.current];
      return [
        `Ruta «${v.route.title}»: ${v.done} de ${v.total} misiones (${v.pct} %). Etapa: ${stage?.title ?? "—"}. Racha: ${r.streak.current} ${r.streak.current === 1 ? "día" : "días"} (mejor ${r.streak.bestEver}).`,
        m ? `\nMisión actual: ${m.title} (id: ${m.id})\nPor qué: ${m.why}\nPasos:\n${m.guide.steps.map((st, i) => `${m.stepsDone.includes(i) ? "☑" : "☐"} ${i + 1}. ${st}`).join("\n")}${m.guide.tips.length ? `\nConsejos: ${m.guide.tips.map((t) => t.text).join(" · ")}` : ""}\n${link(c, `/ruta/${m.id}`)}` : "\n¡Ruta terminada! Puede elegir otra en la app.",
      ].join("\n");
    },
  }),

  tool({
    name: "marcar_paso_ruta", title: "Marcar paso de la ruta",
    description: "Marca (o desmarca) un paso de la guía de una misión de la ruta, o la misión entera como hecha (mision_hecha). Sin misión = la actual (ver_ruta). Pasos numerados desde 1.",
    input: z.object({ mision: s(60).optional(), paso: z.number().int().min(1).max(12).optional(), hecho: z.boolean().default(true), mision_hecha: z.boolean().optional() }),
    async run(c, a) {
      if (!a.paso && a.mision_hecha === undefined) throw new ToolError("Di el número de paso o mision_hecha.");
      const r = await loadRuta(rutaCtx(c));
      const all = r.view.stages.flatMap((st) => st.missions);
      const m = a.mision ? all.find((x) => x.id === a.mision || x.title.toLowerCase() === a.mision!.toLowerCase()) : r.view.next;
      if (!m) throw new ToolError(a.mision ? `No hay ninguna misión «${a.mision}» en su ruta.` : "No queda ninguna misión pendiente.");
      const row = await progressRow(rutaCtx(c));
      if (a.mision_hecha !== undefined) {
        const done = { ...row.done };
        if (a.mision_hecha) done[m.id] = done[m.id] ?? today(c); else delete done[m.id];
        const { error } = await c.db.from("ruta_progress").update({ missions: done as { [k: string]: Json } }).eq("id", row.id).eq("user_id", c.userId);
        if (error) throw new Error(error.message);
        return `Misión «${m.title}» ${a.mision_hecha ? "hecha" : "sin hacer"}.\n${link(c, "/ruta")}`;
      }
      const idx = stepIndex(a.paso!, m.guide.steps.length);
      if (idx === null) throw new ToolError(`Esa misión tiene ${m.guide.steps.length} pasos.`);
      const cur = new Set(row.steps[m.id] ?? []);
      if (a.hecho) cur.add(idx); else cur.delete(idx);
      const steps = { ...row.steps, [m.id]: [...cur].sort((x, y) => x - y) };
      const { error } = await c.db.from("ruta_progress").update({ steps: steps as { [k: string]: Json } }).eq("id", row.id).eq("user_id", c.userId);
      if (error) throw new Error(error.message);
      return `«${m.title}», paso ${a.paso} ${a.hecho ? "hecho" : "desmarcado"} (${cur.size} de ${m.guide.steps.length}).${cur.size === m.guide.steps.length ? " Todos los pasos hechos: puedes marcar la misión con mision_hecha." : ""}\n${link(c, `/ruta/${m.id}`)}`;
    },
  }),

  tool({
    name: "apuntar_colaboracion", title: "Apuntar colaboración con una marca",
    description: "Apunta una colaboración con una marca en «Colaboraciones» (Redes): importe acordado, cuándo pagan, estado, redes, contacto y entregables. " +
      "Cada entregable crea su borrador en Contenido con su fecha. Confirma los datos con la persona antes de apuntarla.",
    input: z.object({
      marca: s(80).min(1), importe: z.union([z.number().min(0).max(1_000_000), s(20)]).optional().describe("Importe acordado en euros"),
      fecha_cobro: s(40).optional().describe("Cuándo deberían pagar"), estado: z.enum(DEAL_STATUSES).optional().describe("propuesta (por defecto), aceptada, entregada, facturada, cobrada o perdida"),
      redes: z.array(s(20)).max(4).optional(), acuerdo: s(2000).optional().describe("Qué se acordó (condiciones, briefing)"), negocio: s(120).optional().describe("Negocio en el que cuenta el ingreso"),
      contacto: s(80).optional(), email: s(254).optional(), instagram: s(31).optional(), telefono: s(20).optional(),
      entregables: z.array(z.object({ tipo: z.enum(DELIVERABLE_KINDS).describe("reel, story, post, tiktok o ugc"), fecha: s(40).optional() })).max(30).optional(),
    }),
    async run(c, a) {
      const businessId = (await businessArg(c, a.negocio)) ?? null;
      const amount = a.importe === undefined ? 0 : amountToCents(a.importe);
      if (amount === null) throw new ToolError("Importe no válido: pon por ejemplo 250 o 250,50.");
      const payDay = a.fecha_cobro ? dayArg(c, a.fecha_cobro) ?? null : null;
      const networks = [...new Set((a.redes ?? []).map((r) => netArg(r)).filter((x): x is NonNullable<typeof x> => !!x))];
      const r = await saveDeal(c, {
        brand: a.marca, amountCents: amount, expectedPayDate: payDay, status: a.estado ?? "propuesta", networks, businessId, notes: a.acuerdo ?? null,
        contactName: a.contacto, contactEmail: a.email, contactInstagram: a.instagram, contactPhone: a.telefono,
        deliverables: (a.entregables ?? []).map((e) => ({ kind: e.tipo, dueOn: e.fecha ? dayArg(c, e.fecha) ?? null : null })),
      });
      return [
        `Colaboración con ${a.marca} apuntada (${DEAL_LABELS[a.estado ?? "propuesta"]}${amount ? `, ${formatEUR(amount)}` : ""}${payDay ? `, cobro ${formatDate(payDay)}` : ""}).`,
        r.deliverables.length ? `Entregables con su borrador en Contenido: ${r.deliverables.join(", ")}.` : "",
        !businessId && amount ? "Sin negocio, el cobro no suma en las cifras de ningún negocio." : "",
        `id: ${r.id}`, r.href,
      ].filter(Boolean).join("\n");
    },
  }),

  tool({
    name: "ver_colaboraciones", title: "Ver colaboraciones", readOnly: true,
    description: "Las colaboraciones con marcas: estado, importe, lo cobrado, fecha de cobro (VENCIDO si pasó) y entregables. pendientes_de_cobro = solo aceptadas, entregadas o facturadas.",
    input: z.object({ limite: z.number().int().min(1).max(100).default(30), estado: z.enum(DEAL_STATUSES).optional(), pendientes_de_cobro: z.boolean().optional() }),
    async run(c, a) { return listDeals(c, { limit: a.limite, status: a.estado, pendingOnly: a.pendientes_de_cobro }); },
  }),

  tool({
    name: "marcar_colaboracion_cobrada", title: "Marcar colaboración cobrada",
    description: "Apunta que una marca ha pagado: por lo que falte (por defecto) o el importe dicho. Cuenta como ingreso del negocio de la colaboración. Necesita el id o la marca.",
    input: z.object({
      id: z.uuid().optional(), marca: s(80).optional(), importe: z.union([z.number().min(0).max(1_000_000), s(20)]).optional().describe("Solo si es un pago parcial"),
      fecha: s(40).optional().describe("Día del cobro (hoy por defecto)"), metodo: z.enum(PAYMENT_METHODS).optional(),
    }),
    async run(c, a) {
      const deal = await findDeal(c, { id: a.id, brand: a.marca });
      const amount = a.importe === undefined ? null : amountToCents(a.importe);
      if (a.importe !== undefined && !amount) throw new ToolError("Importe no válido: pon por ejemplo 150 o 150,50.");
      const r = await payDeal(c, deal, { amountCents: amount, paidOn: (a.fecha ? dayArg(c, a.fecha) : null) ?? today(c), method: a.metodo ?? "transferencia" });
      return [
        `Cobro de ${formatEUR(r.amount)} apuntado a ${deal.brand}. Cobrado: ${formatEUR(r.paid)}${deal.amount_cents ? ` de ${formatEUR(deal.amount_cents)}` : ""} · ${DEAL_LABELS[r.status]}.`,
        r.counted ? "Cuenta como ingreso de su negocio." : "La colaboración no tiene negocio: no suma en las cifras de ningún negocio.",
        link(c, "/redes?vista=colaboraciones"),
      ].join("\n");
    },
  }),
];
