import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ACTIVE_STATUSES } from "@/lib/collabs/status";
import type { AdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { getContext } from "@/lib/context";
import { addMonths, startOfMonth, todayISO, zonedToUtc } from "@/lib/dates";
import { getEntitlements } from "./entitlements-server";
import { limitsFor, PLANS, planNeededFor, type PaidFeature } from "./plans";
import { planForUserId } from "./plan-by-user";
import { euros, LIMIT_FEATURE, LIMIT_LABELS, upgradeForLimit, withinLimit, type LimitKey } from "./pricing";

/** Respuesta de una acción bloqueada por el plan: error amable + qué desbloquearía (la interfaz enseña el muro). */
export type Denied = { ok: false; error: string; upgrade: PaidFeature };

/** Inicio y fin (UTC) del mes «de pared» que contiene `day` en la zona del perfil. */
export function monthBounds(day: string, tz: string) {
  const first = startOfMonth(day);
  return { from: zonedToUtc(first, "00:00", tz).toISOString(), to: zonedToUtc(addMonths(first, 1), "00:00", tz).toISOString() };
}

/**
 * Lo usado de cada límite (con la sesión: RLS). Pedidos = creados este mes; negocios = no archivados (sin «Gastos generales»);
 * publicaciones = programadas o publicadas con fecha en el mes (`monthOf`, por defecto el actual); colaboraciones = activas en `brand_deals`.
 */
export async function countUsage(key: LimitKey, o: { monthOf?: string; excludePostId?: string } = {}): Promise<number | null> {
  const { supabase, workspaceId, timezone } = await getContext();
  const tz = timezone || "Europe/Madrid";
  const month = monthBounds(o.monthOf ?? todayISO(new Date(), tz), tz);
  if (key === "ordersPerMonth") {
    // Los importados (CSV/Shopify: `external_id = 'imp:<negocio>:<número>'`) no cuentan para el límite.
    const { count, error } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId)
      .gte("created_at", month.from).lt("created_at", month.to).or("external_id.is.null,external_id.not.like.imp:*");
    return error ? null : (count ?? 0);
  }
  if (key === "businesses") {
    const { count, error } = await supabase.from("businesses").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId).eq("archived", false).eq("is_general", false);
    return error ? null : (count ?? 0);
  }
  if (key === "scheduledPostsPerMonth") return countScheduledPosts(supabase, workspaceId, month, o.excludePostId);
  // Colaboraciones activas (CREAR-1): propuesta, aceptada, entregada o facturada.
  const { count, error } = await supabase.from("brand_deals").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId).in("status", ACTIVE_STATUSES);
  return error ? null : (count ?? 0);
}

/**
 * Publicaciones programadas (o ya saliendo / publicadas) con fecha en el mes, vengan de donde vengan: la app, el conector de
 * IA (MCP), una idea o un entregable. Los borradores no cuentan hasta que se programan. Con cualquier cliente (sesión o servicio).
 */
async function countScheduledPosts(db: SupabaseClient<Database>, workspaceId: string, month: { from: string; to: string }, excludePostId?: string): Promise<number | null> {
  let q = db.from("social_posts").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId)
    .in("status", ["programada", "publicando", "publicada"]).gte("scheduled_at", month.from).lt("scheduled_at", month.to);
  if (excludePostId) q = q.neq("id", excludePostId);
  const { count, error } = await q;
  return error ? null : (count ?? 0);
}

/**
 * Límite de publicaciones programadas SIN sesión (conector de IA): plan por `planForUserId` y recuento con la clave de servicio,
 * filtrado por el espacio. Mismas reglas y mismo texto que `limitDenied("scheduledPostsPerMonth")`. Si no se puede saber, deja seguir.
 */
export async function scheduledPostsDeniedFor(db: AdminClient, a: { userId: string; workspaceId: string; timezone: string; monthOf: string; excludePostId?: string }): Promise<Denied | null> {
  let plan;
  try { plan = await planForUserId(db, a.userId); } catch { return null; }
  const limit = limitsFor(plan).scheduledPostsPerMonth;
  if (limit === null) return null;
  const used = await countScheduledPosts(db, a.workspaceId, monthBounds(a.monthOf, a.timezone || "Europe/Madrid"), a.excludePostId);
  if (used === null || withinLimit(limit, used)) return null;
  return deniedForLimit("scheduledPostsPerMonth", limit, PLANS[plan].name, upgradeForLimit("scheduledPostsPerMonth", plan));
}

function deniedForLimit(key: LimitKey, limit: number, planName: string, next: string | null): Denied {
  const l = LIMIT_LABELS[key];
  const what = limit === 1 ? `al límite de 1 ${l.unit(1)}` : key === "ordersPerMonth" ? `a los ${limit} ${l.unit(limit)} de este mes`
    : key === "scheduledPostsPerMonth" ? `a las ${limit} ${l.unit(limit)} programadas de ese mes` : `${key === "activeCollabs" ? "a las" : "a los"} ${limit} ${l.unit(limit)}`;
  const up = next ? ` Para seguir, pásate a ${PLANS[next as keyof typeof PLANS].name} (desde ${euros(PLANS[next as keyof typeof PLANS].monthCents)} al mes).` : "";
  const close = key === "activeCollabs" ? " Cierra una (cobrada o perdida) para abrir otra." : "";
  return { ok: false, error: `Has llegado ${what} del plan ${planName}. Lo que ya tienes sigue aquí.${close}${up}`, upgrade: LIMIT_FEATURE[key] };
}

/**
 * ¿Puede crear uno más? null = sí; si no, el error para devolver desde la acción. Si no se puede contar (fallo de la
 * base de datos), deja seguir: nunca se bloquea por un error nuestro.
 */
export async function limitDenied(key: LimitKey, o: { monthOf?: string; excludePostId?: string } = {}): Promise<Denied | null> {
  const ent = await getEntitlements();
  const limit = ent.limits[key];
  if (limit === null) return null;
  const used = await countUsage(key, o);
  if (used === null || withinLimit(limit, used)) return null;
  return deniedForLimit(key, limit, PLANS[ent.plan].name, upgradeForLimit(key, ent.plan));
}

/** ¿Tiene esta función de pago? null = sí; si no, el error amable con el plan que la incluye. */
export async function paidFeatureDenied(feature: PaidFeature, what?: string): Promise<Denied | null> {
  const ent = await getEntitlements();
  if (ent.can(feature)) return null;
  const p = planNeededFor(feature);
  return { ok: false, error: `${what ?? "Esto"} es del plan ${p.name} (desde ${euros(p.monthCents)} al mes). Lo que ya tienes sigue aquí.`, upgrade: feature };
}

/** Uso frente a límites para Ajustes › Tu plan. */
export async function usageSummary(): Promise<{ key: LimitKey; label: string; used: number | null; limit: number | null }[]> {
  const ent = await getEntitlements();
  const keys: LimitKey[] = ["ordersPerMonth", "businesses", "activeCollabs", "scheduledPostsPerMonth"];
  const used = await Promise.all(keys.map((k) => countUsage(k).catch(() => null)));
  return keys.map((k, i) => ({ key: k, label: LIMIT_LABELS[k].label, used: used[i], limit: ent.limits[k] }))
    .filter((r) => r.key !== "activeCollabs" || r.used !== null);
}
