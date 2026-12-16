import "server-only";
import { isOwnerUserId } from "@/lib/owner-admin";
import type { AdminClient } from "@/lib/supabase/admin";
import type { PlanId } from "@/lib/billing/plans";
import { connectorAllowed } from "./access-rules";

export type PlanLookup = (db: AdminClient, userId: string) => Promise<PlanId>;

/**
 * ¿Puede esta cuenta (por id, sin sesión) usar el conector de IA? Se mira en CADA petición con una caché corta
 * (1 min por persona e instancia): si deja de pagar, en un minuto las herramientas responden «Tu plan no incluye…».
 *
 * TODO(facturación): `planForUser` es provisional (todas las cuentas que no son del dueño = «free», como la versión
 * provisional de `getEntitlements`). Al juntar con la rama de facturación, sustituirlo por su lectura del plan por
 * `userId` con la clave de servicio (suscripción, prueba de quien empieza de cero, mes gratis de afiliado).
 */
export const planForUser: PlanLookup = async () => "free";

const TTL_MS = 60_000;
const cache = new Map<string, { at: number; ok: boolean }>();

export async function connectorAccess(db: AdminClient, userId: string, lookup: PlanLookup = planForUser, now = Date.now()): Promise<boolean> {
  const hit = cache.get(userId);
  if (hit && now - hit.at < TTL_MS) return hit.ok;
  const owner = await isOwnerUserId(db, userId);
  let ok = owner;
  if (!owner) {
    try { ok = connectorAllowed({ owner, plan: await lookup(db, userId) }); }
    catch (e) {
      // Si no se puede saber el plan ahora, se deja pasar SIN guardar en caché (no se corta a quien paga por un fallo).
      console.error("[mcp] plan:", e instanceof Error ? e.message : e);
      return true;
    }
  }
  cache.set(userId, { at: now, ok });
  return ok;
}

/** Solo para tests. */
export const clearConnectorAccessCache = () => cache.clear();
