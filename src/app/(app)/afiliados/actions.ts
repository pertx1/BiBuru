"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/context";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CODE_RE } from "@/lib/billing/affiliate-code";
import { connectEnabled } from "@/lib/affiliates/rules";
import { connectAccountReady, createAccountLink, createConnectAccount } from "@/lib/billing/stripe";

type Result = { ok: true } | { ok: false; error: string };
const refresh = () => revalidatePath("/afiliados");

const applySchema = z.object({
  code: z.string().trim().toLowerCase().regex(CODE_RE, "De 3 a 24 letras sin acentos, números o guiones (sin guion al principio)"),
});

/** Hacerse afiliado (cualquier cuenta): al instante, con su código. Sin aprobación. */
export async function applyAffiliate(input: z.input<typeof applySchema>): Promise<Result> {
  const p = applySchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  const { supabase } = await getContext();
  const { error } = await supabase.rpc("affiliate_apply", { p_code: p.data.code, p_note: "" });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Ese código ya lo tiene otra persona. Prueba con otro." };
    console.error("[afiliados] apply:", error.message);
    return { ok: false, error: "No se pudo guardar. Inténtalo de nuevo." };
  }
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------ cómo cobra (saldo o, con Connect, dinero)
async function myAffiliate() {
  const { supabase, userId, email } = await getContext();
  const { data } = await supabase.from("affiliates").select("id, connect_account_id").maybeSingle();
  return data ? { ...data, userId, email } : null;
}

const methodSchema = z.enum(["credit", "connect"]);

/** Elegir cómo cobrar: saldo a favor en su suscripción (por defecto) o transferencia con Stripe Connect (si está activado). */
export async function setPayoutMethod(method: z.input<typeof methodSchema>): Promise<Result> {
  const m = methodSchema.safeParse(method);
  if (!m.success) return { ok: false, error: "Datos no válidos" };
  if (m.data === "connect" && !connectEnabled(process.env)) return { ok: false, error: "El cobro en dinero aún no está disponible." };
  const me = await myAffiliate();
  if (!me) return { ok: false, error: "Primero hazte afiliado." };
  const { error } = await createAdminClient().from("affiliates").update({ payout_method: m.data }).eq("id", me.id);
  if (error) { console.error("[afiliados] método:", error.message); return { ok: false, error: "No se pudo guardar" }; }
  refresh();
  return { ok: true };
}

/** Alta en Stripe Connect Express (cuenta propia del afiliado): devuelve el enlace de Stripe para completar sus datos. */
export async function startConnectOnboarding(): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!connectEnabled(process.env)) return { ok: false, error: "El cobro en dinero aún no está disponible." };
  const me = await myAffiliate();
  if (!me) return { ok: false, error: "Primero hazte afiliado." };
  try {
    const admin = createAdminClient();
    let account = me.connect_account_id;
    if (!account) {
      account = await createConnectAccount(me.userId, me.email);
      const { error } = await admin.from("affiliates").update({ connect_account_id: account, payout_method: "connect" }).eq("id", me.id);
      if (error) throw new Error(error.message);
    }
    const h = await headers();
    const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "bi-buru.vercel.app"}`;
    return { ok: true, url: await createAccountLink(account, origin) };
  } catch (e) {
    console.error("[afiliados] connect:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Stripe no responde ahora. Inténtalo en un rato." };
  }
}

/** Al volver de Stripe: ¿la cuenta ya puede recibir transferencias? (también lo avisa el webhook `account.updated`). */
export async function refreshConnectStatus(): Promise<void> {
  if (!connectEnabled(process.env)) return;
  const me = await myAffiliate();
  if (!me?.connect_account_id) return;
  try {
    const ready = await connectAccountReady(me.connect_account_id);
    await createAdminClient().from("affiliates").update({ connect_ready: ready }).eq("id", me.id);
  } catch (e) { console.error("[afiliados] connect estado:", e instanceof Error ? e.message : e); }
}

// ------------------------------------------------------------------ panel del dueño (clave de servicio tras comprobar que es el dueño)
const affSchema = z.object({ id: z.uuid(), status: z.enum(["approved", "rejected", "paused"]).optional(), percent: z.number().min(0).max(100).optional() });

/** Pausar o reactivar a un afiliado, o cambiarle el % (no hace falta: todo es automático). */
export async function updateAffiliate(input: z.input<typeof affSchema>): Promise<Result> {
  const p = affSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Datos no válidos" };
  if (!(await isOwner())) return { ok: false, error: "Solo el dueño puede hacer esto" };
  const patch: { status?: string; percent_bp?: number } = {};
  if (p.data.status) patch.status = p.data.status;
  if (p.data.percent !== undefined) patch.percent_bp = Math.round(p.data.percent * 100);
  const { error } = await createAdminClient().from("affiliates").update(patch).eq("id", p.data.id);
  if (error) { console.error("[afiliados] update:", error.message); return { ok: false, error: "No se pudo guardar" }; }
  refresh();
  return { ok: true };
}
