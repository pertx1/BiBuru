import { z } from "zod";
import { MAX_WIDGETS } from "./layout";

/** Esquema de la disposición que llega de las Server Actions (solo servidor; `layout.ts` queda sin Zod para el navegador). */
const instanceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{4,40}$/i),
  type: z.string().max(40),
  size: z.enum(["s", "m", "l"]),
  settings: z.record(z.string().max(40), z.string().max(80)).default({}),
});
export const layoutSchema = z.array(instanceSchema).max(MAX_WIDGETS);
