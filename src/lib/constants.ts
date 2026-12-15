/** Constantes de pedidos y negocios sin Zod (los componentes de cliente las importan de aquí; `schemas.ts` las reexporta). */
export const ORDER_STATUSES = ["sin_hacer", "en_casa", "en_paquete", "enviado", "sin_llegar", "cancelado"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  sin_hacer: "Sin hacer", en_casa: "En casa", en_paquete: "En paquete",
  enviado: "Enviado", sin_llegar: "Sin llegar", cancelado: "Cancelado",
};
export const ORDER_STATUS_COLOR: Record<OrderStatus, string> = {
  // Monocromo: de claro (sin hacer) a oscuro (enviado); rojo solo para lo que va mal («Sin llegar»).
  sin_hacer: "#a3a3a3", en_casa: "#8c8c8c", en_paquete: "#6b6b6b",
  enviado: "#404040", sin_llegar: "#d4000a", cancelado: "#737373",
};

export const BUSINESS_ICONS = ["briefcase", "shirt", "shopping-bag", "store", "palette", "camera", "code", "utensils", "dumbbell", "music", "home", "sparkles", "repeat", "download", "wand", "aperture", "video"] as const;
export const BUSINESS_COLORS = ["#404040", "#525252", "#6b6b6b", "#737373", "#8c8c8c", "#a3a3a3"]; // grises (estilo monocromo)
