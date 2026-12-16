import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { expensesToCsv, ordersToCsv, type ExpenseRow, type OrderRow } from "@/lib/csv";
import { createClient } from "@/lib/supabase/server";
import { formatPercent, shareFor, type Split } from "@/lib/expenses/split";
import { formatDecimal } from "@/lib/money";
import { getEntitlements } from "@/lib/billing/entitlements-server";

/** Exporta pedidos o gastos de un negocio a CSV. La RLS limita a los datos del usuario. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const business = z.uuid().safeParse(request.nextUrl.searchParams.get("negocio"));
  if (!business.success || (kind !== "pedidos" && kind !== "gastos")) {
    return NextResponse.json({ error: "Petición no válida" }, { status: 400 });
  }
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  // Exportar a CSV es de Básico en adelante: en Gratis, a /planes con el muro (la copia completa de tus datos en Ajustes sigue libre).
  if (!(await getEntitlements()).can("export")) return NextResponse.redirect(new URL("/planes?f=export", request.url), 303);

  let csv: string;
  if (kind === "pedidos") {
    const { data, error } = await supabase.from("orders").select("*, order_items(*)").eq("business_id", business.data).order("order_date", { ascending: false }).limit(50_000);
    if (error) return NextResponse.json({ error: "No se pudo exportar" }, { status: 500 });
    // «Comisión» solo si el negocio tiene reglas de comisión por canal (sin reglas, el CSV de siempre).
    const { count: feeRules } = await supabase.from("channel_fees").select("id", { count: "exact", head: true }).eq("business_id", business.data);
    csv = ordersToCsv(data as OrderRow[], { withFee: (feeRules ?? 0) > 0 });
  } else {
    // Los suyos y su parte de los repartidos (el importe es lo que le toca a este negocio).
    const { data: biz } = await supabase.from("businesses").select("workspace_id").eq("id", business.data).maybeSingle();
    if (!biz) return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });
    const { data, error } = await supabase.rpc("business_expenses", { ws: biz.workspace_id, biz: business.data })
      .select("*, expense_categories(name), expense_splits(business_id, percent_bp)").order("expense_date", { ascending: false }).limit(50_000);
    if (error) return NextResponse.json({ error: "No se pudo exportar" }, { status: 500 });
    csv = expensesToCsv((data as (ExpenseRow & { business_id: string; expense_splits: Split[] })[]).map((e) => {
      const share = shareFor(e, business.data);
      return share.percent_bp ? { ...e, amount_cents: share.amount_cents, concept: `${e.concept ?? "Gasto"} (${formatPercent(share.percent_bp)} de ${formatDecimal(e.amount_cents)} €)` } : e;
    }));
  }
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${kind}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
