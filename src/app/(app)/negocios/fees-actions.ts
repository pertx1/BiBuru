"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/context";
import { paidFeatureDenied } from "@/lib/billing/limits-server";
import { MAX_FEE_BP, MAX_FEE_FIXED_CENTS } from "@/lib/orders/fees";
import type { ActionResult } from "@/lib/schemas";

const refresh = () => { revalidatePath("/negocios", "layout"); revalidatePath("/"); };

/** Regla de comisión. Los importes llegan ya en céntimos / puntos básicos desde la hoja (lógica en fees.ts). */
const feeRuleSchema = z.object({
  id: z.uuid().optional(),
  business_id: z.uuid(),
  channel: z.string().trim().min(1, "Pon el canal").max(60, "Canal demasiado largo").regex(/[\p{L}\p{N}]/u, "El canal necesita alguna letra o número"),
  percent_bp: z.number().int().min(0).max(MAX_FEE_BP, "Como mucho un 50 %"),
  fixed_cents: z.number().int().min(0).max(MAX_FEE_FIXED_CENTS, "Como mucho 100 € fijos"),
});
export type FeeRuleInput = z.input<typeof feeRuleSchema>;
export type SavedFeeRule = { id: string; business_id: string; channel: string; percent_bp: number; fixed_cents: number };

/** Crea o cambia una regla (con `id` que ya no existe la vuelve a crear: «Deshacer» tras borrar). Recalcula los pedidos en la BD. */
export async function saveFeeRule(input: FeeRuleInput): Promise<ActionResult & { rule?: SavedFeeRule }> {
  const p = feeRuleSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  const { supabase, workspaceId, userId } = await getContext();
  const { id, ...v } = p.data;
  const cols = "id, business_id, channel, percent_bp, fixed_cents";
  const existing = id ? (await supabase.from("channel_fees").select("id").eq("id", id).eq("workspace_id", workspaceId).maybeSingle()).data : null;
  // Comisiones por canal: de Básico en adelante. En Gratis no se crean reglas nuevas («Deshacer» con id sí vuelve a crearla).
  if (!existing && !id) {
    const denied = await paidFeatureDenied("channelFees", "Las comisiones por canal");
    if (denied) return denied;
  }
  const { data, error } = existing
    ? await supabase.from("channel_fees").update(v).eq("id", existing.id).eq("workspace_id", workspaceId).select(cols).single()
    : await supabase.from("channel_fees").insert({ ...v, ...(id ? { id } : {}), workspace_id: workspaceId, user_id: userId }).select(cols).single();
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Ya hay una comisión para ese canal en este negocio." };
    console.error("[fees] save:", error.message);
    return { ok: false, error: "No se pudo guardar la comisión." };
  }
  refresh();
  return { ok: true, id: data.id, rule: data };
}

/** Borra una regla y la devuelve para «Deshacer». */
export async function deleteFeeRule(id: string): Promise<ActionResult & { removed?: SavedFeeRule }> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Datos no válidos" };
  const { supabase, workspaceId } = await getContext();
  const { data, error } = await supabase.from("channel_fees").delete().eq("id", id).eq("workspace_id", workspaceId)
    .select("id, business_id, channel, percent_bp, fixed_cents").maybeSingle();
  if (error) return { ok: false, error: "No se pudo borrar la comisión." };
  refresh();
  return { ok: true, removed: data ?? undefined };
}
