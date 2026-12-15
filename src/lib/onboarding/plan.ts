/**
 * Lógica pura del onboarding: qué se propone según las respuestas y qué se crea al terminar.
 * Sin Zod ni servidor (la usan la pantalla y la acción).
 */
import { addMonths } from "@/lib/dates";
import { GOAL_NETWORKS, KINDS, STATEMENTS, USE_CASES, type AlertId, type GoalNetwork, type Kind, type ModuleId, type StatementId, type UseCase } from "./catalog";

export type Answers = {
  name: string;
  useCases: UseCase[];
  stage: string | null;
  statements: Partial<Record<StatementId, boolean>>;
  business: { name: string; kind: Kind | null; color: string; modules: ModuleId[] } | null;
  goal: number | null;
  digestTime: string; // «HH:MM»
  goalNetwork?: GoalNetwork | null;
  alerts?: Record<AlertId, boolean>;
  quiet?: { start: string; end: string } | null;
  letter?: string | null;
  pledged?: boolean;
};

/** ¿Hace falta crear un perfil (negocio, marca o canal)? Solo no si únicamente quiere organizarse. */
export function needsBusiness(useCases: readonly UseCase[]): boolean {
  return useCases.some((u) => u !== "personal");
}

/** Tipo de perfil que se propone según para qué va a usar BiBuru. */
export function suggestKind(useCases: readonly UseCase[]): Kind | null {
  const has = (u: UseCase) => useCases.includes(u);
  if (has("clients")) return "agency";
  if (has("products")) return "online_shop";
  if (has("services")) return "services";
  if (has("content")) return "creator";
  return null;
}

/** Módulos que enciende un tipo. Producción solo si se permite (el dueño). */
export function modulesFor(kind: Kind | null, opts: { allowProduction?: boolean } = {}): ModuleId[] {
  const base = (KINDS.find((k) => k.id === kind)?.modules ?? ["sales", "expenses", "goals"]) as readonly ModuleId[];
  return base.filter((m) => m !== "production" || opts.allowProduction === true);
}

export type GoalSpec = { type: "revenue" | "followers"; min: number; max: number; step: number; initial: number; unit: string; title: (v: number, network?: GoalNetwork | null) => string };

const thousands = (n: number) => n.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions);

/** Qué meta se pregunta: facturación al mes si vende, seguidores si solo crea contenido. */
export function goalFor(modules: readonly ModuleId[]): GoalSpec | null {
  if (!modules.includes("goals")) return null;
  if (modules.includes("sales")) return { type: "revenue", min: 100, max: 20000, step: 100, initial: 1000, unit: "€ al mes", title: (v) => `Facturar ${thousands(v)} € al mes` };
  if (modules.includes("content") || modules.includes("social")) return { type: "followers", min: 100, max: 100000, step: 100, initial: 1000, unit: "seguidores", title: (v, n) => `Llegar a ${thousands(v)} seguidores${n ? ` en ${GOAL_NETWORKS.find((g) => g.id === n)?.label ?? ""}` : ""}` };
  return null;
}

/** Ajusta un valor al rango y al paso de la meta. */
export function clampGoal(spec: GoalSpec, v: number): number {
  const stepped = Math.round(v / spec.step) * spec.step;
  return Math.min(spec.max, Math.max(spec.min, stepped));
}

/** Escala del deslizador: más fina abajo (la mayoría pone cifras pequeñas). 0..1 ↔ valor. */
export function sliderToValue(spec: GoalSpec, t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return clampGoal(spec, spec.min * Math.pow(spec.max / spec.min, x));
}
export function valueToSlider(spec: GoalSpec, v: number): number {
  const x = Math.log(Math.max(spec.min, v) / spec.min) / Math.log(spec.max / spec.min);
  return Math.min(1, Math.max(0, x));
}

/** «Primeros pasos»: de 3 a 5 tareas sin fecha que llevan a usar lo que ha elegido. */
export function firstSteps(a: Pick<Answers, "useCases" | "statements" | "business">): string[] {
  const m = new Set(a.business?.modules ?? []);
  const yes = (s: StatementId) => a.statements[s] === true;
  const steps: string[] = [];
  steps.push("Apunta algo con «Captura rápida» (tarda 5 segundos)");
  if (m.has("sales")) steps.push(yes("debts") ? "Apunta un pedido que te deban y márcalo como pendiente" : "Apunta tu último pedido o venta");
  if (m.has("expenses")) steps.push(yes("money") ? "Apunta tus gastos de este mes para ver tu beneficio real" : "Apunta un gasto");
  if (m.has("stock")) steps.push("Añade tus productos al Stock con un mínimo para que te avise");
  if (m.has("content") || yes("content")) steps.push("Guarda 3 ideas de vídeo en Notas");
  if (m.has("social")) steps.push("Conecta Instagram o TikTok en Redes");
  if (!a.business) steps.push("Crea una tarea para mañana con su hora");
  if (yes("scattered")) steps.push("Instala BiBuru en la pantalla de inicio");
  return Array.from(new Set(steps)).slice(0, 5);
}

/**
 * Pasos de la pantalla en orden (los del perfil solo si hace falta perfil). El compromiso va antes de «build»
 * para que la carta y la firma viajen en la misma llamada que crea todo.
 */
export const STEPS = ["intro", "name", "use", "stage", "statements", "understand", "pause", "business", "kind", "modules", "goal", "pause2", "notify", "promise", "build", "done"] as const;
export type Step = (typeof STEPS)[number];
const BUSINESS_STEPS: readonly Step[] = ["pause", "business", "kind", "modules", "goal"];

export function stepsFor(useCases: readonly UseCase[], goal: GoalSpec | null): Step[] {
  const withBiz = needsBusiness(useCases);
  return STEPS.filter((s) => (withBiz || !BUSINESS_STEPS.includes(s)) && (s !== "goal" || (withBiz && goal !== null)));
}

/** Avance (0..1) para la barra: la intro no cuenta y «done» es el 100 %. */
export function progressOf(steps: readonly Step[], step: Step): number {
  const i = steps.indexOf(step);
  if (i <= 0) return 0;
  return Math.min(1, i / (steps.length - 1));
}

/** Capítulos de las pausas («Parte 2 de 3»): con perfil son tres; sin él, dos. */
export type Chapter = { id: "you" | "business" | "day"; label: string; hint: string };
export function chaptersFor(useCases: readonly UseCase[]): Chapter[] {
  const you: Chapter = { id: "you", label: "Tú", hint: "Nombre, para qué y en qué punto" };
  const biz: Chapter = { id: "business", label: "Tu negocio", hint: "Nombre, tipo, secciones y objetivo" };
  const day: Chapter = { id: "day", label: "Tu día", hint: "Avisos, horas de silencio y compromiso" };
  return needsBusiness(useCases) ? [you, biz, day] : [you, day];
}
/** Capítulo en el que está un paso (índice dentro de `chaptersFor`). */
export function chapterOf(useCases: readonly UseCase[], step: Step): number {
  const ids = chaptersFor(useCases).map((c) => c.id);
  const i = STEPS.indexOf(step);
  if (i < STEPS.indexOf("pause")) return 0;
  if (i < STEPS.indexOf("pause2")) return Math.max(0, ids.indexOf("business"));
  return ids.indexOf("day");
}

/** «Ya te entiendo»: cada «Sí» vuelve como solución. Sin ningún «Sí», se responde a para qué lo va a usar. */
const USE_FIXES: Record<UseCase, string> = {
  products: "Pedidos, stock y quién te debe",
  services: "Encargos, cobros y gastos",
  content: "Ideas y calendario de publicaciones",
  clients: "Un perfil por cada marca o cliente",
  personal: "Tareas, notas y tu dinero",
};
export function understood(statements: Partial<Record<StatementId, boolean>>, useCases: readonly UseCase[]): { said: string; fix: string }[] {
  const yes = STATEMENTS.filter((s) => statements[s.id] === true).map((s) => ({ said: s.said, fix: s.fix }));
  if (yes.length) return yes;
  return USE_CASES.filter((u) => useCases.includes(u.id)).map((u) => ({ said: u.label, fix: USE_FIXES[u.id] })).slice(0, 4);
}

/** Pedido medio que se supone para traducir la meta a pedidos (una cuenta nueva aún no tiene datos). */
export const AVG_TICKET_EUR = 30;
/** La meta mensual en cifras de andar por casa: al día (30 días), a la semana, al año y pedidos al día. */
export function goalEquivalents(monthlyEur: number): { day: number; week: number; year: number; ordersPerDay: number } {
  const day = Math.round(monthlyEur / 30);
  return { day, week: day * 7, year: monthlyEur * 12, ordersPerDay: Math.max(1, Math.ceil(monthlyEur / 30 / AVG_TICKET_EUR)) };
}

/** Teclado de la meta: añade una tecla («0»–«9», «00», «del») sin pasar del máximo. */
export function typeDigit(current: number, key: string, max: number): number {
  if (key === "del") return Math.floor(current / 10);
  if (!/^\d{1,2}$/.test(key)) return current;
  const next = Number(`${current === 0 ? "" : current}${key}`);
  return Number.isFinite(next) && next <= max ? next : current;
}

const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** Horas de silencio (pueden cruzar la medianoche). Inicio = fin: ninguna. */
export function quietLength(start: string, end: string): number {
  return (((mins(end) - mins(start)) % 1440) + 1440) % 1440 / 60;
}
/** ¿La hora cae en el silencio? Misma regla que los avisos (planning.inQuietHours). */
export function inQuiet(time: string, start: string, end: string): boolean {
  const t = mins(time), s = mins(start), e = mins(end);
  if (s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}
/** Suma minutos a una hora «HH:MM» dando la vuelta al día. */
export function shiftTime(time: string, deltaMin: number): string {
  const m = (((mins(time) + deltaMin) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** La carta al futuro vuelve a los 3 meses (fecha ISO). */
export function letterDate(todayIso: string): string {
  return addMonths(todayIso, 3);
}

/** Nombre corto para saludar («Oier González» → «Oier»). */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}
