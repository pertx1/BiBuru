"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/context";
import { ORDER_STATUSES } from "@/lib/constants";
import { IMPORT_CHUNK, importKey, MAX_LINES, normalizeRef } from "@/lib/orders/import/model";

/**
 * Importar pedidos (CSV de Shopify o genérico). El archivo se lee en el navegador; aquí llegan los pedidos ya leídos, de 200
 * en 200, y se validan otra vez con Zod. Duplicados: `orders.external_id = imp:<negocio>:<nº>` (índice único por espacio que ya
 * existía; PROFITY usa «profity:…» en la misma columna). Lo importado NO descuenta stock (es historia) y NO cuenta para el
 * límite mensual de pedidos del plan (`ordersPerMonth` cuenta solo pedidos con `external_id` nulo).
 */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const text = (max: number) => z.string().trim().max(max).nullable();
const lineSchema = z.object({
  name: z.string().trim().min(1).max(80),
  quantity: z.number().int().min(1).max(10_000),
  unitPriceCents: z.number().int().min(0).max(100_000_000),
});
const orderSchema = z.object({
  number: z.string().trim().min(1).max(40),
  date: isoDate,
  customer: text(120),
  email: z.email().max(254).nullable(),
  phone: z.string().trim().regex(/^\+?[\d\s().-]{6,20}$/).nullable(),
  status: z.enum(ORDER_STATUSES),
  paidCents: z.number().int().min(0).max(100_000_000),
  paidOn: isoDate.nullable(),
  notes: text(2000),
  lines: z.array(lineSchema).min(1).max(MAX_LINES),
});
const importSchema = z.object({
  businessId: z.uuid(),
  channel: z.string().trim().min(1, "Pon el canal").max(60),
  orders: z.array(orderSchema).min(1).max(IMPORT_CHUNK),
});
const checkSchema = z.object({ businessId: z.uuid(), numbers: z.array(z.string().trim().min(1).max(40)).max(IMPORT_CHUNK) });

export type ImportPayload = z.input<typeof importSchema>;
export type ImportResult = { ok: true; created: number; skipped: number } | { ok: false; error: string };

async function ownBusiness(businessId: string) {
  const ctx = await getContext();
  const { data } = await ctx.supabase.from("businesses").select("id").eq("id", businessId).eq("workspace_id", ctx.workspaceId).maybeSingle();
  return data ? ctx : null;
}

/** Qué números de esta tanda ya están importados en este negocio (para marcarlos en la vista previa). */
export async function checkImported(input: z.input<typeof checkSchema>): Promise<{ ok: true; existing: string[] } | { ok: false; error: string }> {
  const p = checkSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Datos no válidos" };
  const ctx = await ownBusiness(p.data.businessId);
  if (!ctx) return { ok: false, error: "Negocio no encontrado" };
  const keys = p.data.numbers.map((n) => importKey(p.data.businessId, n));
  if (!keys.length) return { ok: true, existing: [] };
  const { data, error } = await ctx.supabase.from("orders").select("external_id").eq("workspace_id", ctx.workspaceId).in("external_id", keys);
  if (error) return { ok: false, error: "No se pudo comprobar. Inténtalo de nuevo." };
  const have = new Set((data ?? []).map((r) => r.external_id));
  return { ok: true, existing: p.data.numbers.filter((n) => have.has(importKey(p.data.businessId, n))).map(normalizeRef) };
}

/** Crea una tanda de pedidos importados (con líneas y cobros). Se salta los que ya estaban. */
export async function importOrders(input: ImportPayload): Promise<ImportResult> {
  const p = importSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  const { businessId, channel } = p.data;
  const ctx = await ownBusiness(businessId);
  if (!ctx) return { ok: false, error: "Negocio no encontrado" };
  const { supabase, workspaceId, userId } = ctx;

  // Uno por número dentro de la tanda y fuera los que ya existen.
  const seen = new Set<string>();
  const fresh = p.data.orders.filter((o) => { const k = importKey(businessId, o.number); if (seen.has(k)) return false; seen.add(k); return true; });
  const { data: existing, error: exErr } = await supabase.from("orders").select("external_id").eq("workspace_id", workspaceId).in("external_id", [...seen]);
  if (exErr) return { ok: false, error: "No se pudo comprobar los duplicados. Inténtalo de nuevo." };
  const have = new Set((existing ?? []).map((r) => r.external_id));
  const todo = fresh.filter((o) => !have.has(importKey(businessId, o.number))).map((o) => ({ ...o, id: randomUUID() }));
  const skipped = p.data.orders.length - todo.length;
  if (!todo.length) return { ok: true, created: 0, skipped };

  // Coste de cada línea: el del producto del negocio con el mismo nombre (si existe), para que el beneficio salga real.
  const { data: products } = await supabase.from("products").select("id, name, cost_cents").eq("workspace_id", workspaceId).eq("business_id", businessId);
  const byName = new Map((products ?? []).map((x) => [x.name.trim().toLowerCase(), x]));

  const { error: oErr } = await supabase.from("orders").insert(todo.map((o) => ({
    id: o.id, workspace_id: workspaceId, user_id: userId, business_id: businessId, order_date: o.date, status: o.status,
    order_number: o.number, customer: o.customer, channel, notes: o.notes, customer_email: o.email, customer_phone: o.phone,
    external_id: importKey(businessId, o.number), payment_reviewed: true,
  })));
  if (oErr) {
    console.error("[importar] orders:", oErr.message);
    return { ok: false, error: oErr.code === "23505" ? "Algún pedido se acaba de importar en otra pestaña. Vuelve a empezar." : "No se pudo importar esta tanda. Inténtalo de nuevo." };
  }
  const undo = async () => { await supabase.from("orders").delete().eq("workspace_id", workspaceId).in("id", todo.map((o) => o.id)); };
  // Sin stock_effects: lo importado no descuenta stock.
  const items = todo.flatMap((o) => o.lines.map((l) => {
    const prod = byName.get(l.name.trim().toLowerCase());
    return {
      workspace_id: workspaceId, user_id: userId, order_id: o.id, product_id: prod?.id ?? null, product_name: l.name,
      quantity: l.quantity, unit_price_cents: l.unitPriceCents, unit_cost_cents: prod?.cost_cents ?? 0,
    };
  }));
  for (let i = 0; i < items.length; i += 1000) {
    const { error } = await supabase.from("order_items").insert(items.slice(i, i + 1000));
    if (error) { console.error("[importar] items:", error.message); await undo(); return { ok: false, error: "No se pudieron guardar las líneas. No se ha importado esta tanda." }; }
  }
  // Lo ya cobrado tras guardar las líneas (un canal «web» se marca pagado solo): solo se añade lo que falte de lo que dice el archivo.
  const { data: after } = await supabase.from("orders").select("id, total_cents, paid_cents").eq("workspace_id", workspaceId).in("id", todo.map((o) => o.id));
  const state = new Map((after ?? []).map((r) => [r.id, r]));
  const payments = todo.filter((o) => o.paidCents > 0 && o.status !== "cancelado").map((o) => {
    const st = state.get(o.id);
    const left = st ? Math.max(0, Math.min(o.paidCents, st.total_cents) - st.paid_cents) : 0;
    return { workspace_id: workspaceId, user_id: userId, order_id: o.id, paid_on: o.paidOn ?? o.date, amount_cents: left, method: "otro" as const, note: "Importado" };
  }).filter((x) => x.amount_cents > 0);
  if (payments.length) {
    const { error } = await supabase.from("order_payments").insert(payments);
    if (error) { console.error("[importar] cobros:", error.message); await undo(); return { ok: false, error: "No se pudieron guardar los cobros. No se ha importado esta tanda." }; }
  }
  revalidatePath("/negocios", "layout");
  return { ok: true, created: todo.length, skipped };
}
