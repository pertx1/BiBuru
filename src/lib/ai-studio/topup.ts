import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { topupFacts, TOPUP_KIND } from "./topup-core";

/**
 * Recarga del Estudio IA pagada: acredita los créditos UNA vez por sesión de Checkout (`studio_topup`, idempotente en SQL).
 * La llama el webhook de Stripe (`checkout.session.completed` y `checkout.session.async_payment_succeeded`).
 * Devuelve false si la sesión no es una recarga (el webhook sigue con lo suyo).
 */
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export async function handleStudioTopup(admin: AdminClient, session: any): Promise<boolean> {
  if (session?.metadata?.kind !== TOPUP_KIND) return false;
  const f = topupFacts(session);
  if (!f) { console.warn("[estudio] recarga con datos no válidos:", typeof session?.id === "string" ? session.id : "?"); return true; }
  if (!f.paid) { if (session?.payment_status === "paid") console.error("[estudio] recarga pagada por menos del pack:", f.session); return true; }
  const { error } = await admin.rpc("studio_topup", { p_user: f.userId, p_session: f.session, p_credits: f.credits, p_amount: f.amount });
  if (error) throw new Error(`studio_topup: ${error.message}`);
  return true;
}
