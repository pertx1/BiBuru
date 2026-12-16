"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/context";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CODE_RE } from "@/lib/billing/affiliate-code";

type Result = { ok: true } | { ok: false; error: string };
const refresh = () => revalidatePath("/afiliados");

const applySchema = z.object({
  code: z.string().trim().toLowerCase().regex(CODE_RE, "De 3 a 24 letras sin acentos, números o guiones (sin guion al principio)"),
  note: z.string().trim().max(200, "Como mucho 200 caracteres").optional(),
});

/** Hacerse afiliado (cualquier cuenta). Queda «pendiente» hasta que el dueño la apruebe. */
export async function applyAffiliate(input: z.input<typeof applySchema>): Promise<Result> {
  const p = applySchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  const { supabase } = await getContext();
  const { error } = await supabase.rpc("affiliate_apply", { p_code: p.data.code, p_note: p.data.note ?? "" });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Ese código ya lo tiene otra persona. Prueba con otro." };
    console.error("[afiliados] apply:", error.message);
    return { ok: false, error: "No se pudo guardar. Inténtalo de nuevo." };
  }
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------ panel del dueño (clave de servicio tras comprobar que es el dueño)
async function ownerAdmin() {
  if (!(await isOwner())) return null;
  return createAdminClient();
}

const affSchema = z.object({ id: z.uuid(), status: z.enum(["pending", "approved", "rejected", "paused"]).optional(), percent: z.number().min(0).max(100).optional() });

/** Aprobar, rechazar, pausar o cambiar el % de un afiliado. */
export async function updateAffiliate(input: z.input<typeof affSchema>): Promise<Result> {
  const p = affSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Datos no válidos" };
  const admin = await ownerAdmin();
  if (!admin) return { ok: false, error: "Solo el dueño puede hacer esto" };
  const patch: { status?: string; percent_bp?: number } = {};
  if (p.data.status) patch.status = p.data.status;
  if (p.data.percent !== undefined) patch.percent_bp = Math.round(p.data.percent * 100);
  const { error } = await admin.from("affiliates").update(patch).eq("id", p.data.id);
  if (error) { console.error("[afiliados] update:", error.message); return { ok: false, error: "No se pudo guardar" }; }
  refresh();
  return { ok: true };
}

/** Marca como pagadas (Bizum o transferencia, a mano) todas las comisiones pendientes de un afiliado. */
export async function markCommissionsPaid(affiliateId: string): Promise<Result & { count?: number }> {
  if (!z.uuid().safeParse(affiliateId).success) return { ok: false, error: "Datos no válidos" };
  const admin = await ownerAdmin();
  if (!admin) return { ok: false, error: "Solo el dueño puede hacer esto" };
  const { data, error } = await admin.from("affiliate_commissions").update({ status: "paid", paid_at: new Date().toISOString() })
    .eq("affiliate_id", affiliateId).eq("status", "pending").select("id");
  if (error) { console.error("[afiliados] pagar:", error.message); return { ok: false, error: "No se pudo guardar" }; }
  refresh();
  return { ok: true, count: data?.length ?? 0 };
}
