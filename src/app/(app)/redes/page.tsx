import { CreateTabs } from "@/components/layout/create-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { RedesView, redesView, type RedesSP } from "@/components/social/redes-view";
import { getFeatures } from "@/lib/features-server";
import { Suspense } from "react";
import { AdSlot } from "@/components/billing/ad-slot";

export const metadata = { title: "Redes" };

/** Todas las redes (con filtro por negocio): Contenido, Ideas, Colaboraciones y Estadísticas. */
export default async function RedesPage({ searchParams }: { searchParams: Promise<RedesSP> }) {
  const [sp, features] = await Promise.all([searchParams, getFeatures()]);
  return (
    <>
      {/* Cuentas nuevas: es la pestaña «Crear», con sus pestañas arriba. El dueño la ve como siempre (pestañas dentro). */}
      {features.simpleNav ? <PageHeader title="Crear" subtitle="Publica sin quemarte: ideas, colaboraciones y qué te funciona." /> : <PageHeader title="Redes" />}
      <CreateTabs active={redesView(sp)} />
      <RedesView sp={sp} basePath="/redes" hideTabs={features.simpleNav} />
      <Suspense fallback={null}><AdSlot placement="redes" className="mt-6" /></Suspense>
    </>
  );
}
