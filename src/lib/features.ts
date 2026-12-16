/**
 * Qué ve cada cuenta. El dueño (`isOwnerEmail`) lo ve todo exactamente como siempre. Las demás cuentas (la app que se vende)
 * tienen una versión más simple: sin Noticias, Favoritos de vídeos, Widgets de iPhone, Conector de Claude ni Proyectos,
 * y con la barra «Inicio · Vender · Crear · Tareas · Más». Los datos nunca se borran: solo se ocultan.
 * Puro y sin Zod: vale en el servidor y en el proxy; al navegador llega ya calculado, por props.
 */
import { DEFAULT_TABS, SECTIONS, SIMPLE_ONLY, type SectionKey } from "@/lib/home/nav";
import { WIDGET_BY_TYPE, type WidgetGroup, type WidgetInstance } from "@/lib/home/layout";

export type Features = {
  owner: boolean;
  /** Noticias (sección, widgets, ajustes y cron). */
  news: boolean;
  /** Favoritos de vídeos con IA: YouTube, TikTok, listas RSS y atajo «Compartir». */
  favorites: boolean;
  /** Widgets de iPhone con Scriptable. */
  iphoneWidgets: boolean;
  /** Conector de Claude (MCP). */
  claude: boolean;
  /** Proyectos (categorías con tareas, notas y vídeos). */
  projects: boolean;
  /** Encender el módulo de producción (bolsa, facturas, reglas Antola). */
  production: boolean;
  /** Asistente de configuración, importar de PROFITY y los paneles «Embudo» y «Lanzamiento». */
  ownerTools: boolean;
  /** Ruta (misiones, racha y tarjeta «Mis números») y su widget. El dueño no la ve: a él no le cambia nada. */
  ruta: boolean;
  /** Aprender (lecciones al estilo Duolingo). Como Ruta: el dueño no la ve. Las lecciones de pago se miran aparte (plan, `learn`). */
  learn: boolean;
  /**
   * Estudio IA (imágenes y vídeos con IA, con créditos de recarga). Lo tienen todas las cuentas; cambia DÓNDE sale:
   * las normales lo ven dentro de Crear y en «Más»; el dueño, solo en «Más» (su barra y sus pantallas no cambian).
   */
  studio: boolean;
  /** Barra simple: Inicio · Vender · Crear · Tareas · Ruta · Más. */
  simpleNav: boolean;
};
export type FeatureFlag = Exclude<keyof Features, "owner" | "simpleNav">;

export function featuresFor({ owner }: { owner: boolean }): Features {
  return { owner, news: owner, favorites: owner, iphoneWidgets: owner, claude: owner, projects: owner, production: owner, ownerTools: owner, ruta: !owner, learn: !owner, studio: true, simpleNav: !owner };
}

// ------------------------------------------------------------------ navegación
export type SectionView = {
  key: SectionKey; href: string; label: string; long: string;
  /** Rutas en las que la pestaña cuenta como activa. */
  match: string[];
  /** Icono distinto del de siempre (Vender = tienda). */
  icon?: "store";
};

const SECTION_NEEDS: Partial<Record<SectionKey, FeatureFlag>> = { noticias: "news", favoritos: "favorites", proyectos: "projects", ruta: "ruta", aprender: "learn", estudio: "studio", embudo: "ownerTools", lanzamiento: "ownerTools" };
const SIMPLE_LABELS: Partial<Record<SectionKey, { label: string; long: string; icon?: "store" }>> = {
  negocios: { label: "Vender", long: "Vender (pedidos, stock, gastos y cobros)", icon: "store" },
};
const MATCH: Partial<Record<SectionKey, string[]>> = { crear: ["/redes", "/calendario", "/bio", "/ofertas"] };

/** Secciones que esta cuenta puede usar (con sus nombres). El dueño: las de siempre, con los mismos nombres. */
export function sectionsFor(f: Features): SectionView[] {
  return SECTIONS
    .filter((s) => (f.simpleNav || !SIMPLE_ONLY.includes(s.key)) && (!SECTION_NEEDS[s.key] || f[SECTION_NEEDS[s.key]!]))
    .map((s) => ({ ...s, ...(f.simpleNav ? SIMPLE_LABELS[s.key] : undefined), match: MATCH[s.key] ?? [s.href] }));
}

/**
 * Barra de las cuentas que no son del dueño: Inicio · Vender · Crear · Tareas · Ruta (+ «Más», fijo).
 * Ruta va la última: con el botón + solo caben 4 y entonces pasa a «Más».
 */
export const SIMPLE_TABS: SectionKey[] = ["inicio", "negocios", "crear", "tareas", "ruta"];

export function defaultTabsFor(f: Features): SectionKey[] {
  return [...(f.simpleNav ? SIMPLE_TABS : DEFAULT_TABS)];
}

/**
 * Barra que se ve: la elegida por la persona (sin las secciones que esta cuenta no tiene; nunca se pisa lo guardado)
 * o, si no eligió nada o no queda nada, la de por defecto de su tipo de cuenta.
 */
export function visibleTabs(saved: SectionKey[] | null, f: Features, max: number): SectionKey[] {
  const allowed = new Set(sectionsFor(f).map((s) => s.key));
  const kept = (saved ?? []).filter((k) => allowed.has(k)).slice(0, max);
  return kept.length ? kept : defaultTabsFor(f).slice(0, max);
}

export function isActiveHref(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
export const isSectionActive = (pathname: string, s: Pick<SectionView, "match">) => s.match.some((h) => isActiveHref(pathname, h));

/** «Más»: lo que no está en la barra ni dentro de una pestaña de la barra (Crear ya lleva Redes, Calendario, Link in bio y Marcas). Ajustes siempre. */
export function moreFor(tabs: SectionKey[], f: Features): SectionView[] {
  const all = sectionsFor(f);
  const covered = new Set(all.filter((s) => tabs.includes(s.key)).flatMap((s) => s.match));
  return all.filter((s) => s.key === "ajustes" || (!tabs.includes(s.key) && !covered.has(s.href)));
}

/** Barra lateral de escritorio (sin Revisión ni Objetivos, a petición). El dueño: la de siempre, en el mismo orden. */
const OWNER_SIDEBAR: SectionKey[] = ["inicio", "chat", "bandeja", "tareas", "calendario", "negocios", "proyectos", "noticias", "redes", "ahorro", "notas", "favoritos", "ajustes"];
const SIMPLE_SIDEBAR_MORE: SectionKey[] = ["aprender", "estudio", "bandeja", "notas", "ahorro", "chat", "ajustes"];

export function sidebarFor(f: Features): { primary: SectionView[]; secondary: SectionView[] } {
  const byKey = new Map(sectionsFor(f).map((s) => [s.key, s]));
  const pick = (keys: SectionKey[]) => keys.flatMap((k) => (byKey.has(k) ? [byKey.get(k)!] : []));
  return f.simpleNav ? { primary: pick(SIMPLE_TABS), secondary: pick(SIMPLE_SIDEBAR_MORE) } : { primary: pick(OWNER_SIDEBAR), secondary: [] };
}

// ------------------------------------------------------------------ rutas ocultas
const BLOCKED: { prefix: string; need: FeatureFlag; to: string }[] = [
  { prefix: "/noticias", need: "news", to: "/" },
  { prefix: "/favoritos", need: "favorites", to: "/" },
  { prefix: "/proyectos", need: "projects", to: "/" },
  { prefix: "/api/google", need: "favorites", to: "/ajustes" },
  { prefix: "/embudo", need: "ownerTools", to: "/" },
  { prefix: "/lanzamiento", need: "ownerTools", to: "/" },
  { prefix: "/estudio/admin", need: "ownerTools", to: "/estudio" },
  { prefix: "/estudio", need: "studio", to: "/" },
];

/** Adónde mandar una ruta que esta cuenta no tiene (null = se puede abrir). */
export function blockedRedirect(pathname: string, f: Features): string | null {
  const hit = BLOCKED.find((b) => !f[b.need] && (pathname === b.prefix || pathname.startsWith(`${b.prefix}/`)));
  return hit ? hit.to : null;
}

// ------------------------------------------------------------------ widgets y buscador
const GROUP_NEEDS: Partial<Record<WidgetGroup, FeatureFlag>> = { favoritos: "favorites", noticias: "news", ruta: "ruta" };

/** Grupos del catálogo de Inicio que esta cuenta no ve. */
export function hiddenWidgetGroups(f: Features): WidgetGroup[] {
  return (Object.keys(GROUP_NEEDS) as WidgetGroup[]).filter((g) => !f[GROUP_NEEDS[g]!]);
}

export function widgetAllowed(type: string, f: Features): boolean {
  const meta = WIDGET_BY_TYPE.get(type);
  return !!meta && !hiddenWidgetGroups(f).includes(meta.group);
}

/** Quita de una disposición los widgets que esta cuenta no tiene (lo guardado no se toca hasta que la persona guarde). */
export function filterLayout(layout: WidgetInstance[], f: Features): WidgetInstance[] {
  return layout.filter((w) => widgetAllowed(w.type, f));
}

/** Tipos de resultado del buscador que esta cuenta ve. */
export function searchKindAllowed(kind: string, f: Features): boolean {
  return kind !== "video" || f.favorites;
}
