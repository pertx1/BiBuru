"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/context";
import { isOwner } from "@/lib/owner-server";
import { ASPECTS, SUPPORTED_STYLES, type InputStyle } from "@/lib/ai-studio/catalog";
import { createAdminClient } from "@/lib/supabase/admin";

type Result = { ok: true } | { ok: false; error: string };
const refresh = () => { revalidatePath("/estudio"); revalidatePath("/estudio/admin"); };

const modelSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}$/),
  label: z.string().trim().min(1).max(60),
  description: z.string().trim().max(200),
  usdPerUnit: z.number().min(0.0001).max(10).nullable(),
  creditsPerUnit: z.number().int().min(1).max(100000).nullable(),
  durations: z.array(z.number().int().min(1).max(30)).max(6),
  aspects: z.array(z.enum(ASPECTS as [string, ...string[]])).min(1).max(3),
  active: z.boolean(),
  note: z.string().trim().max(300).nullable(),
});

/** El dueño corrige un modelo: precio ($ por unidad, con la fecha de hoy), créditos fijos, duraciones, formatos y si está activo. */
export async function saveModelAction(input: z.input<typeof modelSchema>): Promise<Result> {
  if (!(await isOwner())) return { ok: false, error: "Solo el dueño" };
  const p = modelSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Revisa los datos del modelo" };
  const d = p.data;
  const admin = createAdminClient();
  const { data: current } = await admin.from("studio_models").select("style, kind, usd_micro_per_unit").eq("id", d.id).maybeSingle();
  if (!current) return { ok: false, error: "Modelo no encontrado" };
  if (d.active && !SUPPORTED_STYLES.includes(current.style as InputStyle)) return { ok: false, error: "Este modelo aún no se puede activar: falta comprobar sus parámetros" };
  if (d.active && d.usdPerUnit == null) return { ok: false, error: "Pon el precio antes de activarlo" };
  if (d.active && current.kind === "video" && !d.durations.length) return { ok: false, error: "Elige al menos una duración" };
  const usd = d.usdPerUnit == null ? null : Math.round(d.usdPerUnit * 1_000_000);
  const { error } = await admin.from("studio_models").update({
    label: d.label, description: d.description, usd_micro_per_unit: usd, credits_per_unit: d.creditsPerUnit,
    durations: [...new Set(d.durations)].sort((a, b) => a - b), aspects: ASPECTS.filter((a) => d.aspects.includes(a)), active: d.active, note: d.note,
    ...(usd !== current.usd_micro_per_unit ? { price_checked_on: new Date().toISOString().slice(0, 10) } : {}),
  }).eq("id", d.id);
  if (error) return { ok: false, error: "No se pudo guardar" };
  refresh();
  return { ok: true };
}

const settingsSchema = z.object({
  usdEur: z.number().min(0.5).max(1.5),
  creditValueCents: z.number().min(0.1).max(100),
  stripePercent: z.number().min(0).max(10),
  stripeFixedCents: z.number().int().min(0).max(200),
  vatPercent: z.number().min(0).max(30),
  bufferPercent: z.number().min(0).max(50),
  minProfitCents: z.number().int().min(0).max(2000),
  maxProfitCents: z.number().int().min(0).max(5000),
  packs: z.array(z.number().int().min(100).max(50000)).min(1).max(6),
}).refine((s) => s.maxProfitCents >= s.minProfitCents, { message: "El beneficio máximo no puede ser menor que el mínimo" });

export async function saveStudioSettingsAction(input: z.input<typeof settingsSchema>): Promise<Result> {
  if (!(await isOwner())) return { ok: false, error: "Solo el dueño" };
  const p = settingsSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Revisa los datos" };
  const s = p.data;
  const { error } = await createAdminClient().from("studio_settings").update({
    usd_eur_ppm: Math.round(s.usdEur * 1_000_000), credit_value_micro: Math.round(s.creditValueCents * 10_000),
    stripe_percent_bp: Math.round(s.stripePercent * 100), stripe_fixed_cents: s.stripeFixedCents, vat_bp: Math.round(s.vatPercent * 100),
    buffer_bp: Math.round(s.bufferPercent * 100), min_profit_cents: s.minProfitCents, max_profit_cents: s.maxProfitCents,
    packs: [...new Set(s.packs)].sort((a, b) => a - b), updated_at: new Date().toISOString(),
  }).eq("id", 1);
  if (error) return { ok: false, error: "No se pudo guardar" };
  refresh();
  return { ok: true };
}

/** El dueño se regala créditos para probar (se apuntan como «Ajuste»; cada vez una clave nueva). */
export async function giftMyselfAction(credits: number): Promise<Result> {
  if (!(await isOwner())) return { ok: false, error: "Solo el dueño" };
  if (!Number.isInteger(credits) || credits < 1 || credits > 5000) return { ok: false, error: "Entre 1 y 5.000 créditos" };
  const { userId } = await getContext();
  const { error } = await createAdminClient().rpc("studio_gift", { p_user: userId, p_key: `owner:${Date.now()}`, p_credits: credits, p_note: "Créditos de prueba del dueño" });
  if (error) return { ok: false, error: "No se pudo" };
  refresh();
  return { ok: true };
}
