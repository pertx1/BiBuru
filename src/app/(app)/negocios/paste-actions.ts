"use server";

import { z } from "zod";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { getContext } from "@/lib/context";
import { geminiProvider, getModelNames, hasGeminiKey } from "@/lib/ai/gemini";
import { extractOrderFromChat } from "@/lib/ai/paste-order";
import { AiError } from "@/lib/ai/provider";
import { AiBlockedError, getAiContext } from "@/lib/ai/run";
import { PASTE_MAX_CHARS, type PasteResult } from "@/lib/orders/paste";

const input = z.object({
  businessId: z.uuid(),
  text: z.string().trim().min(10, "Pega la conversación (un poco más larga).").max(PASTE_MAX_CHARS * 3, "La conversación es demasiado larga: pega solo la parte del pedido."),
  channels: z.array(z.string().trim().max(60)).max(20).default([]),
});

export type PasteOrderResult = { ok: true; result: PasteResult } | { ok: false; error: string; paywall?: boolean };

/**
 * «Pegar conversación» en Nuevo pedido (plan Max, `aiPasteOrder`): la IA lee el chat y propone el pedido. NUNCA guarda:
 * el formulario se rellena y la persona lo revisa y pulsa «Guardar pedido».
 */
export async function parsePastedChat(raw: z.input<typeof input>): Promise<PasteOrderResult> {
  if (!(await getEntitlements()).can("aiPasteOrder")) return { ok: false, paywall: true, error: "Tu plan no incluye apuntar pedidos desde un chat." };
  const p = input.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  if (!hasGeminiKey()) return { ok: false, error: "La IA no está configurada ahora mismo." };
  const { supabase, workspaceId } = await getContext();
  const [biz, products, designs] = await Promise.all([
    supabase.from("businesses").select("id").eq("id", p.data.businessId).eq("workspace_id", workspaceId).maybeSingle(),
    supabase.from("products").select("id, name, price_cents, cost_cents").eq("workspace_id", workspaceId).eq("business_id", p.data.businessId).order("name").limit(300),
    supabase.from("dtf_designs").select("name").eq("workspace_id", workspaceId).eq("business_id", p.data.businessId).limit(300),
  ]);
  if (!biz.data) return { ok: false, error: "Negocio no encontrado" };
  try {
    const ctx = await getAiContext(geminiProvider(), getModelNames());
    const result = await extractOrderFromChat(ctx, p.data.text, {
      products: products.data ?? [], designs: (designs.data ?? []).map((d) => d.name), channels: p.data.channels,
    });
    return { ok: true, result };
  } catch (e) {
    if (e instanceof AiBlockedError) return { ok: false, error: e.message };
    console.error("[pedidos] pegar chat:", e instanceof Error ? e.message : e);
    return { ok: false, error: e instanceof AiError && !e.status ? e.message : "La IA no ha podido leerlo ahora. Prueba otra vez en un momento." };
  }
}
