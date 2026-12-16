import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { StudioAdmin } from "@/components/studio/studio-admin";
import { SUPPORTED_STYLES } from "@/lib/ai-studio/catalog";
import { creditsPerUnit, packQuotes, unitCostEurMicro } from "@/lib/ai-studio/pricing";
import { studioConfigured } from "@/lib/ai-studio/provider";
import { globalCapCents, loadModels, loadSettings } from "@/lib/ai-studio/service";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Estudio IA · administración" };

/** Solo el dueño: modelos y precios del proveedor, ajustes del margen, beneficio por pack y gasto del mes. */
export default async function EstudioAdminPage() {
  if (!(await isOwner())) redirect("/estudio");
  const admin = createAdminClient();
  const [settings, models, { data: spent }, { count: done }] = await Promise.all([
    loadSettings(admin), loadModels(admin), admin.rpc("studio_month_cost"),
    admin.from("studio_generations").select("id", { count: "exact", head: true }).eq("status", "done"),
  ]);
  return (
    <>
      <PageHeader title="Estudio IA · administración" subtitle="Precios de fal.ai, créditos y margen por recarga." />
      <StudioAdmin
        configured={studioConfigured()}
        settings={settings}
        packs={packQuotes(settings)}
        monthCents={Math.round(Number(spent ?? 0) / 10_000)}
        capCents={globalCapCents()}
        doneCount={done ?? 0}
        models={models.map((m) => ({
          ...m, supported: SUPPORTED_STYLES.includes(m.style), unitEurMicro: unitCostEurMicro(m, settings), credits: creditsPerUnit(m, settings),
        }))}
      />
    </>
  );
}
