import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { isOwnerUserId, ownerUserIds } from "@/lib/owner-admin";
import { resolvePlan, type SubscriptionLike } from "./effective";
import type { PlanId } from "./plans";
import { stripeKeySet } from "./stripe-core";
import { billingPhase } from "@/lib/launch/server";

/**
 * Plan de una cuenta por su id, SIN sesión (conector de IA, crons, páginas públicas), con la clave de servicio.
 * Mismas reglas que `getBilling()`: modo «Todo incluido» (fase `off`) = «max» (sin límites); dueño = «max»;
 * suscripción viva; prueba guardada en `billing_state` (la concede `billing_sync` al abrir la app); si no, «free».
 * Si la base de datos falla, lanza: quien llama decide (el conector deja pasar sin guardar en caché).
 */
export async function planForUserId(db: AdminClient, userId: string, now = new Date()): Promise<PlanId> {
  if ((await billingPhase()) === "off") return "max";
  if (await isOwnerUserId(db, userId)) return "max";
  const [{ data: subs, error: e1 }, { data: state, error: e2 }] = await Promise.all([
    db.from("subscriptions").select("plan, status, current_period_end, cancel_at_period_end").eq("user_id", userId),
    db.from("billing_state").select("trial_reason, trial_ends_at").eq("user_id", userId).maybeSingle(),
  ]);
  if (e1 || e2) throw new Error((e1 ?? e2)!.message);
  return resolvePlan({ owner: false, subs: (subs ?? []) as SubscriptionLike[], state: state ?? null, now }).plan;
}

let synced: { at: number; key: string } | null = null;

/**
 * Copia a la base de datos (`billing_settings`) si hay clave de Stripe (`live`), si hay lista de dueño (`owner_list`) y quién es,
 * para las comprobaciones de plan en SQL (`billing_phase`, `billing_plan_of`, p. ej. apuntarse a ofertas). NUNCA toca `mode`
 * ni `launch_at` (los elige el dueño en /lanzamiento). También lo hace `scripts/migrate.mjs` en cada despliegue; aquí se
 * repite (como mucho cada 5 min por instancia) por si las variables cambian sin migrar. Nunca lanza.
 */
export async function syncBillingSettings(db: AdminClient): Promise<void> {
  try {
    const ids = await ownerUserIds(db);
    // Sin lista de dueño todas las cuentas lo son: equivale a apagada.
    const live = stripeKeySet() && ids !== null;
    const owner_list = ids !== null;
    const owner_ids = ids ? [...ids].sort() : [];
    const key = `${live}|${owner_list}|${owner_ids.join(",")}`;
    if (synced && synced.key === key && Date.now() - synced.at < 5 * 60_000) return;
    const { error } = await db.from("billing_settings").update({ live, owner_list, owner_ids, updated_at: new Date().toISOString() }).eq("id", true);
    if (error) throw new Error(error.message);
    synced = { at: Date.now(), key };
  } catch (e) {
    console.error("[billing] ajustes:", e instanceof Error ? e.message : e);
  }
}
