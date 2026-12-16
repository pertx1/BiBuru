/**
 * Marketplace de publicidad y UGC: catálogo y textos. Puro y sin Zod (lo usan el cliente y el servidor).
 */
export const NETWORKS = ["instagram", "tiktok", "youtube"] as const;
export type Network = (typeof NETWORKS)[number];
export const NETWORK_LABEL: Record<Network, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" };

export const OFFER_KINDS = ["post", "ugc"] as const;
export type OfferKind = (typeof OFFER_KINDS)[number];
export const OFFER_KIND_LABEL: Record<OfferKind, string> = { post: "Publicación", ugc: "UGC" };
export const OFFER_KIND_HINT: Record<OfferKind, string> = {
  post: "Lo publicas en tu perfil.",
  ugc: "Grabas el contenido y la marca lo usa en sus redes o anuncios.",
};

export const PAY_TYPES = ["fixed", "product", "both"] as const;
export type PayType = (typeof PAY_TYPES)[number];
export const PAY_LABEL: Record<PayType, string> = { fixed: "Pago", product: "Producto", both: "Pago + producto" };

export const OFFER_STATUSES = ["draft", "open", "closed"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];
export const OFFER_STATUS_LABEL: Record<OfferStatus, string> = { draft: "Borrador", open: "Abierta", closed: "Cerrada" };

export const APP_STATUSES = ["pending", "awaiting_payment", "accepted", "rejected", "withdrawn"] as const;
export type AppStatus = (typeof APP_STATUSES)[number];
/** «awaiting_payment»: la marca te ha aceptado y falta que pague la comisión de biburu (con la facturación encendida). */
export const APP_STATUS_LABEL: Record<AppStatus, string> = { pending: "Pendiente", awaiting_payment: "Aceptada · falta el pago de la marca", accepted: "Aceptada", rejected: "No seleccionada", withdrawn: "Retirada" };

export const BRAND_STATUS_LABEL = { pending: "En revisión", approved: "Aprobada", rejected: "No aprobada" } as const;
export type BrandStatus = keyof typeof BRAND_STATUS_LABEL;

/** Nichos (los mismos para ofertas y creadores; como mucho 8 por ficha). */
export const NICHES = [
  "Moda", "Belleza", "Fitness", "Comida", "Viajes", "Hogar", "Tecnología", "Gaming", "Mascotas", "Maternidad",
  "Humor", "Educación", "Negocios", "Deporte", "Música", "Arte y DIY", "Bienestar", "Motor",
] as const;
export const MAX_NICHES = 8;

/** Edad mínima posible de una oferta (nunca menores de 16) y la que se propone. */
export const MIN_OFFER_AGE = 16;
export const DEFAULT_OFFER_AGE = 18;
