import "server-only";
import { z } from "zod";
import { toCents } from "@/lib/money";
import { BIO_THEMES } from "./kit";
import { buildLinkUrl, LINK_KINDS, normalizePhone, normalizeSlug, slugError } from "./slug";

/** Esquemas del Link in bio (solo servidor). */
const optHttps = z.string().trim().max(2000).optional().transform((v, ctx) => {
  if (!v) return null;
  const u = buildLinkUrl("link", v);
  if (!u) { ctx.addIssue({ code: "custom", message: "La imagen tiene que ser un enlace https" }); return z.NEVER; }
  return u;
});

export const pageSchema = z.object({
  slug: z.string().transform((v) => normalizeSlug(v)).superRefine((v, ctx) => { const e = slugError(v); if (e) ctx.addIssue({ code: "custom", message: e }); }),
  display_name: z.string().trim().min(1, "Pon tu nombre").max(60),
  bio: z.string().trim().max(200).optional().transform((v) => v || null),
  avatar_url: optHttps,
  theme: z.enum(BIO_THEMES).default("cristal"),
  whatsapp: z.string().trim().max(30).optional().transform((v, ctx) => {
    if (!v) return null;
    const p = normalizePhone(v);
    if (!p) { ctx.addIssue({ code: "custom", message: "Número de WhatsApp no válido (con prefijo, p. ej. 34600111222)" }); return z.NEVER; }
    return p;
  }),
  published: z.boolean().default(false),
  show_media_kit: z.boolean().default(false),
  show_contact: z.boolean().default(true),
  kit_account_ids: z.array(z.string().uuid()).max(10).nullable().default(null),
});

export const linkSchema = z.object({
  id: z.string().uuid().optional(),
  kind: z.enum(LINK_KINDS),
  label: z.string().trim().min(1, "Pon un texto para el botón").max(60),
  value: z.string().trim().max(2000).default(""),
  price: z.string().trim().max(20).optional().default(""),
  image_url: optHttps,
  enabled: z.boolean().default(true),
}).transform((l, ctx) => {
  const url = l.value ? buildLinkUrl(l.kind, l.value) : null;
  if (l.value && !url) ctx.addIssue({ code: "custom", path: ["value"], message: l.kind === "whatsapp" ? "Número no válido" : l.kind === "instagram" || l.kind === "tiktok" ? "Usuario no válido" : "Enlace no válido" });
  if (!url && l.kind !== "product") ctx.addIssue({ code: "custom", path: ["value"], message: "Falta el enlace" });
  const price = l.price ? toCents(l.price) : null;
  if (l.price && (price === null || price < 0)) ctx.addIssue({ code: "custom", path: ["price"], message: "Precio no válido" });
  return { id: l.id, kind: l.kind, label: l.label, url, price_cents: l.kind === "product" ? price : null, image_url: l.kind === "product" ? l.image_url : null, enabled: l.enabled };
});

export const contactSchema = z.object({
  slug: z.string().trim().min(3).max(30),
  name: z.string().trim().min(1, "Tu nombre").max(80),
  email: z.string().trim().max(200).regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Correo no válido"),
  company: z.string().trim().max(80).optional().default(""),
  message: z.string().trim().min(10, "Cuenta un poco más (mínimo 10 letras)").max(1500),
  budget: z.string().trim().max(60).optional().default(""),
  /** Honeypot: un campo oculto que las personas dejan vacío. */
  web: z.string().max(500).optional().default(""),
  /** Cuándo se pintó el formulario (ms): un envío en menos de 3 s es de un robot. */
  t: z.coerce.number().optional(),
});
