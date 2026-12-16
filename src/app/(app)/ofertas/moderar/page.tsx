import { notFound } from "next/navigation";
import { EmptyState } from "@/components/empty/empty-state";
import { OfertasHeader } from "@/components/marketplace/header";
import { Moderation } from "@/components/marketplace/moderation";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { euros } from "@/lib/billing/pricing";
import { marketFeeTotals } from "@/lib/marketplace/service";

export const metadata = { title: "Moderar marcas" };

/** Cola de moderación del dueño: marcas pendientes (y las últimas rechazadas). Lee con la clave de servicio tras comprobar al dueño. */
export default async function ModerarPage() {
  if (!(await isOwner())) notFound();
  let rows: { id: string; name: string; website: string | null; instagram: string | null; about: string | null; contact_email: string | null; country: string | null; city: string | null; status: string; review_note: string | null; created_at: string }[] = [];
  let error = false;
  let fees: { count: number; cents: number; due: number } | null = null;
  try {
    fees = await marketFeeTotals(createAdminClient());
    const { data, error: e } = await createAdminClient().from("brand_profiles")
      .select("id, name, website, instagram, about, contact_email, country, city, status, review_note, created_at")
      .in("status", ["pending", "rejected"]).order("status").order("created_at").limit(100);
    if (e) throw new Error(e.message);
    rows = data ?? [];
  } catch (e) {
    console.error("[ofertas] moderar:", e instanceof Error ? e.message : e);
    error = true;
  }
  return (
    <>
      <OfertasHeader active={null} subtitle="Aprueba las marcas reales; rechaza el spam. Sus ofertas solo salen si están aprobadas." />
      {fees && (
        <section aria-label="Comisiones del tablón" className="mb-4 rounded-[20px] border border-border bg-surface p-4">
          <p className="text-sm text-muted">Comisiones cobradas a marcas</p>
          <p className="num mt-1 font-display text-[2rem] leading-none">{euros(fees.cents)}</p>
          <p className="mt-1 text-sm text-muted">{fees.count === 1 ? "1 pago" : `${fees.count} pagos`}{fees.due > 0 ? ` · ${fees.due} pendiente${fees.due === 1 ? "" : "s"} de pago` : ""}</p>
        </section>
      )}
      {error
        ? <EmptyState size="inline" buru="offline" title="No se puede leer la" highlight="cola" text="Falta la clave de servicio (SUPABASE_SERVICE_ROLE_KEY) en el servidor." />
        : rows.length === 0
          ? <EmptyState size="inline" buru="breathe" title="Nada que" highlight="revisar" text="Cuando una marca nueva se registre, aparecerá aquí." />
          : <Moderation items={rows} />}
    </>
  );
}
