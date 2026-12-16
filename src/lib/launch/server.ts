import "server-only";
import { createHash } from "node:crypto";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import type { AdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { stripeKeySet } from "@/lib/billing/stripe-core";
import { canChargeIn, isMode, plansEnforcedIn, publicSignups, resolvePhase, type BillingMode, type Phase } from "./phase";

/**
 * Estado del lanzamiento en el servidor. El modo y la fecha los guarda el dueño en `billing_settings` (/lanzamiento) y se leen
 * con `launch_info()` (sin sesión ni clave de servicio: vale en páginas públicas). La clave de Stripe sale del entorno.
 * Caché de 30 s por instancia (cambiar de modo se nota en medio minuto, sin volver a desplegar).
 * Si no se puede leer: lo último que se leyó o, si nada, prelanzamiento sin fecha (los planes se aplican; el dueño nunca se ve afectado).
 */
export type LaunchState = { mode: BillingMode; launchAt: string | null; phase: Phase; stripeKey: boolean; signups: number | null; read: boolean };

/** Caché de 30 s. `LAUNCH_CACHE_MS` solo existe para los e2e (cambian el modo con psql) y se ignora en Vercel. */
const TTL_MS = !process.env.VERCEL && process.env.LAUNCH_CACHE_MS ? Number(process.env.LAUNCH_CACHE_MS) : 30_000;
let memo: { at: number; mode: BillingMode; launchAt: string | null; signups: number | null } | null = null;

/** Olvida la caché (tras guardar en /lanzamiento). */
export function invalidateLaunchCache() { memo = null; }

async function readSettings(): Promise<{ mode: BillingMode; launchAt: string | null; signups: number | null } | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  try {
    const db = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(3000) }) },
    });
    const { data, error } = await db.rpc("launch_info");
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return null;
    return { mode: isMode(row.mode) ? row.mode : "prelaunch", launchAt: row.launch_at ?? null, signups: publicSignups(row.signups) };
  } catch (e) {
    // Al compilar sin base de datos (CI) es normal: las páginas públicas se regeneran a los 5 min.
    if (process.env.NEXT_PHASE !== "phase-production-build") console.error("[lanzamiento]", e instanceof Error ? e.message : e);
    return null;
  }
}

export const getLaunch = cache(async (): Promise<LaunchState> => {
  const now = Date.now();
  let read = true;
  if (!memo || now - memo.at > TTL_MS) {
    const s = await readSettings();
    if (s) memo = { at: now, ...s };
    else read = false;
  }
  const base = memo ?? { mode: "prelaunch" as BillingMode, launchAt: null, signups: null };
  const stripeKey = stripeKeySet();
  return { mode: base.mode, launchAt: base.launchAt, signups: base.signups, stripeKey, read, phase: resolvePhase({ mode: base.mode, launchAt: base.launchAt, stripeKey, now: new Date() }) };
});

/** Fase efectiva: 'off' | 'prelaunch' | 'live'. */
export const billingPhase = async (): Promise<Phase> => (await getLaunch()).phase;
/** ¿Se aplican los planes? (prelanzamiento o lanzado). */
export const plansEnforced = async (): Promise<boolean> => plansEnforcedIn(await billingPhase());
/** ¿Se puede pagar? (solo lanzado, con clave de Stripe). */
export const canCharge = async (): Promise<boolean> => canChargeIn(await billingPhase());

// ------------------------------------------------------------------ lista de espera (clave de servicio)
export type WaitStatus = { code: string; rank: number; invites: number; total: number; founder: boolean };

/** Huella de la IP para el límite por IP (sha-256 con sal; nunca se guarda la IP). */
export function ipHash(ip: string | null): string | null {
  if (!ip) return null;
  const salt = process.env.WAITLIST_SALT || process.env.CRON_SECRET || "biburu-waitlist";
  return createHash("sha256").update(`${salt}|${ip.trim()}`).digest("hex");
}

/** Primera IP de `x-forwarded-for` (Vercel) o `x-real-ip`. */
export function clientIp(h: Headers): string | null {
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || h.get("x-real-ip")?.trim() || null;
}

export async function waitlistStatus(db: AdminClient, by: { code?: string | null; userId?: string | null; email?: string | null }): Promise<WaitStatus | null> {
  if (!by.code && !by.userId && !by.email) return null;
  const { data, error } = await db.rpc("waitlist_status", { p_code: by.code ?? null, p_user: by.userId ?? null, p_email: by.email ?? null } as never);
  if (error) throw new Error(error.message);
  const r = (data ?? [])[0];
  return r ? { code: r.code, rank: r.rank, invites: r.invites, total: r.total, founder: r.founder } : null;
}

export type JoinResult = { status: "ok" | "exists" | "limit"; code: string | null };
export async function joinWaitlist(db: AdminClient, a: { email: string; userId: string | null; ref: string | null; source: string | null; medium: string | null; campaign: string | null; ipHash: string | null }): Promise<JoinResult> {
  const { data, error } = await db.rpc("waitlist_join", {
    p_email: a.email, p_user: a.userId, p_ref: a.ref, p_source: a.source, p_medium: a.medium, p_campaign: a.campaign, p_ip_hash: a.ipHash,
  } as never);
  if (error) throw new Error(error.message);
  const r = (data ?? [])[0] as { status: string; code: string | null } | undefined;
  const status = r?.status === "ok" || r?.status === "exists" ? r.status : "limit";
  return { status, code: r?.code ?? null };
}
