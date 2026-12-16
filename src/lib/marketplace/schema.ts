import "server-only";
import { z } from "zod";
import { toCents } from "@/lib/money";
import { isValidISO } from "@/lib/dates";
import { MAX_NICHES, MIN_OFFER_AGE, NETWORKS, NICHES, OFFER_KINDS, PAY_TYPES } from "./catalog";

/** Esquemas del marketplace (solo servidor). */
const text = (max: number) => z.string().trim().max(max);
const optText = (max: number) => z.string().trim().max(max).transform((v) => (v ? v : null)).nullable().optional().transform((v) => v ?? null);
const nicheList = z.array(z.enum(NICHES)).max(MAX_NICHES).default([]);
const followers = z.partialRecord(z.enum(NETWORKS), z.coerce.number().int().min(0).max(1_000_000_000)).default({});

export const brandSchema = z.object({
  name: text(80).min(2, "El nombre de la marca, mínimo 2 letras"),
  website: optText(300).refine((v) => !v || /^https:\/\/[^\s.]+\.[^\s]+$/.test(v), "La web tiene que empezar por https://"),
  instagram: optText(31).transform((v) => (v ? v.replace(/^@/, "") : null)).refine((v) => !v || /^[A-Za-z0-9._]{1,30}$/.test(v), "Usuario de Instagram no válido"),
  about: optText(600),
  contact_email: optText(200).refine((v) => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Correo no válido"),
  country: optText(60),
  city: optText(60),
});
export type BrandInput = z.infer<typeof brandSchema>;

export const offerSchema = z.object({
  title: text(100).min(3, "Un título de al menos 3 letras"),
  description: text(2000).min(1, "Cuenta qué necesitas"),
  kind: z.enum(OFFER_KINDS),
  networks: z.array(z.enum(NETWORKS)).min(1, "Elige al menos una red").max(3),
  min_followers: followers,
  country: optText(60),
  city: optText(60),
  niches: nicheList,
  min_age: z.coerce.number().int().min(MIN_OFFER_AGE, `La edad mínima no puede ser menor de ${MIN_OFFER_AGE}`).max(99),
  pay_type: z.enum(PAY_TYPES),
  pay: z.string().trim().max(20).optional().default(""),
  product_note: optText(300),
  slots: z.coerce.number().int().min(1).max(500),
  deadline: z.string().trim().refine((v) => !v || isValidISO(v), "Fecha no válida").transform((v) => v || null).nullable().optional().transform((v) => v ?? null),
  status: z.enum(["draft", "open", "closed"]),
}).transform((o, ctx) => {
  const cents = o.pay ? toCents(o.pay) : null;
  if (o.pay_type !== "product" && (!cents || cents <= 0)) ctx.addIssue({ code: "custom", path: ["pay"], message: "Pon cuánto pagas" });
  if (o.pay_type !== "fixed" && !o.product_note) ctx.addIssue({ code: "custom", path: ["product_note"], message: "Di qué producto envías" });
  const min = Object.fromEntries(Object.entries(o.min_followers).filter(([k, v]) => o.networks.includes(k as (typeof NETWORKS)[number]) && v > 0));
  const { pay, ...rest } = o;
  void pay;
  return { ...rest, min_followers: min, pay_cents: o.pay_type === "product" ? null : cents, product_note: o.pay_type === "fixed" ? null : o.product_note };
});
export type OfferInput = z.infer<typeof offerSchema>;

export const creatorSchema = z.object({
  country: optText(60),
  city: optText(60),
  niches: nicheList,
  declared: followers,
  about: optText(400),
});

export const applySchema = z.object({ offerId: z.string().uuid(), message: text(1000).min(10, "Cuéntale a la marca por qué encajas (mínimo 10 letras)") });
export const decideSchema = z.object({ appId: z.string().uuid(), accept: z.boolean() });
export const uuidSchema = z.string().uuid();
