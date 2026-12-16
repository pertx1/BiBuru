/**
 * Barra inferior personalizable: hasta 5 secciones elegidas (en orden) + «Más» siempre al final.
 * El botón + de captura en el centro es opcional (`show_capture_button`, apagado por defecto); con él caben 4 secciones.
 * Se guarda en `user_ui_prefs.mobile_tabs` (null = por defecto).
 */
export type SectionKey = "inicio" | "revision" | "tareas" | "negocios" | "proyectos" | "calendario" | "objetivos" | "noticias" | "redes" | "notas" | "favoritos" | "bandeja" | "chat" | "ajustes" | "ahorro" | "crear" | "ruta" | "aprender" | "embudo" | "lanzamiento" | "bio" | "ofertas" | "estudio";

export const SECTIONS: { key: SectionKey; href: string; label: string; long: string }[] = [
  { key: "inicio", href: "/", label: "Inicio", long: "Inicio" },
  { key: "revision", href: "/revision", label: "Revisión", long: "Revisión (diaria, semanal y mensual)" },
  { key: "tareas", href: "/tareas", label: "Tareas", long: "Tareas" },
  { key: "negocios", href: "/negocios", label: "Negocios", long: "Negocios" },
  { key: "proyectos", href: "/proyectos", label: "Proyectos", long: "Proyectos (categorías con tareas, notas y vídeos)" },
  { key: "calendario", href: "/calendario", label: "Calendario", long: "Calendario" },
  { key: "objetivos", href: "/objetivos", label: "Objetivos", long: "Objetivos" },
  { key: "noticias", href: "/noticias", label: "Noticias", long: "Noticias" },
  { key: "redes", href: "/redes", label: "Redes", long: "Redes (Instagram y TikTok)" },
  { key: "ahorro", href: "/ahorro", label: "Ahorro", long: "Ahorro (caja personal y huchas)" },
  { key: "ruta", href: "/ruta", label: "Ruta", long: "Tu ruta (misiones y racha)" },
  { key: "bio", href: "/bio", label: "Link in bio", long: "Link in bio y media kit" },
  { key: "ofertas", href: "/ofertas", label: "Marcas", long: "Marcas (ofertas de publicidad y UGC)" },
  { key: "aprender", href: "/aprender", label: "Aprender", long: "Aprender (lecciones de 3 minutos)" },
  // Imágenes y vídeos con IA (créditos de recarga). Cuentas normales: dentro de Crear y en «Más»; el dueño, solo en «Más».
  { key: "estudio", href: "/estudio", label: "Estudio IA", long: "Estudio IA (imágenes y vídeos con IA)" },
  { key: "notas", href: "/notas", label: "Notas", long: "Notas" },
  { key: "favoritos", href: "/favoritos", label: "Favoritos", long: "Favoritos" },
  { key: "bandeja", href: "/bandeja", label: "Bandeja", long: "Bandeja de entrada" },
  { key: "chat", href: "/chat", label: "Asistente", long: "Asistente (chat con IA)" },
  { key: "ajustes", href: "/ajustes", label: "Ajustes", long: "Ajustes" },
  // Solo el dueño (en «Más»): medición de las landings.
  { key: "embudo", href: "/embudo", label: "Embudo", long: "Embudo (visitas y registros de la web)" },
  // Solo el dueño (en «Más»): modo de la facturación, fecha de lanzamiento y lista de espera.
  { key: "lanzamiento", href: "/lanzamiento", label: "Lanzamiento", long: "Lanzamiento (planes, fecha y lista de espera)" },
  // Solo en la barra simple de las cuentas que no son del dueño (ver `src/lib/features.ts`): Redes y Calendario juntos.
  { key: "crear", href: "/redes", label: "Crear", long: "Crear (contenido y calendario)" },
];
export const SECTION_BY_KEY = new Map(SECTIONS.map((s) => [s.key, s]));
/** Secciones que solo existen en la barra simple (cuentas que no son del dueño). */
export const SIMPLE_ONLY: readonly SectionKey[] = ["crear"];

export const MAX_TABS = 5;
export const MAX_TABS_WITH_CAPTURE = 4;
export const maxTabs = (showCapture: boolean) => (showCapture ? MAX_TABS_WITH_CAPTURE : MAX_TABS);
export const DEFAULT_TABS: SectionKey[] = ["inicio", "tareas", "negocios"];

/** Lista válida: claves conocidas, sin repetir, como mucho `max` (5, o 4 con el botón +). Vacía o inválida = la de por defecto. */
export function normalizeTabs(raw: unknown, max: number = MAX_TABS): SectionKey[] {
  if (!Array.isArray(raw)) return [...DEFAULT_TABS];
  const out: SectionKey[] = [];
  for (const k of raw) if (typeof k === "string" && SECTION_BY_KEY.has(k as SectionKey) && !out.includes(k as SectionKey)) out.push(k as SectionKey);
  return out.length ? out.slice(0, max) : [...DEFAULT_TABS];
}

/** Lo que va en «Más»: todo lo que no está en la barra (Ajustes siempre, para no perderlo). */
export function moreSections(tabs: SectionKey[]) {
  return SECTIONS.filter((s) => !SIMPLE_ONLY.includes(s.key) && (!tabs.includes(s.key) || s.key === "ajustes"));
}

/** Reparto alrededor del botón + (si se muestra): con la pestaña «Más» incluida, la mitad (redondeando a la baja) a la izquierda. */
export function splitTabs<T>(items: T[]): { left: T[]; right: T[] } {
  const half = Math.floor(items.length / 2);
  return { left: items.slice(0, half), right: items.slice(half) };
}
