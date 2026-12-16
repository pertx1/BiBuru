/**
 * Inicio personalizable: catálogo de widgets (metadatos puros, válidos en cliente y servidor),
 * disposición por defecto y normalización de lo guardado en `user_ui_prefs.home_widgets`.
 * Para añadir un widget: darlo de alta aquí (WIDGETS) y su componente en `src/components/home/registry.tsx`.
 */

export type WidgetSize = "s" | "m" | "l";
export type WidgetGroup = "negocios" | "tareas" | "calendario" | "objetivos" | "captura" | "favoritos" | "noticias" | "redes" | "ia" | "ahorro" | "ruta";
export type PreviewKind = "finance" | "line" | "number" | "list" | "ring" | "bars" | "input" | "agenda" | "calendar" | "text";

/** Ajustes editables de un widget (el formulario de ajustes se genera a partir de esto). */
export type SettingField =
  | { key: string; label: string; kind: "business"; allowAll: boolean }
  | { key: string; label: string; kind: "choice"; options: { value: string; label: string }[] }
  /** Elemento del usuario (objetivo, carpeta, categoría de vídeos). "" = automático / sin elegir. */
  | { key: string; label: string; kind: "goal" | "folder" | "category"; emptyLabel: string };

export type WidgetMeta = {
  type: string;
  group: WidgetGroup;
  title: string;
  description: string;
  sizes: WidgetSize[];
  defaultSize: WidgetSize;
  preview: PreviewKind;
  fields: SettingField[];
  defaults: Record<string, string>;
};

export const GROUP_LABELS: Record<WidgetGroup, string> = {
  negocios: "Negocios", tareas: "Tareas", calendario: "Calendario", objetivos: "Objetivos",
  captura: "Captura y notas", favoritos: "Favoritos", noticias: "Noticias", redes: "Redes sociales", ia: "IA", ahorro: "Ahorro", ruta: "Tu ruta",
};

export const SIZE_LABELS: Record<WidgetSize, string> = { s: "Pequeño", m: "Mediano", l: "Grande" };

const business = (allowAll = true): SettingField => ({ key: "business", label: "Negocio", kind: "business", allowAll });
const goal = (emptyLabel: string): SettingField => ({ key: "goal", label: "Objetivo", kind: "goal", emptyLabel });
const w = (type: string, group: WidgetGroup, title: string, description: string, preview: PreviewKind, sizes: WidgetSize[], fields: SettingField[] = [], defaults: Record<string, string> = {}): WidgetMeta =>
  ({ type, group, title, description, preview, sizes, defaultSize: sizes[0], fields, defaults: Object.fromEntries(fields.map((f) => [f.key, defaults[f.key] ?? (f.kind === "business" && f.allowAll ? "all" : "")])) });

export const WIDGETS: WidgetMeta[] = [
  {
    type: "finance-summary", group: "negocios", title: "Resumen financiero", preview: "finance",
    description: "Ingresos, gastos y beneficio totales, con el gráfico de los últimos meses.",
    sizes: ["l"], defaultSize: "l",
    fields: [business(), { key: "months", label: "Meses del gráfico", kind: "choice", options: [{ value: "6", label: "Desde el principio (mín. 6 meses)" }, { value: "3", label: "3 meses" }, { value: "12", label: "12 meses" }] }],
    defaults: { business: "all", months: "6" },
  },
  {
    type: "sales", group: "negocios", title: "Ventas del periodo", preview: "line",
    description: "Ventas del periodo elegido arriba, comparadas con el anterior.",
    sizes: ["s", "m", "l"], defaultSize: "m", fields: [business()], defaults: { business: "all" },
  },
  {
    type: "profit", group: "negocios", title: "Beneficio y margen", preview: "line",
    description: "Beneficio del periodo, su margen y la comparación con el anterior.",
    sizes: ["s", "m", "l"], defaultSize: "m", fields: [business()], defaults: { business: "all" },
  },
  {
    type: "tasks-today", group: "tareas", title: "Tareas de hoy", preview: "list",
    description: "Lo que toca hoy y lo atrasado. Se pueden marcar desde aquí.",
    sizes: ["m", "l"], defaultSize: "m", fields: [], defaults: {},
  },
  {
    type: "agenda-today", group: "calendario", title: "Agenda de hoy", preview: "agenda",
    description: "Los eventos de hoy, por hora.",
    sizes: ["s", "m"], defaultSize: "s", fields: [], defaults: {},
  },
  {
    type: "quick-capture", group: "captura", title: "Captura rápida", preview: "input",
    description: "Apunta una idea, tarea, gasto o enlace en segundos (también con voz).",
    sizes: ["m", "l"], defaultSize: "m", fields: [], defaults: {},
  },
  {
    type: "goals-active", group: "objetivos", title: "Objetivos activos", preview: "bars",
    description: "Tus objetivos activos con su barra de progreso.",
    sizes: ["m", "l"], defaultSize: "m", fields: [business()], defaults: { business: "all" },
  },
  {
    type: "inbox", group: "captura", title: "Bandeja de entrada", preview: "number",
    description: "Capturas pendientes de revisar.",
    sizes: ["s", "m"], defaultSize: "s", fields: [], defaults: {},
  },
  {
    type: "videos-to-watch", group: "favoritos", title: "Vídeos por ver", preview: "list",
    description: "Los últimos vídeos guardados que aún no has visto.",
    sizes: ["s", "m"], defaultSize: "s", fields: [], defaults: {},
  },
  // ---------------------------------------------------------------- tanda 2
  w("expenses-category", "negocios", "Gastos por categoría", "En qué se va el dinero en el periodo elegido arriba.", "bars", ["m", "l"], [business()]),
  w("orders", "negocios", "Pedidos", "Pedidos pendientes de enviar o los últimos pedidos.", "list", ["m", "l"],
    [business(), { key: "show", label: "Mostrar", kind: "choice", options: [{ value: "pending", label: "Pendientes" }, { value: "latest", label: "Últimos" }] }], { show: "pending" }),
  w("pending-receivables", "negocios", "Pendiente de cobro", "Cuánto te deben, en cuántos pedidos y quién (de un negocio o de todos).", "number", ["m", "s", "l"], [business()]),
  w("stock-missing", "negocios", "Stock que falta", "Lo que hay que reponer: pedidos pendientes sin cubrir o por debajo del mínimo.", "list", ["m", "s", "l"], [business()]),
  w("stock-dead", "negocios", "Stock parado", "Dinero inmovilizado en lo que no sale desde hace 30, 60 o 90 días, con los 3 peores.", "list", ["m", "s"],
    [business(), { key: "days", label: "Sin salir desde hace", kind: "choice", options: [{ value: "30", label: "30 días" }, { value: "60", label: "60 días" }, { value: "90", label: "90 días" }] }], { days: "60" }),
  w("sales-monthly", "negocios", "Ventas por mes", "Ingresos, gastos y beneficio mes a mes.", "bars", ["l", "m"],
    [business(), { key: "months", label: "Meses", kind: "choice", options: [{ value: "6", label: "Desde el principio (mín. 6 meses)" }, { value: "12", label: "12 meses" }] }], { months: "6" }),
  w("orders-status", "negocios", "Pedidos por estado", "Cuántos pedidos hay en cada estado; un toque abre la lista filtrada.", "number", ["m", "l", "s"], [business()]),
  w("top-products", "negocios", "Productos más vendidos", "Lo que más se vende en el periodo elegido arriba.", "bars", ["m", "l"], [business()]),
  w("stock-summary", "negocios", "Resumen de stock", "Unidades disponibles y valor a coste del stock de un negocio.", "number", ["m", "s", "l"], [business(false)]),
  w("print-bag", "negocios", "Bolsa imprenta", "Lo que hay que llevar a imprimir por los pedidos «Sin hacer».", "list", ["m", "l", "s"], [business(false)]),
  w("invoices-latest", "negocios", "Últimas facturas", "Las últimas facturas guardadas de un negocio.", "list", ["m", "l", "s"], [business(false)]),
  w("antola-rules", "negocios", "Reglas Antola", "Reglas de color de DTF y si Antola está conectado.", "list", ["s", "m"], [business(false)]),
  w("business-compare", "negocios", "Comparativa entre negocios", "Ventas y beneficio de cada negocio en el periodo, frente al anterior.", "bars", ["m", "l"]),
  w("ruta", "ruta", "Tu ruta", "Tu racha de la semana, el progreso de tu ruta y la siguiente misión.", "ring", ["l", "m"]),
  w("savings", "ahorro", "Ahorro", "Una línea fina de lado a lado: disponible, ahorrado y la hucha más próxima.", "line", ["l"]),
  w("review-today", "tareas", "Revisión de hoy", "Tu revisión diaria (y la semanal o mensual) hasta que pulses «Revisado».", "list", ["m", "l", "s"]),
  w("tasks-nodate", "tareas", "Sin fecha", "Tareas sin fecha: siguen aquí cada día hasta que las hagas. Complétalas, ponles fecha o ábrelas.", "list", ["m", "l", "s"]),
  w("tasks-overdue", "tareas", "Atrasadas", "Tareas que se pasaron de fecha.", "list", ["m", "l", "s"]),
  w("tasks-week", "tareas", "Próximos 7 días", "Lo que viene esta semana, día a día.", "list", ["m", "l"]),
  w("tasks-business", "tareas", "Tareas del negocio", "Tareas abiertas de un negocio; abre Tareas filtrada por ese negocio.", "list", ["m", "l"], [business(false)]),
  w("tasks-done-week", "tareas", "Completadas esta semana", "Cuántas tareas has terminado cada día (de lunes a domingo).", "bars", ["s", "m"]),
  w("next-event", "calendario", "Próximo evento", "El siguiente evento con cuenta atrás.", "agenda", ["s", "m"]),
  w("month-calendar", "calendario", "Calendario del mes", "Mini calendario con los días que tienen algo.", "calendar", ["m", "l"]),
  w("week-glance", "calendario", "Semana de un vistazo", "Eventos y tareas de lunes a domingo.", "calendar", ["m", "l"]),
  w("goal-ring", "objetivos", "Progreso de un objetivo", "Anillo con el avance de un objetivo.", "ring", ["s", "m"], [goal("El más avanzado")]),
  w("goal-deadline", "objetivos", "Objetivo más urgente", "El objetivo activo con la fecha límite más cercana.", "ring", ["s", "m"]),
  w("goal-trend", "objetivos", "Evolución de un objetivo", "Línea con el histórico de un objetivo.", "line", ["m", "l"], [goal("El primero activo")]),
  w("notes-pinned", "captura", "Notas fijadas", "Tus notas fijadas, a mano.", "list", ["m", "l", "s"]),
  w("notes-recent", "captura", "Últimas notas", "Las notas editadas más recientemente.", "list", ["m", "l", "s"]),
  w("folder-shortcut", "captura", "Carpeta", "Acceso directo a una carpeta de notas.", "number", ["s", "m"], [{ key: "folder", label: "Carpeta", kind: "folder", emptyLabel: "Elige una carpeta" }]),
  w("videos-top", "favoritos", "Más útiles", "Vídeos con utilidad 4–5 que aún no has archivado.", "list", ["m", "l", "s"]),
  w("video-ideas", "favoritos", "Ideas sin convertir", "Ideas accionables de tus vídeos que aún no son tareas.", "list", ["m", "l"]),
  w("videos-recent", "favoritos", "Últimos guardados", "Los últimos vídeos que has guardado.", "list", ["m", "l", "s"]),
  w("videos-category", "favoritos", "Vídeos por categoría", "Cuántos vídeos tienes en cada categoría.", "bars", ["s", "m"], [{ key: "category", label: "Categoría", kind: "category", emptyLabel: "Todas (recuento)" }]),
  w("news-today", "noticias", "Noticias de hoy", "El resumen de noticias útiles de hoy, con la foto de la principal.", "finance", ["m", "l"]),
  w("news-idea", "noticias", "Idea del día", "Una acción para ganar más o escalar, sacada de las noticias de hoy.", "text", ["m", "l", "s"]),
  w("news-business", "noticias", "Noticias de un negocio", "Las noticias de hoy que aplican a un negocio concreto.", "list", ["m", "l"], [business(false)]),
  w("social-followers", "redes", "Seguidores", "Seguidores de tus cuentas de Instagram y TikTok y su cambio en 7 días (de todas o de un negocio).", "list", ["m", "s", "l"], [business()]),
  w("social-best", "redes", "Mejor publicación de la semana", "La publicación con más interacciones de los últimos 7 días.", "text", ["m", "l"]),
  w("social-upcoming", "redes", "Próximas publicaciones", "Lo que tienes programado en Instagram y TikTok.", "list", ["m", "l", "s"]),
  w("collabs-due", "redes", "Colaboraciones por cobrar", "Lo que te deben las marcas por lo ya entregado, las atrasadas y recordar el pago.", "number", ["m", "s", "l"]),
  w("content-buffer", "redes", "Colchón de contenido", "Cuántos de los próximos días tienes contenido listo, los huecos y crear en el primero. Respeta tus días de descanso.", "number", ["m", "s"], [business()]),
  w("ai-ask", "ia", "Preguntar al asistente", "Escribe una pregunta y se abre el chat con la respuesta.", "input", ["m", "l"]),
  w("ai-brief", "ia", "Resumen del día", "La IA resume tu día una vez por la mañana (se guarda para no gastar de más).", "text", ["m", "l"]),
  w("ai-usage", "ia", "Consumo de IA", "Gasto de IA del mes frente a tu presupuesto.", "ring", ["s", "m"]),
  w("ai-suggest", "ia", "¿Qué hago ahora?", "La IA te sugiere la siguiente acción (al pulsar; se reutiliza unas horas).", "text", ["m", "l"]),
];

export const WIDGET_BY_TYPE = new Map(WIDGETS.map((w) => [w.type, w]));

export type WidgetInstance = { id: string; type: string; size: WidgetSize; settings: Record<string, string> };

export const MAX_WIDGETS = 40;

/**
 * Valida una instancia guardada (mismas reglas que `layoutSchema` en `layout-schema.ts`), sin Zod:
 * este módulo lo importa Inicio en el navegador y Zod pesa ~380 KB.
 */
function parseInstance(item: unknown): { id: string; type: string; size: WidgetSize; settings: Record<string, string> } | null {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const o = item as Record<string, unknown>;
  if (typeof o.id !== "string" || !/^[a-z0-9-]{4,40}$/i.test(o.id)) return null;
  if (typeof o.type !== "string" || o.type.length > 40) return null;
  if (o.size !== "s" && o.size !== "m" && o.size !== "l") return null;
  const settings: Record<string, string> = {};
  if (o.settings !== undefined) {
    if (!o.settings || typeof o.settings !== "object" || Array.isArray(o.settings)) return null;
    for (const [k, v] of Object.entries(o.settings)) {
      if (k.length > 40 || typeof v !== "string" || v.length > 80) return null;
      settings[k] = v;
    }
  }
  return { id: o.id, type: o.type, size: o.size, settings };
}

/** Disposición por defecto (el Resumen financiero siempre el primero). */
export const DEFAULT_LAYOUT: WidgetInstance[] = [
  "finance-summary", "savings", "review-today", "tasks-today", "tasks-nodate", "news-today", "quick-capture", "agenda-today", "inbox", "sales", "profit", "goals-active", "videos-to-watch",
].map((type, i) => {
  const m = WIDGET_BY_TYPE.get(type)!;
  return { id: `def-${i + 1}`, type, size: m.defaultSize, settings: { ...m.defaults } };
});

/**
 * Widgets fijos que la app añade UNA vez a un Inicio ya personalizado (detrás de `after` o al principio).
 * Se recuerdan en `user_ui_prefs.seeded_widgets`: si luego los quitas, no vuelven.
 */
export const SEED_WIDGETS: { type: string; after: string | null }[] = [
  { type: "tasks-nodate", after: "tasks-today" },
  { type: "review-today", after: "finance-summary" },
  { type: "savings", after: "finance-summary" },
];

export function seedLayout(layout: WidgetInstance[], seeded: string[], idFor: (type: string) => string): { layout: WidgetInstance[]; seeded: string[]; changed: boolean } {
  let out = layout, changed = false;
  const done = new Set(seeded);
  for (const s of SEED_WIDGETS) {
    if (done.has(s.type)) continue;
    done.add(s.type); changed = true;
    if (out.some((w) => w.type === s.type)) continue;
    const inst = newInstance(s.type, idFor(s.type));
    if (!inst) continue;
    const at = s.after ? out.findIndex((w) => w.type === s.after) : -1;
    out = at >= 0 ? [...out.slice(0, at + 1), inst, ...out.slice(at + 1)] : [inst, ...out];
  }
  return { layout: out.slice(0, MAX_WIDGETS), seeded: [...done], changed };
}

/** Ajustes válidos para el widget: rellena los que falten y descarta los desconocidos o fuera de rango. */
export function cleanSettings(meta: WidgetMeta, raw: Record<string, unknown> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of meta.fields) {
    const v = raw?.[f.key];
    let ok = typeof v === "string";
    if (ok && f.kind === "choice") ok = f.options.some((o) => o.value === v);
    if (ok && f.kind === "business") ok = (v === "all" && f.allowAll) || /^[0-9a-f-]{36}$/i.test(v as string);
    if (ok && (f.kind === "goal" || f.kind === "folder" || f.kind === "category")) ok = v === "" || /^[0-9a-f-]{36}$/i.test(v as string);
    out[f.key] = ok ? (v as string) : (meta.defaults[f.key] ?? "");
  }
  return out;
}

/**
 * Convierte lo guardado (o null) en una disposición válida: sin tipos desconocidos, sin ids repetidos,
 * tamaños permitidos y ajustes completos. Nunca lanza: si algo está mal se queda la parte buena.
 * `fallback` (por defecto, la de Inicio) se usa si no hay nada guardado; `allowed` limita los tipos (Resumen de un negocio).
 */
export function normalizeLayout(raw: unknown, opts: { fallback?: WidgetInstance[]; allowed?: ReadonlySet<string> } = {}): WidgetInstance[] {
  const fallback = opts.fallback ?? DEFAULT_LAYOUT;
  if (raw == null || !Array.isArray(raw)) return fallback.map((w) => ({ ...w, settings: { ...w.settings } }));
  const seen = new Set<string>();
  const out: WidgetInstance[] = [];
  for (const item of raw.slice(0, MAX_WIDGETS)) {
    const p = parseInstance(item);
    if (!p) continue;
    const meta = WIDGET_BY_TYPE.get(p.type);
    if (!meta || seen.has(p.id) || (opts.allowed && !opts.allowed.has(meta.type))) continue;
    seen.add(p.id);
    out.push({ id: p.id, type: meta.type, size: meta.sizes.includes(p.size) ? p.size : meta.defaultSize, settings: cleanSettings(meta, p.settings) });
  }
  return out;
}

/** Instancia nueva de un widget del catálogo, con id aleatorio. */
export function newInstance(type: string, id: string): WidgetInstance | null {
  const meta = WIDGET_BY_TYPE.get(type);
  return meta ? { id, type, size: meta.defaultSize, settings: { ...meta.defaults } } : null;
}

// ------------------------------------------------------------------ Resumen de cada negocio
/** Widgets que se pueden poner en el Resumen de un negocio (allí el negocio va fijo: no se elige en los ajustes). */
export const BUSINESS_WIDGETS: ReadonlySet<string> = new Set([
  "finance-summary", "profit", "sales", "sales-monthly", "expenses-category", "orders", "orders-status", "pending-receivables", "top-products",
  "stock-missing", "stock-summary", "stock-dead", "print-bag", "invoices-latest", "antola-rules", "social-followers", "tasks-business", "goals-active",
]);

/** Disposición por defecto del Resumen de un negocio (Bolsa imprenta y Reglas Antola solo con el módulo de producción). */
export function defaultBusinessLayout(production: boolean): WidgetInstance[] {
  const types: [string, WidgetSize?, Record<string, string>?][] = [
    ["finance-summary", "l"], ["profit", "m"], ["orders-status", "m"], ["orders", "m", { show: "latest" }], ["pending-receivables", "m"],
    ["sales-monthly", "l"], ["expenses-category", "m"], ["top-products", "m"], ["stock-missing", "m"], ["stock-summary", "m"],
    ...(production ? [["print-bag", "m"], ["invoices-latest", "m"], ["antola-rules", "m"]] as [string, WidgetSize][] : []),
    ["social-followers", "m"], ["tasks-business", "m"], ["goals-active", "m"],
  ];
  return types.map(([type, size, extra], i) => {
    const m = WIDGET_BY_TYPE.get(type)!;
    return { id: `biz-${i + 1}`, type, size: size && m.sizes.includes(size) ? size : m.defaultSize, settings: { ...m.defaults, ...extra } };
  });
}

/** Disposición del Resumen de un negocio a partir de lo guardado (objeto por negocio). */
export function normalizeBusinessLayout(raw: unknown, businessId: string, production: boolean): WidgetInstance[] {
  const saved = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>)[businessId] : null;
  return normalizeLayout(saved ?? null, { fallback: defaultBusinessLayout(production), allowed: BUSINESS_WIDGETS });
}

/** Dentro de un negocio, todos los widgets usan ese negocio (sea cual sea el ajuste guardado). */
export const withBusiness = (w: WidgetInstance, businessId: string): WidgetInstance =>
  WIDGET_BY_TYPE.get(w.type)?.fields.some((f) => f.kind === "business") ? { ...w, settings: { ...w.settings, business: businessId } } : w;

/** Clases de rejilla: 2 columnas en móvil, 4 en escritorio. */
export const SIZE_CLASSES: Record<WidgetSize, string> = {
  s: "col-span-1",
  m: "col-span-2",
  l: "col-span-2 md:col-span-4",
};

// ------------------------------------------------------------------ periodo común de Inicio
export type HomePeriodKey = "hoy" | "7d" | "30d" | "mes" | "ano";
export const HOME_PERIODS: { key: HomePeriodKey; label: string }[] = [
  { key: "hoy", label: "Hoy" }, { key: "7d", label: "7 días" }, { key: "30d", label: "30 días" }, { key: "mes", label: "Este mes" }, { key: "ano", label: "Este año" },
];
export const parseHomePeriod = (v: string | undefined): HomePeriodKey => (HOME_PERIODS.some((p) => p.key === v) ? (v as HomePeriodKey) : "30d");
