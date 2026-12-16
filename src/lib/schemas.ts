import { z } from "zod";
import type { PaidFeature } from "@/lib/billing/plans";
import { GARMENT_KINDS } from "@/lib/production/catalog";
import { isValidISO } from "@/lib/dates";
import { toCents } from "@/lib/money";

const emptyToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optText = (max: number) => z.preprocess(emptyToUndef, z.string().trim().max(max).optional());

export const isoDate = z.string().refine(isValidISO, "Fecha inválida");
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color inválido");

/** Importe positivo en euros escrito por una persona ("12,50") -> céntimos. */
export const positiveMoney = z.string().transform((s, ctx) => {
  const c = toCents(s);
  if (c === null || c <= 0) {
    ctx.addIssue({ code: "custom", message: "Importe no válido (debe ser mayor que 0)" });
    return z.NEVER;
  }
  if (c > 100_000_000) {
    ctx.addIssue({ code: "custom", message: "Importe demasiado grande" });
    return z.NEVER;
  }
  return c;
});
export const nonNegativeMoney = z.preprocess(emptyToUndef, z.string().optional()).transform((s, ctx) => {
  if (s === undefined) return 0;
  const c = toCents(s);
  if (c === null || c < 0 || c > 100_000_000) {
    ctx.addIssue({ code: "custom", message: "Importe no válido" });
    return z.NEVER;
  }
  return c;
});

export { ORDER_STATUSES, ORDER_STATUS_LABEL, ORDER_STATUS_COLOR, BUSINESS_ICONS, BUSINESS_COLORS, type OrderStatus } from "./constants";
import { ORDER_STATUSES, BUSINESS_ICONS } from "./constants";

export const businessSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Pon un nombre").max(60),
  description: optText(500),
  color: hexColor,
  icon: z.enum(BUSINESS_ICONS),
  production_enabled: z.boolean().default(false),
  /** «Cómo pagarme» (Bizum, IBAN…) para «Recordar pago». undefined = no tocar. */
  payment_note: z.preprocess((v) => (typeof v === "string" ? v.trim() : v), z.string().max(200, "Como mucho 200 caracteres").optional()),
});

export const orderItemSchema = z.object({
  product_id: z.uuid().nullish(),
  /** Artículo del stock elegido en la lista (tshirt|…, dtf|…, item|<id>). Vacío = se reconoce solo o queda sin vincular. */
  stock_key: z.preprocess((v) => (v === "" ? null : v), z.string().max(200).regex(/^(tshirt|dtf|item)\|/).nullish()),
  product_name: z.string().trim().min(1, "Cada línea necesita un producto").max(80),
  color: optText(40),
  size: optText(20),
  /** De qué prenda resta: camiseta, sudadera u otro (sin prenda). Obligatorio en negocios con prendas (ver `saveOrder`). */
  garment: z.preprocess((v) => (v === "" ? null : v), z.enum(GARMENT_KINDS).nullish()),
  quantity: z.coerce.number().int("La cantidad debe ser un número entero").min(1).max(10_000),
  unit_price: nonNegativeMoney,
  unit_cost: nonNegativeMoney,
});

export const orderSchema = z.object({
  id: z.uuid().optional(),
  business_id: z.uuid(),
  order_date: isoDate,
  order_number: optText(40),
  customer: optText(120),
  channel: optText(60),
  // Contacto del cliente (opcional) para «Recordar pago».
  customer_phone: z.preprocess(emptyToUndef, z.string().trim().max(20).regex(/^\+?[\d\s().-]{6,20}$/, "Teléfono no válido").optional()),
  customer_instagram: z.preprocess(emptyToUndef, z.string().trim().max(31).regex(/^@?[A-Za-z0-9._]{1,30}$/, "Usuario de Instagram no válido").optional()),
  customer_email: z.preprocess(emptyToUndef, z.email("Correo no válido").max(254).optional()),
  status: z.enum(ORDER_STATUSES),
  notes: optText(2000),
  /** «¿De qué publicación vino?» (atribución, plan Pro). undefined = no tocar; "" = quitar. */
  source_post_id: z.union([z.uuid(), z.literal("")]).optional(),
  items: z.array(orderItemSchema).min(1, "Añade al menos una línea").max(100),
});

export const expenseSchema = z.object({
  id: z.uuid().optional(),
  business_id: z.uuid(),
  expense_date: isoDate,
  concept: optText(120),
  category_id: z.preprocess(emptyToUndef, z.uuid().optional()),
  amount: positiveMoney,
  supplier: optText(120),
  payment_method: optText(40),
  recurrence: z.preprocess(emptyToUndef, z.enum(["weekly", "monthly", "yearly"]).optional()),
  recurrence_end: z.preprocess(emptyToUndef, isoDate.optional()),
  attachment_path: z.preprocess(emptyToUndef, z.string().max(300).optional()),
});

export const incomeSchema = z.object({
  id: z.uuid().optional(),
  business_id: z.uuid(),
  income_date: isoDate,
  source: z.string().trim().min(1, "Indica la fuente").max(60),
  concept: optText(120),
  amount: positiveMoney,
  method: optText(40),
});

export const productSchema = z.object({
  id: z.uuid().optional(),
  business_id: z.uuid(),
  name: z.string().trim().min(1, "Pon un nombre").max(80),
  price: nonNegativeMoney,
  cost: nonNegativeMoney,
});

export const categorySchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Pon un nombre").max(60),
  color: hexColor,
});

/** `upgrade`: el plan no lo incluye (límite o función de pago); la interfaz enseña el muro de pago con esa función. */
export type ActionResult = { ok: true; id?: string; warning?: string } | { ok: false; error: string; upgrade?: PaidFeature };
