import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { AdForm, AdRow } from "@/components/billing/ads-admin";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { todayISO } from "@/lib/dates";
import type { HouseAd } from "@/lib/billing/ads";

export const metadata = { title: "Anuncios" };

/** Anuncios propios del plan Gratis (solo el dueño): «Pásate a Max», ofertas de marcas, herramientas… Como mucho uno por pantalla. */
export default async function AnunciosPage() {
  if (!(await isOwner())) redirect("/");
  const { data } = await createAdminClient().from("house_ads").select("*").order("created_at", { ascending: false }).limit(200);
  const day = (iso: string | null, endExclusive = false) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (endExclusive) d.setTime(d.getTime() - 1);
    return todayISO(d);
  };
  const ads = (data ?? []).map((a) => ({ ...(a as HouseAd), starts_on: day(a.starts_at), ends_on: day(a.ends_at, true) }));
  return (
    <>
      <PageHeader title="Anuncios" subtitle="Solo los ven las cuentas del plan Gratis: uno por pantalla (Inicio, Pedidos y Redes), con la etiqueta «Anuncio»." />
      <div className="flex max-w-2xl flex-col gap-5">
        <section className="rounded-[22px] border border-border bg-surface p-4">
          <h2 className="mb-3 font-semibold">Nuevo anuncio</h2>
          <AdForm />
        </section>
        {ads.length > 0 && <ul className="ruled-soft">{ads.map((a) => <AdRow key={a.id} ad={a} />)}</ul>}
      </div>
    </>
  );
}
