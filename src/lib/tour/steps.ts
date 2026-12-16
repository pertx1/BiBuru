/**
 * Tutorial con Buru (puro, sin Zod: lo usan cliente y servidor). Un recorrido de 5–7 pasos que enseña SU app según su
 * respuesta de inicio (`profiles.onboarding.start`: vendo / creo / las dos / de cero) y su tipo de negocio.
 * Cada paso abre una pantalla (`href`) y señala el primer elemento visible con `data-tour="…"` de `targets`;
 * si no hay ninguno (p. ej. aún no hay deudas), el globo sale centrado. El dueño nunca lo ve (lo decide el servidor).
 */
import { KINDS, START_IDS, type Kind, type KindFamily, type StartPoint } from "@/lib/onboarding/catalog";

export type TourStep = { id: string; title: string; body: string; href: string | null; targets: string[] };
export type TourInput = { start: StartPoint | null; kind: Kind | null; businessId: string | null };
export type TourState = { done: boolean; step: number; run: number };

export const TOUR_MIN = 5;
export const TOUR_MAX = 7;

const familyOf = (kind: Kind | null): KindFamily | null => (kind ? KINDS.find((k) => k.id === kind)?.family ?? null : null);
const hasStock = (kind: Kind | null) => !kind || (KINDS.find((k) => k.id === kind)?.modules as readonly string[] | undefined)?.includes("stock") === true;

/** Recorrido de quien no contestó la pregunta de inicio (cuentas de antes): por la familia de su negocio. */
export function effectiveStart(i: TourInput): StartPoint {
  if (i.start) return i.start;
  const fam = familyOf(i.kind);
  return fam === "content" ? "create" : fam ? "sell" : "zero";
}

export function tourSteps(i: TourInput): TourStep[] {
  const biz = i.businessId;
  const services = familyOf(i.kind) === "services";
  const orders = biz ? `/negocios/${biz}/pedidos` : "/negocios";
  const S: Record<string, TourStep> = {
    hola: { id: "hola", href: "/", targets: [], title: "Hola, soy Buru", body: "Te enseño tu app en un minuto, según lo que haces. Puedes saltarlo cuando quieras." },
    pedido: {
      id: "pedido", href: orders, targets: ["new-order", "biz:pedidos", "nav:/negocios"],
      title: services ? "Apunta tu primer encargo" : "Apunta tu primer pedido",
      body: services ? "Cada encargo en segundos: cliente, qué y cuánto. Ves lo que cobras y lo que ganas." : "Cada venta en segundos: cliente, qué y cuánto. BiBuru suma, resta el stock y te dice lo que ganas.",
    },
    deben: { id: "deben", href: orders, targets: ["debts", "biz:pedidos"], title: "Así ves quién te debe", body: "Cuánto te deben y desde cuándo. Con un toque mandas un recordatorio amable por WhatsApp o Instagram." },
    stock: { id: "stock", href: biz ? `/negocios/${biz}/stock` : "/negocios", targets: ["stock-reorder", "biz:stock"], title: "Avisa de stock", body: "Pon un mínimo a cada artículo. Cuando baje, sale en «Pedir ya» y te crea la tarea de reponer." },
    calendario: { id: "calendario", href: "/calendario", targets: ["calendar", "create:/calendario"], title: "Tu calendario", body: "Lo que publicas y lo que tienes que hacer, por días. Los puntos de colores son tus publicaciones." },
    idea: { id: "idea", href: "/notas", targets: ["new-note"], title: "Guarda una idea", body: "¿Se te ocurre un vídeo en el metro? Apúntalo aquí en cinco segundos y no se pierde." },
    post: { id: "post", href: "/redes", targets: ["new-post", "create:/redes"], title: "Programa tu primer post", body: "Sube el vídeo, escribe el texto y elige día y hora. Sale solo en Instagram o TikTok." },
    ruta: { id: "ruta", href: "/ruta", targets: ["ruta-next", "nav:/ruta"], title: "Tu Ruta", body: "Misiones cortas para avanzar paso a paso. Cada día que haces algo, sube tu racha." },
    racha: { id: "racha", href: "/ruta", targets: ["ruta-streak"], title: "Tu racha", body: "Cuenta un día si apuntas algo, haces una misión o una lección. Tienes un congelador por semana." },
    aprender: { id: "aprender", href: "/aprender", targets: ["learn-first", "learn-path"], title: "Tu primera lección en Aprender", body: "Lecciones de 3 minutos: precio, cobrar y contenido que vende. Empieza por la primera." },
    fin: { id: "fin", href: null, targets: [], title: "¡Listo!", body: "Si quieres repetir este recorrido, está en Ajustes › Apariencia y menú. ¡A por ello!" },
  };
  const start = effectiveStart(i);
  const plan: Record<StartPoint, string[]> = {
    sell: ["hola", "pedido", "deben", ...(hasStock(i.kind) ? ["stock"] : []), "ruta", "aprender", "fin"],
    create: ["hola", "calendario", "idea", "post", "ruta", "aprender", "fin"],
    both: ["hola", "pedido", "deben", "calendario", "post", "aprender", "fin"],
    zero: ["hola", "ruta", "racha", "aprender", "idea", "fin"],
  };
  return plan[start].slice(0, TOUR_MAX).map((k) => S[k]);
}

/** Estado guardado en `profiles.onboarding` (`tour_done`, `tour_step`). Nunca se fía del jsonb. */
export function normalizeTour(onboarding: unknown): TourState {
  const o = onboarding && typeof onboarding === "object" && !Array.isArray(onboarding) ? (onboarding as Record<string, unknown>) : {};
  const step = typeof o.tour_step === "number" && Number.isInteger(o.tour_step) ? Math.min(Math.max(o.tour_step, 0), TOUR_MAX - 1) : 0;
  const run = typeof o.tour_run === "number" && Number.isInteger(o.tour_run) && o.tour_run >= 0 ? o.tour_run : 0;
  return { done: o.tour_done === true, step, run };
}

export function startFrom(onboarding: unknown): StartPoint | null {
  const s = onboarding && typeof onboarding === "object" ? (onboarding as Record<string, unknown>).start : null;
  return (START_IDS as string[]).includes(String(s)) ? (s as StartPoint) : null;
}

/** ¿La pantalla actual es la del paso? (sin la query). */
export const onStepPage = (pathname: string, href: string | null) => !href || pathname === href.split("?")[0];
