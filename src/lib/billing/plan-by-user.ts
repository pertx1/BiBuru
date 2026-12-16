import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { isOwnerUserId } from "@/lib/owner-admin";
import { resolvePlan, type SubscriptionLike } from "./effective";
import type { PlanId } from "./plans";
import { billingLive } from "./stripe-core";

/**
 * Plan de una cuenta por su id, SIN sesión (conector de IA, crons, páginas públicas), con la clave de servicio.
 * Mismas reglas que `getBilling()`: facturación apagada (`billingLive()` falso) = «max» (sin límites); dueño = «max»;
 * suscripción viva; prueba guardada en `billing_state` (la concede `billing_sync` al abrir la app); si no, «free».
 * Si la base de datos falla, lanza: quien llama decide (el conector deja pasar sin guardar en caché).
 */
export async function planForUserId(db: AdminClient, userId: string, now = new Date()): Promise<PlanId> {
  if (!billingLive()) return "max";
  if (await isOwnerUserId(db, userId)) return "max";
  const [{ data: subs, error: e1 }, { data: state, error: e2 }] = await Promise.all([
    db.from("subscriptions").select("plan, status, current_period_end, cancel_at_period_end").eq("user_id", userId),
    db.from("billing_state").select("trial_reason, trial_ends_at").eq("user_id", userId).maybeSingle(),
  ]);
  if (e1 || e2) throw new Error((e1 ?? e2)!.message);
  return resolvePlan({ owner: false, subs: (subs ?? []) as SubscriptionLike[], state: state ?? null, now }).plan;
}
