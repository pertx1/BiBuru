/**
 * Lógica pura del onboarding: qué se propone según las respuestas y qué se crea al terminar.
 * Sin Zod ni servidor (la usan la pantalla y la acción).
 */
import { addMonths } from "@/lib/dates";
import { SEED_WIDGETS, WIDGET_BY_TYPE, type WidgetInstance } from "@/lib/home/layout";
import type { SectionKey } from "@/lib/home/nav";
import { SIMPLE_TABS } from "@/lib/features";
import {
  GOAL_NETWORKS, KINDS, STATEMENTS, USE_CASES,
  type AgeRange, type AlertId, type ApparelMode, type GoalNetwork, type HeardFrom, type Kind, type KindFamily, type ModuleId, type Stage, type StartPoint,
  type StatementId, type UseCase,
} from "./catalog";

export type Answers = {
  name: string;
  start?: StartPoint | null;
  useCases: UseCase[];
  stage: string | null;
  statements: Partial<Record<StatementId, boolean>>;
  business: { name: string; kind: Kind | null; color: string; modules: ModuleId[]; apparelMode?: ApparelMode | null } | null;
  goal: number | null;
  digestTime: string; // «HH:MM»
  goalNetwork?: GoalNetwork | null;
  alerts?: Record<AlertId, boolean>;
  quiet?: { start: string; end: string } | null;
  letter?: string | null;
  pledged?: boolean;
  ageRange?: AgeRange | null;
  heardFrom?: HeardFrom | null;
  heardFromOther?: string | null;
};

/**
 * Lo que se preselecciona según de dónde parte («¿Ya vendes, ya creas o empiezas de cero?»). Solo propone: la persona
 * puede cambiarlo en las preguntas siguientes. «Empiezo de cero» deja el uso sin marcar (elige qué probar) y la etapa en «idea».
 */
const START_PRESETS: Record<StartPoint, { useCases: UseCase[]; stage: Stage }> = {
  sell: { useCases: ["products"], stage: "starting" },
  create: { useCases: ["content"], stage: "starting" },
  both: { useCases: ["products", "content"], stage: "starting" },
  zero: { useCases: [], stage: "idea" },
};
export function presetFor(start: StartPoint | null | undefined): { useCases: UseCase[]; stage: Stage | null } {
  return start ? { useCases: [...START_PRESETS[start].useCases], stage: START_PRESETS[start].stage } : { useCases: [], stage: null };
}

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));

/**
 * Al elegir (o cambiar) el punto de partida: rellena uso y etapa solo si están vacíos o siguen siendo la preselección
 * de la respuesta anterior. Lo que la persona ya tocó a mano no se pisa.
 */
export function applyStart(cur: { useCases: readonly UseCase[]; stage: string | null }, prev: StartPoint | null | undefined, next: StartPoint): { useCases: UseCase[]; stage: string | null } {
  const was = presetFor(prev);
  const now = presetFor(next);
  const useUntouched = cur.useCases.length === 0 || (prev != null && sameSet(cur.useCases, was.useCases));
  const stageUntouched = cur.stage === null || (prev != null && cur.stage === was.stage);
  return { useCases: useUntouched ? now.useCases : [...cur.useCases], stage: stageUntouched ? now.stage : cur.stage };
}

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

/**
 * Módulos que enciende un tipo. Producción solo si se permite (el dueño) y, en «Ropa personalizada»,
 * solo si estampa (`apparelMode` «print» o sin contestar); quien compra el stock hecho no la necesita.
 */
export function modulesFor(kind: Kind | null, opts: { allowProduction?: boolean; apparelMode?: ApparelMode | null } = {}): ModuleId[] {
  const base = (KINDS.find((k) => k.id === kind)?.modules ?? ["sales", "expenses", "goals"]) as readonly ModuleId[];
  const production = opts.allowProduction === true && !(kind === "custom_apparel" && opts.apparelMode === "stock");
  return base.filter((m) => m !== "production" || production);
}

/** Familia del tipo (tienda, servicios o contenido): decide el orden de la barra y de Inicio. */
export function familyOf(kind: Kind | null): KindFamily {
  return KINDS.find((k) => k.id === kind)?.family ?? "services";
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

/** Pasos propios de cada tipo: sustituyen al genérico de ventas, stock o contenido; `extra` va detrás del de ventas. */
type KindStepKey = "sales" | "stock" | "content" | "extra";
const KIND_STEPS: Partial<Record<Kind, Partial<Record<KindStepKey, string>>>> = {
  resale: { sales: "Apunta tu última venta de Vinted o Wallapop", stock: "Añade al Stock lo que tienes a la venta y lo que te costó" },
  digital: { sales: "Apunta tu primera venta (Gumroad, Hotmart o tu web)", content: "Guarda 3 ideas de producto digital en Notas" },
  custom_made: { sales: "Apunta un encargo personalizado con su precio", stock: "Añade tus materiales al Stock con un mínimo" },
  photo_video: { sales: "Apunta tu próxima sesión como pedido, con lo que te van a pagar", extra: "Pon tu próxima sesión en el Calendario" },
  ugc: { sales: "Apunta tu última colaboración con una marca y lo que te paga", content: "Guarda 3 ideas de vídeo para marcas en Notas" },
};
const APPAREL_STEPS: Record<ApparelMode, string> = {
  print: "Añade al Stock tus prendas lisas y el DTF que tienes",
  stock: "Añade tus prendas al Stock por talla, con un mínimo",
};

/** «Primeros pasos»: de 3 a 5 tareas sin fecha que llevan a usar lo que ha elegido (con los propios de su tipo). */
export function firstSteps(a: Pick<Answers, "useCases" | "statements" | "business">): string[] {
  const m = new Set(a.business?.modules ?? []);
  const yes = (s: StatementId) => a.statements[s] === true;
  const kind = a.business?.kind ?? null;
  const own = (kind ? KIND_STEPS[kind] : undefined) ?? {};
  const apparel = kind === "custom_apparel" && a.business?.apparelMode ? APPAREL_STEPS[a.business.apparelMode] : undefined;
  const steps: string[] = [];
  steps.push("Apunta algo con «Captura rápida» (tarda 5 segundos)");
  if (m.has("sales")) steps.push(yes("debts") ? "Apunta un pedido que te deban y márcalo como pendiente" : own.sales ?? "Apunta tu último pedido o venta");
  if (own.extra) steps.push(own.extra);
  if (m.has("expenses")) steps.push(yes("money") ? "Apunta tus gastos de este mes para ver tu beneficio real" : "Apunta un gasto");
  if (m.has("stock")) steps.push(apparel ?? own.stock ?? "Añade tus productos al Stock con un mínimo para que te avise");
  if (m.has("content") || yes("content")) steps.push(own.content ?? "Guarda 3 ideas de vídeo en Notas");
  if (m.has("social")) steps.push("Conecta Instagram o TikTok en Redes");
  if (!a.business) steps.push("Crea una tarea para mañana con su hora");
  if (yes("scattered")) steps.push("Instala BiBuru en la pantalla de inicio");
  return Array.from(new Set(steps)).slice(0, 5);
}

// ------------------------------------------------------------------ la app se adapta (solo al terminar el onboarding)

type Biz = { kind: Kind | null; modules: readonly ModuleId[] } | null;
const hasAny = (m: readonly ModuleId[], ...xs: ModuleId[]) => xs.some((x) => m.includes(x));

/**
 * Barra inferior para la cuenta nueva (como mucho 5; «Más» va aparte). Solo secciones que encajan con lo encendido:
 * tienda → Negocios primero; contenido → Redes y Calendario primero; servicios → Negocios y Calendario. Sin perfil: lo personal.
 * Cuentas que no son del dueño (`simple`, ver `src/lib/features.ts`): siempre la barra simple «Inicio · Vender · Crear · Tareas · Ruta»
 * (sin perfil: Inicio · Tareas · Calendario · Notas · Ruta); «Más» lleva el resto. Ruta solo existe para ellas.
 */
export function tabsFor(biz: Biz, o: { simple?: boolean; start?: StartPoint | null } = {}): SectionKey[] {
  if (o.simple) return simpleTabsFor(biz !== null, o.start ?? null);
  if (!biz) return ["inicio", "tareas", "calendario", "notas", "ahorro"];
  const m = biz.modules;
  const money = hasAny(m, "sales", "stock", "expenses", "production");
  const pick = (xs: (SectionKey | false)[]) => Array.from(new Set(xs.filter((x): x is SectionKey => x !== false))).slice(0, 5);
  const tail: (SectionKey | false)[] = [m.includes("goals") && "objetivos", "notas"];
  switch (familyOf(biz.kind)) {
    case "shop": return pick(["inicio", money && "negocios", "tareas", m.includes("social") && "redes", m.includes("content") && "calendario", ...tail]);
    case "content": return pick(["inicio", m.includes("social") && "redes", m.includes("content") && "calendario", "tareas", money && "negocios", ...tail]);
    default: return pick(["inicio", money && "negocios", "tareas", "calendario", m.includes("social") && "redes", ...tail]);
  }
}

/**
 * Barra simple ordenada según de dónde parte, sin quitar nada (mismas secciones que `SIMPLE_TABS`):
 * crea → «Crear» delante de «Vender»; empieza de cero → «Ruta» justo tras Inicio. Vende o las dos: la de siempre.
 */
function simpleTabsFor(withBiz: boolean, start: StartPoint | null): SectionKey[] {
  const base: SectionKey[] = withBiz ? [...SIMPLE_TABS] : ["inicio", "tareas", "calendario", "notas", "ruta"];
  const front: SectionKey[] = start === "create" && withBiz ? ["crear"] : start === "zero" ? ["ruta"] : [];
  return front.length ? ["inicio", ...front, ...base.filter((t) => t !== "inicio" && !front.includes(t))] : base;
}

/** Qué módulo necesita cada widget para tener sentido (los que no salen aquí valen siempre). */
const WIDGET_NEEDS: Record<string, (m: readonly ModuleId[]) => boolean> = {
  "finance-summary": (m) => hasAny(m, "sales", "expenses"),
  orders: (m) => m.includes("sales"), "pending-receivables": (m) => m.includes("sales"), profit: (m) => m.includes("sales"),
  "top-products": (m) => m.includes("sales"), sales: (m) => m.includes("sales"),
  "stock-missing": (m) => m.includes("stock"),
  "social-followers": (m) => m.includes("social"), "social-upcoming": (m) => m.includes("social"), "social-best": (m) => m.includes("social"),
  "goals-active": (m) => m.includes("goals"),
};

/** Orden de Inicio por familia: «Tu ruta» arriba del todo (cuentas nuevas) y luego lo que más mira cada uno. */
const HOME_BY_FAMILY: Record<KindFamily | "none", string[]> = {
  shop: ["ruta", "finance-summary", "orders", "stock-missing", "pending-receivables", "tasks-today", "quick-capture", "profit", "top-products", "social-followers", "goals-active", "tasks-nodate", "agenda-today"],
  content: ["ruta", "social-followers", "social-upcoming", "week-glance", "tasks-today", "quick-capture", "notes-recent", "pending-receivables", "social-best", "goals-active", "finance-summary", "tasks-nodate"],
  services: ["ruta", "pending-receivables", "tasks-today", "agenda-today", "week-glance", "orders", "finance-summary", "profit", "quick-capture", "goals-active", "tasks-nodate"],
  none: ["ruta", "tasks-today", "agenda-today", "quick-capture", "tasks-nodate", "week-glance", "notes-recent", "savings"],
};

/** Según de dónde parte, qué sube justo debajo de «Tu ruta» (sin quitar nada; solo si ya estaba). */
const HOME_FRONT: Partial<Record<StartPoint, string[]>> = {
  sell: ["orders", "pending-receivables"],
  create: ["social-upcoming", "social-followers", "week-glance"],
};

/** Disposición de Inicio para la cuenta nueva (todos los widgets existen en el catálogo; ids `onb-N`). */
export function homeLayoutFor(biz: Biz, o: { start?: StartPoint | null } = {}): WidgetInstance[] {
  let types = biz ? HOME_BY_FAMILY[familyOf(biz.kind)].filter((t) => WIDGET_NEEDS[t]?.(biz.modules) ?? true) : HOME_BY_FAMILY.none;
  const front = (o.start && HOME_FRONT[o.start]?.filter((t) => types.includes(t))) || [];
  if (front.length) {
    const head = types.filter((t) => t === "ruta");
    types = [...head, ...front, ...types.filter((t) => t !== "ruta" && !front.includes(t))];
  }
  return types.flatMap((type, i): WidgetInstance[] => {
    const meta = WIDGET_BY_TYPE.get(type);
    if (!meta) return [];
    const extra: Record<string, string> = type === "orders" ? { show: "pending" } : {};
    return [{ id: `onb-${i + 1}`, type, size: meta.defaultSize, settings: { ...meta.defaults, ...extra } }];
  });
}

/** Preferencias de interfaz que se guardan al terminar. `seeded_widgets` lleva los fijos para que Inicio no los añada después. */
export function uiPrefsFor(biz: Biz, o: { simple?: boolean; start?: StartPoint | null } = {}): { mobile_tabs: SectionKey[]; home_widgets: WidgetInstance[]; seeded_widgets: string[] } {
  return { mobile_tabs: tabsFor(biz, o), home_widgets: homeLayoutFor(biz, { start: o.start }), seeded_widgets: SEED_WIDGETS.map((s) => s.type) };
}

/**
 * Categorías de gasto que se añaden a las de siempre (Materiales, Producción, Envíos, Marketing, Software, Impuestos, Otros).
 * `expense_categories` es por espacio y el nombre es único: si ya existe, no se duplica.
 */
const EXPENSE_CATEGORIES: Partial<Record<Kind, { name: string; color: string }[]>> = {
  online_shop: [{ name: "Comisiones", color: "#7c3aed" }],
  local_shop: [{ name: "Alquiler y puestos", color: "#0ea5e9" }],
  custom_apparel: [{ name: "Prendas", color: "#0b8a63" }],
  resale: [{ name: "Compras para revender", color: "#0b8a63" }, { name: "Comisiones", color: "#7c3aed" }],
  digital: [{ name: "Plataformas", color: "#0ea5e9" }, { name: "Publicidad", color: "#e11d48" }],
  custom_made: [{ name: "Herramientas", color: "#d97706" }],
  services: [{ name: "Desplazamientos", color: "#d97706" }],
  photo_video: [{ name: "Equipo", color: "#1951fc" }, { name: "Desplazamientos", color: "#d97706" }],
  creator: [{ name: "Equipo", color: "#1951fc" }],
  ugc: [{ name: "Equipo", color: "#1951fc" }, { name: "Atrezo", color: "#e11d48" }],
  agency: [{ name: "Herramientas", color: "#d97706" }],
};
export function expenseCategoriesFor(kind: Kind | null, modules: readonly ModuleId[]): { name: string; color: string }[] {
  if (!kind || !modules.includes("expenses")) return [];
  return EXPENSE_CATEGORIES[kind] ?? [];
}

/**
 * Canales de venta típicos de cada tipo. `orders.channel` es texto libre (sin tabla de canales): se sugieren en el formulario
 * de pedido (`suggestChannels`). Ojo: un canal con «web» marca el pedido como pagado solo (`sync_web_payment`), así que
 * «Web» solo se sugiere a la tienda online y a los productos digitales, donde de verdad se cobra al comprar.
 */
const CHANNELS: Partial<Record<Kind, string[]>> = {
  online_shop: ["Web", "Instagram", "TikTok"],
  local_shop: ["En tienda", "Mercadillo", "Instagram"],
  custom_apparel: ["Instagram", "En persona", "Encargo"],
  resale: ["Vinted", "Wallapop", "En persona"],
  digital: ["Gumroad", "Hotmart", "Web"],
  custom_made: ["Instagram", "Etsy", "En persona"],
  services: ["Recomendación", "Instagram", "Correo"],
  photo_video: ["Recomendación", "Instagram", "Correo"],
  ugc: ["Marca directa", "Agencia", "Plataforma UGC"],
  agency: ["Recomendación", "Correo"],
};
export function channelsFor(kind: Kind | null, modules: readonly ModuleId[]): string[] {
  if (!kind || !modules.includes("sales")) return [];
  return CHANNELS[kind] ?? [];
}

const channelSlug = (c: string) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Canales sugeridos en el formulario de pedido: los ya usados en el negocio (en su orden, del más reciente) y después
 * los típicos de su tipo (`businesses.kind`) que falten. Sin tipo = solo los usados. Máx. `max`.
 */
export function suggestChannels(used: readonly (string | null | undefined)[], kind: string | null | undefined, max = 12): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const typical = kind && (KINDS as readonly { id: string }[]).some((k) => k.id === kind) ? CHANNELS[kind as Kind] ?? [] : [];
  for (const raw of [...used, ...typical]) {
    const c = (raw ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    const key = channelSlug(c);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(c);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Pasos de la pantalla en orden (los del perfil solo si hace falta perfil). El compromiso va antes de «build»
 * para que la carta y la firma viajen en la misma llamada que crea todo.
 */
export const STEPS = ["intro", "name", "start", "age", "use", "stage", "heard", "statements", "understand", "pause", "business", "kind", "modules", "goal", "pause2", "notify", "promise", "build", "done"] as const;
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
/** Días de la semana de lunes a domingo, con el número de `profiles.quiet_days` (0 = domingo). */
export const WEEK_DAYS = [
  { n: 1, short: "L", name: "lunes" }, { n: 2, short: "M", name: "martes" }, { n: 3, short: "X", name: "miércoles" },
  { n: 4, short: "J", name: "jueves" }, { n: 5, short: "V", name: "viernes" }, { n: 6, short: "S", name: "sábado" }, { n: 0, short: "D", name: "domingo" },
] as const;

/** Días sin avisos para guardar: ordenados y sin repetir; ninguno = null (todos los días como siempre). */
export function normalizeQuietDays(days: readonly number[] | null | undefined): number[] | null {
  const out = [...new Set((days ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
  return out.length ? out : null;
}

/** «Sábado y domingo», «Lunes, miércoles y domingo»… (en orden de lunes a domingo). null = ninguno. */
export function quietDaysLabel(days: readonly number[] | null | undefined): string | null {
  const names = WEEK_DAYS.filter((d) => days?.includes(d.n)).map((d) => d.name);
  if (!names.length) return null;
  const txt = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
  return txt[0].toUpperCase() + txt.slice(1);
}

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
