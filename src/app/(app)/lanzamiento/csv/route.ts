import { NextResponse } from "next/server";
import { waitlistCsv, type CsvRow } from "@/lib/launch/stats";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * CSV de la lista de espera (solo el dueño): puesto, correo, invitadas, código, origen y fecha. Para escribir a mano el día
 * del lanzamiento (la app no manda correos). Nunca se cachea.
 */
export async function GET() {
  if (!(await isOwner())) return new NextResponse("No encontrado", { status: 404 });
  try {
    const db = createAdminClient();
    const [rows, ranks] = await Promise.all([
      db.from("waitlist").select("id, email, code, source, medium, campaign, user_id, created_at").order("created_at").limit(50_000),
      db.rpc("waitlist_ranking").limit(50_000),
    ]);
    if (rows.error || ranks.error) throw new Error((rows.error ?? ranks.error)!.message);
    const byId = new Map((ranks.data ?? []).map((r) => [r.id, r]));
    const out: CsvRow[] = (rows.data ?? []).map((r) => ({
      rank: byId.get(r.id)?.rank ?? 0, invites: byId.get(r.id)?.invites ?? 0, email: r.email, code: r.code,
      source: r.source, medium: r.medium, campaign: r.campaign, hasAccount: !!r.user_id, createdAt: r.created_at,
    }));
    return new NextResponse(waitlistCsv(out), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="lista-de-espera.csv"', "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error("[lanzamiento] csv:", e instanceof Error ? e.message : e);
    return new NextResponse("No se pudo generar el CSV", { status: 500 });
  }
}
