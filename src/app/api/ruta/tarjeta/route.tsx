import { ImageResponse } from "next/og";
import { NextResponse, type NextRequest } from "next/server";
import { nowLocal, type Period } from "@/lib/dates";
import { cardModel, cardPeriods, CARD_SIZES, parseCardOptions, type CardTotals } from "@/lib/ruta/card";
import { CardImage, loadCardAssets } from "@/lib/ruta/card-image";
import { normalizeDone } from "@/lib/ruta/progress";
import { loadStreak } from "@/lib/ruta/service";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/**
 * Tarjeta «Mis números» (PNG). Solo con sesión: cifras de `stats_totals` (las de Estadísticas) del espacio de la persona,
 * de todos sus negocios o de uno (`?negocio=`). Opciones en la URL (ver `parseCardOptions`). Nunca se cachea.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("default_workspace_id, timezone").eq("user_id", userId).maybeSingle();
  const ws = profile?.default_workspace_id;
  if (!ws) return NextResponse.json({ error: "Sin espacio" }, { status: 404 });
  const tz = profile.timezone || "Europe/Madrid";

  const o = parseCardOptions(request.nextUrl.searchParams);
  let name: string | null = null;
  if (o.businessId) {
    const { data: biz } = await supabase.from("businesses").select("name").eq("workspace_id", ws).eq("id", o.businessId).maybeSingle();
    if (!biz) return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });
    name = biz.name;
  } else {
    const { data: list } = await supabase.from("businesses").select("name").eq("workspace_id", ws).eq("archived", false).eq("is_general", false).order("sort_order").limit(2);
    name = list?.length === 1 ? list[0].name : null; // con varios negocios, el nombre no representa el total
  }

  const today = nowLocal(new Date(), tz).date;
  const p = cardPeriods(today, o.period);
  const totals = async (period: Period): Promise<CardTotals> => {
    const { data, error } = await supabase.rpc("stats_totals", { ws, p_from: period.from, p_to: period.to, p_business: o.businessId ?? undefined });
    if (error) throw new Error(error.message);
    return (data ?? []).reduce((t, r) => ({ income: t.income + Number(r.income_cents), expense: t.expense + Number(r.expense_cents), orders: t.orders + Number(r.orders_count) }), { income: 0, expense: 0, orders: 0 });
  };
  let model: ReturnType<typeof cardModel>, assets: Awaited<ReturnType<typeof loadCardAssets>>;
  try {
    const [current, previous, row, a] = await Promise.all([
      totals(p.current), totals(p.previous),
      supabase.from("ruta_progress").select("missions").eq("user_id", userId).eq("workspace_id", ws).maybeSingle(),
      loadCardAssets(),
    ]);
    const streak = await loadStreak({ db: supabase, workspaceId: ws, userId, timezone: tz }, today, normalizeDone(row.data?.missions));
    model = cardModel({ label: p.label, name, current, previous, streak: streak.current, hideAmounts: o.hideAmounts, showName: o.showName });
    assets = a;
  } catch (e) {
    console.error("[ruta] tarjeta:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudo crear la imagen" }, { status: 500 });
  }
  return new ImageResponse(<CardImage model={model} format={o.format} buru={assets.buru} />, {
    ...CARD_SIZES[o.format], fonts: assets.fonts, headers: { "Cache-Control": "private, no-store" },
  });
}
