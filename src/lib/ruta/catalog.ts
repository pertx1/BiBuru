/**
 * Rutas guiadas (datos puros, sin Zod: los usa el cliente). Cada ruta son etapas con ids de misiones de `missions.ts`.
 * Qué ruta toca: por tipo de negocio y etapa (`routeFor`). La persona puede cambiarla; el progreso se guarda por misión.
 */
import { KINDS, type Kind, type KindFamily, type Stage, type StartPoint } from "@/lib/onboarding/catalog";
import { MISSION_BY_ID, type FactKey, type Guide, type MissionDef } from "./missions";

export type RouteStage = { id: string; title: string; missions: string[] };
export type RouteDef = { id: string; title: string; short: string; promise: string; audience: string; stages: RouteStage[] };

export const ROUTES: RouteDef[] = [
  {
    id: "primera-venta", title: "De la idea a tu primera venta", short: "Primera venta", audience: "Tiendas, ropa, reventa, digitales y personalización",
    promise: "Tu primera venta, paso a paso: misiones cortas para vender la primera unidad y saber si de verdad ganas dinero con ella.",
    stages: [
      { id: "aterriza", title: "Aterriza la idea", missions: ["start", "idea-note", "competitors", "goal"] },
      { id: "numeros", title: "Números antes de vender", missions: ["first-product", "priced", "margin", "first-expense"] },
      { id: "escaparate", title: "Prepara el escaparate", missions: ["photos", "channel-fees", "payment-note", "connect-social"] },
      { id: "vende", title: "Sal a vender", missions: ["tell-10", "first-post", "first-sale", "first-paid"] },
      { id: "repite", title: "Que no sea casualidad", missions: ["three-customers", "ten-orders", "first-review", "share-numbers"] },
    ],
  },
  {
    id: "primer-cliente", title: "Tu primer cliente", short: "Primer cliente", audience: "Servicios, foto y vídeo, UGC y agencias",
    promise: "De «sé hacer esto» a un encargo cobrado: oferta clara, precio que te cuadre y mensajes que se contestan.",
    stages: [
      { id: "oferta", title: "Define qué ofreces", missions: ["start", "offer-note", "price-hour", "goal"] },
      { id: "basico", title: "Prepara lo básico", missions: ["first-product", "priced", "portfolio", "payment-note", "first-expense"] },
      { id: "busca", title: "Sal a buscar", missions: ["list-20", "dm-5", "follow-up"] },
      { id: "cierra", title: "Cierra el primero", missions: ["first-sale", "first-paid", "testimonial"] },
      { id: "repite", title: "Que se repita", missions: ["three-customers", "ten-orders", "first-review", "share-numbers"] },
    ],
  },
  {
    id: "mil-seguidores", title: "Tus primeros 1.000 seguidores", short: "1.000 seguidores", audience: "Creadores de contenido y marca personal",
    promise: "Sin comprar seguidores: un tema claro, publicar sin quemarte y aprender de lo que funciona.",
    stages: [
      { id: "tema", title: "Elige de qué hablas", missions: ["start", "niche-note", "goal", "watch-5"] },
      { id: "ideas", title: "Ideas de sobra", missions: ["ideas-5", "hooks", "connect-social"] },
      { id: "ritmo", title: "Publica con ritmo", missions: ["first-post", "three-posts", "fixed-days", "published"] },
      { id: "escucha", title: "Escucha y ajusta", missions: ["reply-week", "best-video", "first-review"] },
      { id: "sostener", title: "Que se sostenga", missions: ["ten-posts", "first-expense", "first-income", "share-numbers"] },
    ],
  },
  {
    id: "numeros-claros", title: "Tus números, claros", short: "Números claros", audience: "Negocios que ya venden",
    promise: "Ya vendes. Ahora: saber cuánto ganas de verdad, cobrar lo que te deben y no quedarte sin stock.",
    stages: [
      { id: "foto", title: "Foto de partida", missions: ["start", "expenses-month", "channel-fees", "margin"] },
      { id: "cobra", title: "Cobra lo tuyo", missions: ["payment-note", "who-owes", "reminded", "first-paid"] },
      { id: "stock", title: "Stock sin sustos", missions: ["stock", "stock-min", "dead-stock"] },
      { id: "ritmo", title: "Ritmo semanal", missions: ["first-review", "push", "savings-jar"] },
      { id: "crece", title: "Crece con cabeza", missions: ["goal", "orders-30d", "share-numbers"] },
    ],
  },
  {
    id: "organizate", title: "Tu semana en orden", short: "Semana en orden", audience: "Organizarte tú (sin negocio)",
    promise: "Que nada se te olvide y que cada semana avance algo de lo que importa.",
    stages: [
      { id: "cabeza", title: "Vacía la cabeza", missions: ["start", "capture", "note-first"] },
      { id: "planifica", title: "Planifica", missions: ["task-done", "event", "tasks-5"] },
      { id: "habito", title: "Hazlo hábito", missions: ["push", "first-review", "savings-jar"] },
      { id: "dura", title: "Que dure", missions: ["tasks-20", "goal"] },
    ],
  },
];

export const ROUTE_BY_ID = new Map(ROUTES.map((r) => [r.id, r]));
export const ROUTE_IDS = ROUTES.map((r) => r.id);
export const DEFAULT_ROUTE = "numeros-claros";

const familyOfKind = (kind: Kind | null): KindFamily | null => (kind ? KINDS.find((k) => k.id === kind)?.family ?? null : null);

/**
 * Ruta propuesta: sin negocio → «Tu semana en orden»; contenido → 1.000 seguidores; ya vende (etapa «Ya funciona» o «Varias»)
 * o negocio sin tipo (cuentas de antes) → números claros; tiendas → primera venta; servicios → primer cliente.
 * `start` (respuesta de la bienvenida «¿Ya vendes, ya creas o empiezas de cero?») manda si está:
 * crea → 1.000 seguidores; vende → números claros (contenido → 1.000 seguidores);
 * de cero → la de empezar de su familia (primera venta, primer cliente o 1.000 seguidores); las dos → la regla de siempre.
 */
export function routeFor(kind: Kind | null, stage: Stage | null, hasBusiness: boolean, start: StartPoint | null = null): string {
  if (!hasBusiness) return "organizate";
  const family = familyOfKind(kind);
  if (start === "create") return "mil-seguidores";
  if (start === "zero") return family === "content" ? "mil-seguidores" : family === "services" ? "primer-cliente" : "primera-venta";
  if (start === "sell") return family === "content" ? "mil-seguidores" : "numeros-claros";
  if (family === "content") return "mil-seguidores";
  if (!kind || stage === "growing" || stage === "several") return "numeros-claros";
  return family === "shop" ? "primera-venta" : "primer-cliente";
}

/** Misión con su variante para el tipo de negocio (manda el tipo, luego la familia). */
export type Mission = Omit<MissionDef, "variants"> & { guide: Guide };
export function resolveMission(id: string, kind: Kind | null): Mission | null {
  const def = MISSION_BY_ID.get(id);
  if (!def) return null;
  const { variants, ...base } = def;
  const family = familyOfKind(kind);
  const fam = family ? variants?.[family] : undefined;
  const own = kind ? variants?.[kind] : undefined;
  return { ...base, ...fam, ...own };
}

/** `{biz}` → negocio principal; sin negocio, a la lista de negocios. */
export function resolveHref(href: string, businessId: string | null): string {
  if (!href.includes("{biz}")) return href;
  return businessId ? href.replaceAll("{biz}", businessId) : "/negocios";
}

export type Facts = Partial<Record<FactKey, number>>;
