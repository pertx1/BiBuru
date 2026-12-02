import "server-only";
import { z } from "zod";
import { resolveBusiness } from "@/lib/ai/actors";
import { formatDate } from "@/lib/dates";
import { euros, GENERAL_JAR, parseGoal, widgetJar, type JarStatus } from "@/lib/savings/calc";
import { addMovement, createJar, loadSavings, matchJar, monthSuggestion, moveJar, SavingsError, type JarView, type SavingsCtx } from "@/lib/savings/service";
import { amountToCents } from "./expense-tools";
import { tool, ToolError, type McpTool } from "./protocol";
import { actor, dayArg, link, today, type McpCtx } from "./tools";

/**
 * Ahorro personal desde Claude: ver, crear huchas, apartar/sacar y apuntar movimientos personales.
 * Solo la persona dueña de la clave (user_id) y su espacio. Nada de esto toca las cifras de los negocios.
 */
const s = (max: number) => z.string().trim().max(max);
const amount = z.union([z.number().positive().max(1_000_000), s(20).min(1)]).describe("Importe en euros: 50 o «50,00»");
const sctx = (c: McpCtx): SavingsCtx => ({ db: c.db, workspaceId: c.workspaceId, userId: c.userId, today: today(c) });
const cents = (v: number | string) => { const x = amountToCents(v); if (!x) throw new ToolError("El importe no es válido: pon por ejemplo 50,00."); return x; };
const day = (c: McpCtx, raw?: string) => (raw ? dayArg(c, raw) : null) ?? today(c);
const wrap = async <T>(fn: () => Promise<T>) => { try { return await fn(); } catch (e) { if (e instanceof SavingsError) throw new ToolError(e.message); throw e; } };

async function findJar(c: McpCtx, name: string) {
  const data = await loadSavings(sctx(c));
  const jar = matchJar(data.jars, name);
  if (!jar) throw new ToolError(`No encuentro la hucha «${name}». Tienes: ${data.jars.filter((j) => j.status !== "archived").map((j) => j.name).join(", ") || "ninguna"}.`);
  return jar;
}

/** «🎧 AirPods Max: 120,00 € / 306,00 € (39,2 %) · faltan …». */
function goalLine(j: JarView) {
  const head = `- ${j.emoji ?? "🐷"} ${j.name}: ${euros(j.balance)}`;
  const st: Partial<Record<JarStatus, string>> = { paused: " · en pausa", achieved: " · ¡conseguido! 🎉" };
  if (j.target_cents == null) return `${head} (sin meta)${st[j.status] ?? ""}`;
  const pct = j.pct.toLocaleString("es-ES", { maximumFractionDigits: 1 });
  return `${head} / ${euros(j.target_cents)} (${pct} %)${st[j.status] ?? ""}` + (j.reached ? "" : ` · faltan ${euros(j.remaining)}`) +
    (j.target_date && !j.reached ? (j.late ? ` · la fecha (${formatDate(j.target_date)}) ya pasó` : ` · ~${euros(j.perMonth ?? 0)}/mes hasta el ${formatDate(j.target_date)}`) : "");
}

export const MCP_SAVINGS_TOOLS: McpTool<McpCtx>[] = [
  tool({
    name: "ver_ahorro", title: "Ver ahorro",
    description: "Saldo disponible para gastar, total ahorrado y cómo va cada objetivo (ahorrado / meta / %). Es dinero PERSONAL: no cuenta en ningún negocio.",
    input: z.object({}), readOnly: true,
    async run(c) {
      const d = await loadSavings(sctx(c));
      const m = await monthSuggestion(sctx(c)).catch(() => null);
      const t = d.totals;
      const live = d.jars.filter((j) => j.status !== "archived");
      const lines = [
        `💶 Saldo disponible: ${euros(t.available)}`,
        `🐷 Total ahorrado: ${euros(t.saved)}`,
        `Caja personal: ${euros(t.caja)}${t.hasOpening ? ` (saldo inicial ${euros(t.opening)}${t.openingOn ? ` el ${formatDate(t.openingOn)}` : ""})` : " — falta poner el saldo inicial en Ahorro"}`,
        "",
        live.length ? "Objetivos:" : "Aún no hay objetivos (huchas).",
        ...live.map(goalLine),
      ];
      const next = widgetJar(d.jars);
      if (next) lines.push("", `El más próximo: ${next.name}.`);
      if (m && m.suggested > 0) lines.push(`Este mes: beneficio de los negocios ${euros(m.profit)} → sugerencia de apartar ${euros(m.suggested)}.`);
      lines.push("", `Abrir: ${link(c, "/ahorro")}`);
      return lines.join("\n");
    },
  }),
  tool({
    name: "apartar_ahorro", title: "Apartar ahorro",
    description: "Mueve dinero del saldo disponible al Ahorro. Con objetivo («AirPods Max» o «AirPods Max 306 €») lo suma a ese objetivo; si no existe, lo crea con esa meta. " +
      "Sin objetivo va a «Ahorro general». No es un gasto: no cuenta en ningún negocio. Confirma antes el importe con la persona.",
    input: z.object({
      importe: amount, concepto: s(300).optional().describe("Para qué o de dónde: «mitad del beneficio de noviembre»"),
      fecha: s(40).optional().describe("hoy (por defecto), ayer, 30/11/2026…"), objetivo: s(80).optional().describe("Objetivo/hucha: «AirPods Max 306 €»"),
    }),
    async run(c, a) {
      const amt = cents(a.importe);
      const on = day(c, a.fecha);
      const data = await loadSavings(sctx(c));
      let jar: JarView | null = null, created = "";
      if (a.objetivo) {
        const goal = parseGoal(a.objetivo);
        jar = matchJar(data.jars, a.objetivo) ?? matchJar(data.jars, goal.name);
        if (!jar) {
          await wrap(() => createJar(sctx(c), { name: goal.name.slice(0, 60), emoji: "🐷", targetCents: goal.target, targetDate: null }));
          created = goal.target ? ` (objetivo nuevo, meta ${euros(goal.target)})` : " (objetivo nuevo, sin meta)";
        }
      } else {
        jar = data.jars.find((j) => j.name === GENERAL_JAR && j.status !== "archived") ?? null;
        if (!jar) await wrap(() => createJar(sctx(c), { name: GENERAL_JAR, emoji: "🐷", targetCents: null, targetDate: null }));
      }
      if (!jar) {
        const name = a.objetivo ? parseGoal(a.objetivo).name.slice(0, 60) : GENERAL_JAR;
        jar = (await loadSavings(sctx(c))).jars.find((j) => j.name === name && j.status !== "archived") ?? null;
        if (!jar) throw new Error("No se pudo crear el objetivo.");
      }
      const id = jar.id;
      const r = await wrap(() => moveJar(sctx(c), { jarId: id, kind: "apartar", cents: amt, on, note: a.concepto }));
      const after = await loadSavings(sctx(c));
      const now = after.jars.find((j) => j.id === id);
      return [
        `Apartado ${euros(amt)} a ${r.name}${created} el ${formatDate(on)}${a.concepto ? ` · ${a.concepto}` : ""}.`,
        now ? goalLine(now) : "",
        `Saldo disponible: ${euros(after.totals.available)} · Total ahorrado: ${euros(after.totals.saved)}.`,
        r.status === "achieved" ? "¡Objetivo conseguido! 🎉" : "",
        "No cuenta como gasto de ningún negocio.",
      ].filter(Boolean).join("\n");
    },
  }),
  tool({
    name: "crear_hucha", title: "Crear hucha",
    description: "Crea una hucha de ahorro personal (nombre, emoji, objetivo en euros y fecha objetivo opcional).",
    input: z.object({ nombre: s(60).min(1), emoji: s(16).optional(), objetivo: amount, fecha: s(40).optional().describe("Fecha objetivo: 28/02/2027, 2027-02-28…"), notas: s(1000).optional(), en_pausa: z.boolean().optional() }),
    async run(c, a) {
      const target = cents(a.objetivo);
      const date = a.fecha ? dayArg(c, a.fecha) : null;
      await wrap(() => createJar(sctx(c), { name: a.nombre, emoji: a.emoji ?? "🐷", targetCents: target, targetDate: date ?? null, notes: a.notas, status: a.en_pausa ? "paused" : "active" }));
      return `Hucha creada: ${a.emoji ?? "🐷"} ${a.nombre} · objetivo ${euros(target)}${date ? ` para el ${formatDate(date)}` : ""}${a.en_pausa ? " · en pausa" : ""}.\n${link(c, "/ahorro")}`;
    },
  }),
  ...(["apartar", "sacar"] as const).map((kind) => tool({
    name: kind === "apartar" ? "apartar_a_hucha" : "sacar_de_hucha", title: kind === "apartar" ? "Apartar a una hucha" : "Sacar de una hucha",
    description: kind === "apartar"
      ? "Aparta dinero de lo disponible a una hucha (por nombre: «AirPods»). Confirma antes el importe con la persona."
      : "Saca dinero de una hucha (vuelve a lo disponible para gastar). Confirma antes el importe con la persona.",
    input: z.object({ hucha: s(60).min(1), importe: amount, nota: s(300).optional(), fecha: s(40).optional() }),
    async run(c: McpCtx, a) {
      const jar = await findJar(c, a.hucha);
      const amt = cents(a.importe);
      const r = await wrap(() => moveJar(sctx(c), { jarId: jar.id, kind, cents: amt, on: day(c, a.fecha), note: a.nota }));
      return `${kind === "apartar" ? "Apartado" : "Sacado"}: ${euros(amt)} ${kind === "apartar" ? "a" : "de"} ${r.name}. Ahora tiene ${euros(r.balance)}${r.target != null ? ` de ${euros(r.target)}` : ""}.` +
        (r.status === "achieved" ? " ¡Objetivo conseguido! 🎉" : "");
    },
  })),
  tool({
    name: "apuntar_movimiento_personal", title: "Apuntar movimiento personal",
    description: "Apunta dinero PERSONAL (no toca los negocios): ingreso (paga, regalo…), gasto personal, o me_pago = paso dinero de un negocio a mi caja («Paso 200 € de AKERRA a mi caja»; indica el negocio). Confirma antes con la persona.",
    input: z.object({ tipo: z.enum(["ingreso", "gasto", "me_pago"]), importe: amount, negocio: s(120).optional().describe("Solo para me_pago"), nota: s(300).optional(), fecha: s(40).optional() }),
    async run(c, a) {
      const amt = cents(a.importe);
      let businessId: string | null = null, bizName = "";
      if (a.tipo === "me_pago") {
        if (!a.negocio) throw new ToolError("Dime de qué negocio te pagas.");
        const b = await resolveBusiness(actor(c), a.negocio);
        if (!b) throw new ToolError(`No encuentro el negocio «${a.negocio}».`);
        businessId = b.id; bizName = b.name;
      }
      const kind = ({ ingreso: "income", gasto: "expense", me_pago: "owner_pay" } as const)[a.tipo];
      const on = day(c, a.fecha);
      await wrap(() => addMovement(sctx(c), { kind, cents: amt, on, note: a.nota, businessId }));
      const d = await loadSavings(sctx(c));
      const what = a.tipo === "me_pago" ? `Me pago ${euros(amt)} de ${bizName}` : `${a.tipo === "ingreso" ? "Ingreso" : "Gasto"} personal de ${euros(amt)}`;
      return `${what} (${formatDate(on)}) apuntado. Disponible para gastar: ${euros(d.totals.available)} · Caja: ${euros(d.totals.caja)}.`;
    },
  }),
];
