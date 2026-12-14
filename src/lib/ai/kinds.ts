/** Tipos de captura (sin Zod, para el navegador). */
export const KINDS = ["task", "note", "idea", "expense", "order", "event", "goal", "link"] as const;
export type Kind = (typeof KINDS)[number];
