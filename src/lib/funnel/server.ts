import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanPath, cleanUtm, isAnonId, type FunnelEvent } from "./events";

/**
 * Apunta un paso del embudo con la clave de servicio (`funnel_track` lleva el límite y la atribución al primer contacto).
 * Nunca lanza: medir no puede romper un registro ni una página.
 */
export async function recordFunnel(event: FunnelEvent, anon: unknown, extra: { path?: string; source?: string | null; medium?: string | null; campaign?: string | null } = {}) {
  if (!isAnonId(anon)) return null;
  try {
    const { data, error } = await createAdminClient().rpc("funnel_track", {
      p_event: event, p_anon: anon, p_path: cleanPath(extra.path), p_source: cleanUtm(extra.source) ?? "",
      p_medium: cleanUtm(extra.medium) ?? "", p_campaign: cleanUtm(extra.campaign, 60) ?? "",
    });
    if (error) throw new Error(error.message);
    return data;
  } catch (e) {
    console.error("[embudo]", e instanceof Error ? e.message : e);
    return null;
  }
}
