import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { FUNNEL_EVENTS } from "@/lib/funnel/events";
import { recordFunnel } from "@/lib/funnel/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const body = z.object({
  event: z.enum(FUNNEL_EVENTS).exclude(["signup"]),
  anon: z.uuid(),
  path: z.string().max(200).optional(),
  source: z.string().max(100).nullish(),
  medium: z.string().max(100).nullish(),
  campaign: z.string().max(100).nullish(),
});
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

/** Freno por instancia (además del de la base de datos): como mucho 120 peticiones por minuto y dirección. No se guarda nada. */
const hits = new Map<string, { n: number; t: number }>();
function tooMany(key: string) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || now - h.t > 60_000) { hits.set(key, { n: 1, t: now }); if (hits.size > 5000) hits.clear(); return false; }
  return ++h.n > 120;
}

/**
 * Embudo propio (público, sin cookies). Pasos de las landings: visita, test empezado/terminado y clic en «Crear cuenta».
 * «Primera acción» exige sesión y que la cuenta ya haya apuntado algo. El registro lo apunta la acción de crear cuenta.
 */
export async function POST(request: NextRequest) {
  if (Number(request.headers.get("content-length") ?? 0) > 2000) return json({ ok: false }, 413);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (tooMany(ip)) return json({ ok: false }, 429);
  let raw: unknown;
  try { raw = JSON.parse(await request.text()); } catch { return json({ ok: false }, 400); }
  const p = body.safeParse(raw);
  if (!p.success) return json({ ok: false }, 400);
  const { event, anon, ...extra } = p.data;
  if (event === "first_action") {
    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const userId = claims?.claims.sub;
    if (!userId) return json({ ok: false }, 401);
    const { data: profile } = await supabase.from("profiles").select("default_workspace_id, timezone").eq("user_id", userId).maybeSingle();
    if (!profile?.default_workspace_id) return json({ ok: false, pending: true });
    const { data: days } = await supabase.rpc("ruta_activity_days", { ws: profile.default_workspace_id, p_user: userId, p_since: "2000-01-01", p_tz: profile.timezone || "Europe/Madrid" });
    if (!days?.length) return json({ ok: false, pending: true });
  }
  const r = await recordFunnel(event, anon, extra);
  return json({ ok: r === "ok" || r === "dup", result: r ?? "error" });
}
