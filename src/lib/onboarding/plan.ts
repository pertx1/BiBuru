/**
 * Lógica pura del onboarding: qué se propone según las respuestas y qué se crea al terminar.
 * Sin Zod ni servidor (la usan la pantalla y la acción).
 */
import { KINDS, type Kind, type ModuleId, type StatementId, type UseCase } from "./catalog";

export type Answers = {
  name: string;
  useCases: UseCase[];
  stage: string | null;
  statements: Partial<Record<StatementId, boolean>>;
  business: { name: string; kind: Kind | null; color: string; modules: ModuleId[] } | null;
  goal: number | null;
  digestTime: string; // «HH:MM»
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

export type GoalSpec = { type: "revenue" | "followers"; min: number; max: number; step: number; initial: number; unit: string; title: (v: number) => string };

const thousands = (n: number) => n.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions);

/** Qué meta se pregunta: facturación al mes si vende, seguidores si solo crea contenido. */
export function goalFor(modules: readonly ModuleId[]): GoalSpec | null {
  if (!modules.includes("goals")) return null;
  if (modules.includes("sales")) return { type: "revenue", min: 100, max: 20000, step: 100, initial: 1000, unit: "€ al mes", title: (v) => `Facturar ${thousands(v)} € al mes` };
  if (modules.includes("content") || modules.includes("social")) return { type: "followers", min: 100, max: 100000, step: 100, initial: 1000, unit: "seguidores", title: (v) => `Llegar a ${thousands(v)} seguidores` };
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

/** Pasos de la pantalla en orden (los del perfil solo si hace falta perfil). */
export const STEPS = ["intro", "name", "use", "stage", "statements", "pause", "business", "kind", "modules", "goal", "notify", "build", "promise", "done"] as const;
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

/** Nombre corto para saludar («Oier González» → «Oier»). */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}
