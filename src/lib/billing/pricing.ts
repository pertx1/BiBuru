/**
 * Textos y cuentas de la tabla de precios y del muro de pago. Puro y sin Zod (lo usan componentes de cliente).
 * Solo describe funciones del contrato de `plans.ts`; nunca cifras de uso inventadas.
 */
import { AFFILIATE_FREE_DAYS, FEATURE_MIN_PLAN, FOUNDER, PAID_TRIAL_DAYS, PLAN_LIMITS, PLAN_ORDER, PLANS, planRank, type BillingInterval, type PaidFeature, type PlanId, type PlanLimits } from "./plans";

/** Nombre corto de cada función de pago (para el muro y la tabla). */
export const FEATURE_LABELS: Record<PaidFeature, string> = {
  noAds: "Sin anuncios",
  unlimitedOrders: "Pedidos sin límite",
  multiBusiness: "Varios negocios",
  stock: "Stock y «Pedir ya»",
  channelFees: "Comisiones por canal",
  paymentReminders: "Recordar pagos",
  collabs: "Colaboraciones con marcas",
  ideas: "Ideas de contenido",
  linkInBio: "Enlace en la bio",
  mediaKit: "Kit de medios",
  marketplace: "Marketplace de marcas",
  learn: "Aprende (cursos y guías)",
  unlimitedHearts: "Vidas ilimitadas en Aprender",
  attribution: "De dónde vienen tus ventas",
  aiConnector: "Conector de Claude",
  aiPasteOrder: "Pegar un chat y crear el pedido con IA",
  aiScripts: "Guiones con IA",
  export: "Exportar a CSV",
  socialScheduling: "Programar publicaciones",
  bioPro: "Link in bio sin marca y con clics",
};

/** Qué desbloquea cada función, en una frase (texto del muro de pago). */
export const FEATURE_PITCH: Partial<Record<PaidFeature, string>> = {
  unlimitedOrders: "Apunta todos los pedidos que quieras cada mes, sin contar.",
  multiBusiness: "Lleva más de un negocio con sus pedidos, gastos y cifras por separado.",
  stock: "Sabe qué te queda y qué tienes que pedir antes de quedarte sin nada.",
  channelFees: "Descuenta la comisión de Vinted, Etsy o tu pasarela y ve lo que ganas de verdad.",
  export: "Descarga tus pedidos y gastos en CSV para tu gestoría o tu hoja de cálculo.",
  socialScheduling: "Programa más publicaciones al mes y que salgan solas.",
  noAds: "BiBuru sin anuncios, en todas las pantallas.",
  collabs: "Lleva todas tus colaboraciones con marcas a la vez y cóbralas a tiempo.",
  ideas: "Todas tus ideas sin límite y las plantillas de guion para tu tipo de negocio.",
  attribution: "Enlaces con código para cada publicación, cuántos clics tienen y cuántos pedidos y euros trajo cada una.",
  aiConnector: "Pídele a Claude o ChatGPT que apunte pedidos, programe publicaciones o te diga quién te debe.",
  aiPasteOrder: "Copia la conversación de WhatsApp o Instagram y el pedido sale relleno para que lo revises.",
  aiScripts: "Buru te escribe el guion o el texto de la publicación a partir de tu idea.",
  marketplace: "Ver el tablón es gratis. Para apuntarte a una oferta y que la marca vea tu ficha, sube de plan.",
  linkInBio: "Tu página de enlaces es gratis, con una marca pequeña «Hecho con biburu».",
  bioPro: "Quita la marca «Hecho con biburu» y mira cuántos clics tiene cada botón.",
  mediaKit: "La versión para enviar a marcas o guardar en PDF va con un plan de pago.",
  unlimitedHearts: "Equivócate todo lo que quieras: con un plan de pago no esperas a que se recarguen las vidas.",
  learn: "La primera lección de cada curso es gratis. Con Básico desbloqueas todos los cursos, el repaso y la liga semanal.",
};

/** Límites numéricos con nombre (Ajustes › Tu plan y muro de pago). */
export type LimitKey = Exclude<keyof PlanLimits, "aiActionsPerMonth">;
export const LIMIT_LABELS: Record<LimitKey, { label: string; unit: (n: number) => string }> = {
  ordersPerMonth: { label: "Pedidos este mes", unit: (n) => (n === 1 ? "pedido" : "pedidos") },
  businesses: { label: "Negocios", unit: (n) => (n === 1 ? "negocio" : "negocios") },
  activeCollabs: { label: "Colaboraciones activas", unit: (n) => (n === 1 ? "colaboración" : "colaboraciones") },
  scheduledPostsPerMonth: { label: "Publicaciones programadas este mes", unit: (n) => (n === 1 ? "publicación" : "publicaciones") },
};
/** Función de pago que «representa» cada límite en el muro (para su texto). */
export const LIMIT_FEATURE: Record<LimitKey, PaidFeature> = {
  ordersPerMonth: "unlimitedOrders",
  businesses: "multiBusiness",
  activeCollabs: "collabs",
  scheduledPostsPerMonth: "socialScheduling",
};

/** ¿Se puede crear uno más? `used` = lo que ya hay. null = sin límite. */
export function withinLimit(limit: number | null, used: number): boolean {
  return limit === null || used < limit;
}

/** Plan más barato con más margen que `plan` para este límite (para el muro). null = ya está en el máximo. */
export function upgradeForLimit(key: LimitKey, plan: PlanId): PlanId | null {
  const cur = PLAN_LIMITS[plan][key];
  if (cur === null) return null;
  return PLAN_ORDER.filter((p) => planRank(p) > planRank(plan)).find((p) => { const l = PLAN_LIMITS[p][key]; return l === null || l > cur; }) ?? null;
}

/** Precio por intervalo y lo que se ahorra al año frente a pagar 12 meses. */
export function priceCents(plan: PlanId, interval: BillingInterval): number {
  return interval === "year" ? PLANS[plan].yearCents : PLANS[plan].monthCents;
}
export function yearSavingCents(plan: PlanId): number {
  return Math.max(0, PLANS[plan].monthCents * 12 - PLANS[plan].yearCents);
}
/** Primer año con la oferta Fundador (redondeado al céntimo). */
export function founderCents(cents: number): number {
  return Math.round((cents * (100 - FOUNDER.percentOff)) / 100);
}

/** 7,99 € (sin decimales si son cero: 79 €). */
export function euros(cents: number): string {
  const whole = cents % 100 === 0;
  return `${(cents / 100).toLocaleString("es-ES", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2, useGrouping: true })} €`;
}

/** Puntos de cada plan en la tabla: los límites y las funciones que añade frente al anterior. */
export function planBullets(plan: PlanId): string[] {
  const l = PLAN_LIMITS[plan];
  const n = (v: number | null, one: string, many: string, none = "sin límite") => (v === null ? `${many[0].toUpperCase()}${many.slice(1)} ${none}` : `${v} ${v === 1 ? one : many}`);
  const head = [
    n(l.businesses, "negocio", "negocios"),
    l.ordersPerMonth === null ? "Pedidos sin límite" : `${l.ordersPerMonth} pedidos al mes`,
    l.scheduledPostsPerMonth === null ? "Publicaciones programadas sin límite" : `${l.scheduledPostsPerMonth} publicaciones programadas al mes`,
  ];
  const prev = PLAN_ORDER[planRank(plan) - 1];
  const added = (Object.keys(FEATURE_MIN_PLAN) as PaidFeature[])
    .filter((f) => FEATURE_MIN_PLAN[f] === plan && !["unlimitedOrders", "multiBusiness", "socialScheduling"].includes(f))
    .map((f) => FEATURE_LABELS[f]);
  if (plan === "free") return [...head, "Pedidos, gastos, calendario y Ruta", "Link in bio (con la marca biburu)", "Con anuncios"];
  return [...head, ...(prev && prev !== "free" ? [`Todo lo de ${PLANS[prev].name}`] : []), ...added];
}

/** Preguntas de /planes y /precios. Sin letra pequeña ni promesas que la app no cumple. */
export const BILLING_FAQ = [
  { q: "¿Puedo cancelar cuando quiera?", a: "Sí, sin permanencia. Desde Ajustes › Tu plan › «Cancelar o gestionar». Sigues con tu plan hasta el final de lo que ya pagaste y después pasas a Gratis." },
  { q: "¿Pierdo algo si dejo de pagar?", a: "No se borra nada. Vuelven los límites del plan Gratis solo para crear cosas nuevas: lo que ya tienes sigue ahí." },
  { q: "¿Quién paga?", a: "El pago lo hace una persona adulta con su tarjeta. Si eres menor, que lo haga tu padre, tu madre o quien te cuide, y que lo sepa." },
  { q: "¿Cómo se paga?", a: "Con tarjeta, a través de Stripe. BiBuru no ve ni guarda los datos de tu tarjeta. Los precios llevan el IVA incluido." },
  { q: "¿Qué es la oferta Fundador?", a: `Un ${FOUNDER.percentOff} % menos el primer año, con pago anual, para las ${FOUNDER.seats} primeras personas que se suscriben. Los ${FOUNDER.seats} primeros de la lista de espera tienen prioridad: las 72 primeras horas tras el lanzamiento es solo para ellos. Se aplica sola al pagar mientras queden plazas.` },
  { q: "¿Hay prueba gratis?", a: `Sí: al elegir Básico, Pro o Max tienes ${PAID_TRIAL_DAYS} días gratis (${AFFILIATE_FREE_DAYS} si te invitó alguien). Pones la tarjeta en Stripe y no se cobra nada hasta que acaba. Si cancelas antes desde Ajustes › Tu plan, no se te cobra nada. Te avisamos 2 días antes del primer cobro. Una prueba por persona.` },
  { q: "¿El plan Gratis pide tarjeta?", a: "No. El plan Gratis es gratis para siempre y no te pide tarjeta ni datos de pago." },
] as const;
