/**
 * Embudo propio y anónimo (sin cookies de terceros). Puro y sin Zod: lo usan el navegador, la API y el panel.
 * Lo único que se guarda: un id aleatorio del navegador (localStorage), el paso, la página y la fuente UTM.
 */
export const FUNNEL_EVENTS = ["landing_view", "test_start", "test_done", "signup_click", "signup", "first_action"] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];
export const FUNNEL_LABEL: Record<FunnelEvent, string> = {
  landing_view: "Visitas", test_start: "Empiezan el test", test_done: "Terminan el test", signup_click: "Clic en «Crear cuenta»",
  signup: "Cuentas creadas", first_action: "Primera acción",
};
/** Claves de localStorage. */
export const ANON_KEY = "bb_anon";
export const TOUCH_KEY = "bb_touch";
export const FIRST_ACTION_KEY = "bb_first_action";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isAnonId = (s: unknown): s is string => typeof s === "string" && UUID.test(s);

/** Valor UTM limpio: minúsculas, letras/números/guiones, ≤ max. Vacío = null. */
export function cleanUtm(raw: string | null | undefined, max = 40): string | null {
  const t = (raw ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max);
  return t || null;
}

/** Fuente sin UTM: el dominio de quien enlaza (sin ruta ni datos), si es de fuera. «directo» si no hay. */
export function sourceFromReferrer(referrer: string | null | undefined, ownHost: string): string {
  try {
    if (!referrer) return "directo";
    const h = new URL(referrer).hostname.replace(/^www\./, "").replace(/^m\./, "");
    if (!h || h === ownHost.replace(/^www\./, "")) return "directo";
    const known: [RegExp, string][] = [[/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)l\.instagram\.com$/, "instagram"], [/(^|\.)google\./, "google"], [/(^|\.)youtube\.com$/, "youtube"], [/(^|\.)t\.co$|(^|\.)x\.com$|twitter\.com$/, "x"], [/(^|\.)facebook\.com$/, "facebook"], [/(^|\.)bing\.com$/, "bing"]];
    for (const [re, name] of known) if (re.test(h)) return name;
    return cleanUtm(h) ?? "directo";
  } catch { return "directo"; }
}

/** Ruta pública que se apunta (sin query ni datos): solo las primeras partes, ≤ 80. */
export const cleanPath = (p: string | null | undefined) => (p ?? "").split(/[?#]/)[0].replace(/[^a-z0-9/_-]/gi, "").slice(0, 80) || "/";

/** Enlace de «Crear cuenta» con UTM: de qué landing (campaign) y de qué botón (content). */
export function signupHref(campaign: string, content: string): string {
  const q = new URLSearchParams({ modo: "crear", utm_source: "biburu", utm_medium: "landing", utm_campaign: campaign, utm_content: content });
  return `/login?${q.toString()}`;
}

export type DailyRow = { day: string; source: string; event: string; people: number };
/** Resumen del panel: totales por paso y por fuente (filas = fuentes; columnas = pasos), y conversión visita → cuenta. */
export function summarize(rows: DailyRow[]) {
  const totals = Object.fromEntries(FUNNEL_EVENTS.map((e) => [e, 0])) as Record<FunnelEvent, number>;
  const bySource = new Map<string, Record<FunnelEvent, number>>();
  const byDay = new Map<string, Record<FunnelEvent, number>>();
  for (const r of rows) {
    if (!(FUNNEL_EVENTS as readonly string[]).includes(r.event)) continue;
    const e = r.event as FunnelEvent;
    totals[e] += r.people;
    for (const [map, key] of [[bySource, r.source], [byDay, r.day]] as const) {
      const row = map.get(key) ?? (Object.fromEntries(FUNNEL_EVENTS.map((x) => [x, 0])) as Record<FunnelEvent, number>);
      row[e] += r.people;
      map.set(key, row);
    }
  }
  const sources = [...bySource.entries()].sort((a, b) => b[1].landing_view - a[1].landing_view || a[0].localeCompare(b[0]));
  const days = [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  const conversionBp = totals.landing_view ? Math.round((totals.signup * 10000) / totals.landing_view) : null;
  return { totals, sources, days, conversionBp };
}
