import { PageHeader } from "@/components/layout/page-header";
import { SavingsView } from "@/components/savings/savings-view";
import { getContext } from "@/lib/context";
import { listBusinesses } from "@/lib/data";
import { nowLocal } from "@/lib/dates";
import { loadSavings, monthSuggestion } from "@/lib/savings/service";

export const metadata = { title: "Ahorro" };

/** Ahorro personal: caja, huchas y lo disponible para gastar. No cuenta en ninguna cifra de los negocios. */
export default async function AhorroPage({ searchParams }: { searchParams: Promise<{ apartar?: string }> }) {
  const sp = await searchParams;
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const today = nowLocal(new Date(), timezone).date;
  const c = { db: supabase, workspaceId, userId, today };
  const [data, businesses, month] = await Promise.all([loadSavings(c), listBusinesses(), monthSuggestion(c)]);
  // Desde el aviso de fin de mes: ?apartar=<céntimos> abre «Apartar» con la cifra sugerida.
  const apartar = /^\d{1,10}$/.test(sp.apartar ?? "") ? Number(sp.apartar) : null;
  return (
    <>
      <PageHeader title="Ahorro" subtitle="Tu dinero personal y tus huchas. No cuenta en las cifras de los negocios." />
      <SavingsView data={data} today={today} businesses={businesses.filter((b) => !b.is_general).map((b) => ({ id: b.id, name: b.name }))}
        month={{ label: new Date(`${today}T12:00:00Z`).toLocaleDateString("es-ES", { month: "long", timeZone: "UTC" }), profit: month.profit, suggested: month.suggested }} openApartar={apartar} />
    </>
  );
}
