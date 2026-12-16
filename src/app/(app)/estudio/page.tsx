import Link from "next/link";
import { after } from "next/server";
import { Settings2 } from "lucide-react";
import { EmptyState } from "@/components/empty/empty-state";
import { CreateTabs } from "@/components/layout/create-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { StudioView } from "@/components/studio/studio-view";
import { loadStudioPage } from "@/lib/ai-studio/data";
import { pollPending } from "@/lib/ai-studio/service";
import { getContext } from "@/lib/context";
import { getFeatures } from "@/lib/features-server";
import { getLaunch } from "@/lib/launch/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Estudio IA" };

/**
 * Estudio IA: imágenes y vídeos con IA pagados con créditos de recarga. Cuentas normales: pestaña dentro de Crear;
 * el dueño lo abre desde «Más» (su barra no cambia) y ve el enlace a la administración de modelos y precios.
 */
export default async function EstudioPage({ searchParams }: { searchParams: Promise<{ recarga?: string }> }) {
  const sp = await searchParams;
  const [features, data, launch, { userId }] = await Promise.all([getFeatures(), loadStudioPage(), getLaunch(), getContext()]);
  // Al abrir: recoge lo que estuviera en marcha (además del cron cada 5 min y del refresco de la galería).
  if (data.configured && data.generations.some((g) => g.status === "queued" || g.status === "running")) {
    after(async () => { try { await pollPending(createAdminClient(), { userId, limit: 5 }); } catch { /* el cron lo recoge */ } });
  }
  const header = features.simpleNav
    ? <PageHeader title="Crear" subtitle="Imágenes y vídeos con IA para tus publicaciones. Pagas solo lo que generas." />
    : <PageHeader title="Estudio IA" subtitle="Imágenes y vídeos con IA, con créditos de recarga." />;
  return (
    <>
      {header}
      <CreateTabs active="estudio" />
      {features.owner && (
        <Link href="/estudio/admin" className="press mb-4 inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-border bg-surface px-4 text-sm font-medium md:min-h-9">
          <Settings2 className="size-4" strokeWidth={1.75} aria-hidden /> Modelos, precios y margen
        </Link>
      )}
      {!data.configured ? (
        <EmptyState title="Imágenes y vídeos con IA," highlight="muy pronto" buru="think"
          text="Estamos preparando el Estudio: modelos potentes a buen precio, pagando solo lo que generas con créditos de recarga." />
      ) : (
        <StudioView data={data} phase={launch.phase} recarga={sp.recarga === "ok" ? "ok" : sp.recarga === "cancelada" ? "cancelada" : null} />
      )}
    </>
  );
}
