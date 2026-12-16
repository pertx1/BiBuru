/**
 * Planes de BiBuru (contrato común). Puro y sin Zod: vale en servidor, proxy y cliente.
 * Precios con IVA incluido, en céntimos. «Pro» es el señuelo: casi tan caro como «Max» y con mucho menos,
 * para que Max parezca la buena compra. El dueño (`owner`) siempre tiene Max gratis y sin anuncios.
 */
export type PlanId = "free" | "basico" | "pro" | "max";
export type BillingInterval = "month" | "year";

export const PLAN_ORDER: PlanId[] = ["free", "basico", "pro", "max"];

export type PlanInfo = {
  id: PlanId;
  name: string;
  tagline: string;
  monthCents: number;
  yearCents: number;
  /** Destacado en la tabla de precios (el que se quiere vender). */
  highlight?: boolean;
  /** Plan señuelo (no se dice en la interfaz; solo para el diseño de la tabla). */
  decoy?: boolean;
};

export const PLANS: Record<PlanId, PlanInfo> = {
  free: { id: "free", name: "Gratis", tagline: "Para engancharte", monthCents: 0, yearCents: 0 },
  basico: { id: "basico", name: "Básico", tagline: "Vendes o creas en serio", monthCents: 699, yearCents: 5900 },
  pro: { id: "pro", name: "Pro", tagline: "Más negocios", monthCents: 1499, yearCents: 12900, decoy: true },
  max: { id: "max", name: "Max", tagline: "Todo, con IA y sin límites", monthCents: 1799, yearCents: 14900, highlight: true },
};

/** Oferta Fundador: −40 % el primer año, SOLO en pago anual (cobro del año por adelantado), 100 plazas. */
export const FOUNDER = { percentOff: 40, seats: 100, interval: "year" } as const;
/** La página de precios abre en anual, con el ahorro a la vista. */
export const DEFAULT_INTERVAL: BillingInterval = "year";

/**
 * Prueba gratis de los planes de pago (16/12): SOLO al elegir Básico, Pro o Max, con tarjeta en Stripe Checkout
 * (`trial_period_days`); al acabar, Stripe cobra solo. Una por persona (`billing_state.paid_trial_used_at`).
 * El plan Gratis se elige sin tarjeta y sin prueba.
 */
export const PAID_TRIAL_DAYS = 15;
/** Quien llega por un enlace de afiliado: la misma prueba con tarjeta, pero de estos días. */
export const AFFILIATE_FREE_DAYS = 30;
/** Días antes del primer cobro en los que se avisa (push + banner en la app). */
export const TRIAL_END_NOTICE_DAYS = 2;
/**
 * Prueba antigua de quien empezaba de cero (Max sin tarjeta hasta su primer logro, como mucho 30 días). Ya no se concede
 * a nadie (migración 20261217001200); las que estaban en curso respetan su fecha.
 */
export const STARTER_TRIAL_MAX_DAYS = 30;

/**
 * Tablón de marcas: comisión a la MARCA al aceptar a un creador (puntos básicos: 1000 = 10 % del importe pactado),
 * con un mínimo para que compense la tarifa de Stripe. Publicar la oferta es gratis. Misma regla en SQL
 * (`marketplace_fee_cents`, migración 20261217001201).
 */
export const MARKETPLACE_FEE_BP = 1000;
export const MARKETPLACE_FEE_MIN_CENTS = 500;
/** Comisión recurrente para el afiliado sobre cada pago de quien trajo (en puntos básicos: 3000 = 30 %). */
export const AFFILIATE_COMMISSION_BP = 3000;
/** Meses de cada cliente referido durante los que el afiliado cobra comisión (después, nada). */
export const AFFILIATE_COMMISSION_MONTHS = 12;
/**
 * Afiliados automáticos (17/12): cada comisión queda «pendiente» estos días de garantía (por si hay devolución o
 * contracargo) y después pasa sola a «disponible». Disponible = se aplica sola como saldo a favor en la suscripción del
 * afiliado (customer balance de Stripe). Con Stripe Connect (`STRIPE_CONNECT=1`, opcional) se transfiere en dinero una vez al
 * mes, desde este mínimo.
 */
export const AFFILIATE_HOLD_DAYS = 30;
export const AFFILIATE_CONNECT_MIN_CENTS = 2000;

/** Funciones de pago. Cada una con el plan mínimo que la incluye. */
export type PaidFeature =
  | "noAds" | "unlimitedOrders" | "multiBusiness" | "stock" | "channelFees" | "paymentReminders"
  | "collabs" | "ideas" | "linkInBio" | "mediaKit" | "marketplace" | "learn" | "unlimitedHearts" | "attribution"
  | "aiConnector" | "aiPasteOrder" | "aiScripts" | "export" | "socialScheduling" | "bioPro";

export const FEATURE_MIN_PLAN: Record<PaidFeature, PlanId> = {
  noAds: "basico",
  unlimitedOrders: "basico",
  stock: "basico",
  channelFees: "basico",
  paymentReminders: "basico",
  // Link in bio en Gratis con la marca «Hecho con biburu»; los planes de pago la quitan y añaden los clics (bioPro).
  linkInBio: "free",
  bioPro: "basico",
  learn: "basico",
  unlimitedHearts: "basico",
  collabs: "basico",
  ideas: "basico",
  export: "basico",
  socialScheduling: "basico",
  multiBusiness: "pro",
  mediaKit: "pro",
  marketplace: "pro",
  attribution: "pro",
  aiConnector: "max",
  aiPasteOrder: "max",
  aiScripts: "max",
};

/** Límites numéricos por plan (null = sin límite). */
export type PlanLimits = { businesses: number | null; ordersPerMonth: number | null; scheduledPostsPerMonth: number | null; activeCollabs: number | null; aiActionsPerMonth: number | null };
export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: { businesses: 1, ordersPerMonth: 15, scheduledPostsPerMonth: 8, activeCollabs: 1, aiActionsPerMonth: 0 },
  basico: { businesses: 1, ordersPerMonth: null, scheduledPostsPerMonth: 30, activeCollabs: 5, aiActionsPerMonth: 0 },
  pro: { businesses: 3, ordersPerMonth: null, scheduledPostsPerMonth: 60, activeCollabs: 15, aiActionsPerMonth: 0 },
  max: { businesses: null, ordersPerMonth: null, scheduledPostsPerMonth: null, activeCollabs: null, aiActionsPerMonth: 500 },
};

export function planRank(p: PlanId) {
  return PLAN_ORDER.indexOf(p);
}
export function can(plan: PlanId, feature: PaidFeature) {
  return planRank(plan) >= planRank(FEATURE_MIN_PLAN[feature]);
}
export function limitsFor(plan: PlanId): PlanLimits {
  return PLAN_LIMITS[plan];
}
/** Plan mínimo que desbloquea una función (para el texto del muro de pago). */
export function planNeededFor(feature: PaidFeature): PlanInfo {
  return PLANS[FEATURE_MIN_PLAN[feature]];
}

/**
 * Estudio IA (imágenes y vídeos con IA): se paga con créditos de recarga, aparte del plan. Los planes de pago regalan unos
 * pocos cada mes (solo con la suscripción ya cobrada, no durante la prueba). Ver src/lib/ai-studio/ y CLAUDE.md › «Estudio IA».
 */
export const STUDIO_MONTHLY_CREDITS: Record<PlanId, number> = { free: 0, basico: 0, pro: 30, max: 60 };
