import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, nowLocal, zonedToUtc } from "@/lib/dates";
import type { Database } from "@/lib/supabase/database.types";
import { COUNTED_STATUSES, contentPeriod, inRest, restEnd, toItems, type RestPeriod } from "./buffer";

/** Lecturas de descansos y publicaciones con cualquier cliente (sesión o clave de servicio, sin `getContext`): cron y Revisión. */
type Db = SupabaseClient<Database>;
const REST_COLS = "id, starts_on, ends_on, start_time, end_time, note";

/** Descansos de una persona que aún no han terminado (o desde `from`). Con sesión, RLS ya limita a los suyos. */
export async function loadRests(db: Db, userId: string, workspaceId: string | null, from: string): Promise<RestPeriod[]> {
  let q = db.from("rest_periods").select(REST_COLS).eq("user_id", userId).gte("ends_on", from).order("starts_on").limit(200);
  if (workspaceId) q = q.eq("workspace_id", workspaceId);
  const { data, error } = await q;
  if (error) throw new Error(`descansos: ${error.message}`);
  return data ?? [];
}

/** Publicaciones con fecha entre dos días de pared (con un día de margen por la zona horaria). */
export async function postsBetween(db: Db, workspaceId: string, from: string, to: string) {
  const { data, error } = await db.from("social_posts").select("scheduled_at, status, business_id").eq("workspace_id", workspaceId)
    .in("status", [...COUNTED_STATUSES]).gte("scheduled_at", `${addDays(from, -1)}T00:00:00Z`).lte("scheduled_at", `${addDays(to, 1)}T23:59:59Z`).limit(2000);
  if (error) throw new Error(`colchón: publicaciones: ${error.message}`);
  return data ?? [];
}

/** Para la Revisión: días con publicación, huecos y descanso en [from, to] (los descansos de esa persona no son fallo). */
export async function contentForReview(db: Db, o: { workspaceId: string; userId: string; from: string; to: string; business: string | null; timeZone: string }) {
  const [posts, rests] = await Promise.all([postsBetween(db, o.workspaceId, o.from, o.to), loadRests(db, o.userId, o.workspaceId, o.from)]);
  if (!posts.length && !rests.length) return null; // sin redes ni descansos: nada que contar
  return contentPeriod({ from: o.from, to: o.to, items: toItems(posts, o.timeZone, o.business), rests });
}

/**
 * ¿Está la persona descansando ahora? Para callar los avisos de redes (cron, clave de servicio). Nunca lanza:
 * si no se puede comprobar, se avisa como siempre. `until` = fin del descanso (UTC) para aplazar lo que lo necesite.
 */
export async function restingNow(db: Db, userId: string, now: Date = new Date()): Promise<{ resting: boolean; until: Date | null }> {
  try {
    const { data: p } = await db.from("profiles").select("timezone").eq("user_id", userId).maybeSingle();
    const tz = p?.timezone ?? "Europe/Madrid";
    const local = nowLocal(now, tz);
    const rests = await loadRests(db, userId, null, addDays(local.date, -1));
    if (!inRest(local, rests)) return { resting: false, until: null };
    const end = restEnd(local, rests);
    return { resting: true, until: end ? zonedToUtc(end.date, end.time, tz) : null };
  } catch (e) {
    console.error("[descanso]", e instanceof Error ? e.message : e);
    return { resting: false, until: null };
  }
}
