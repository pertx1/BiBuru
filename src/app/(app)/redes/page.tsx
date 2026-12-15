import { CreateTabs } from "@/components/layout/create-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { RedesView, type RedesSP } from "@/components/social/redes-view";
import { getFeatures } from "@/lib/features-server";

export const metadata = { title: "Redes" };

/** Todas las redes (con filtro por negocio): Bandeja, Contenido y Estadísticas. */
export default async function RedesPage({ searchParams }: { searchParams: Promise<RedesSP> }) {
  const [sp, features] = await Promise.all([searchParams, getFeatures()]);
  return (
    <>
      {/* Cuentas nuevas: es la pestaña «Crear». El dueño la ve como siempre. */}
      {features.simpleNav ? <PageHeader title="Crear" subtitle="Publica sin quemarte: planifica, programa y mira qué te funciona." /> : <PageHeader title="Redes" />}
      <CreateTabs active="redes" />
      <RedesView sp={sp} basePath="/redes" />
    </>
  );
}
