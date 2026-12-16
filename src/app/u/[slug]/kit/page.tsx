/* eslint-disable @next/next/no-img-element -- foto de perfil de un dominio externo */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KitCard } from "@/components/bio/bio-view";
import { PrintButton } from "@/components/bio/print-button";
import { EmptyState } from "@/components/empty/empty-state";
import { loadPublicBio } from "@/lib/bio/service";
import { normalizeSlug } from "@/lib/bio/slug";

/** Media kit para compartir o descargar (`/@usuario/kit`). Función de pago de su dueña (mediaKit, Pro). Se imprime como PDF. */
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await loadPublicBio(normalizeSlug((await params).slug));
  if (!v?.kitActive) return { title: { absolute: "BiBuru" }, robots: { index: false } };
  const title = `Media kit de ${v.bio.displayName} (@${v.bio.slug})`;
  return { title: { absolute: title }, description: v.bio.bio ?? undefined, openGraph: { title, url: `/@${v.bio.slug}/kit`, siteName: "BiBuru", locale: "es_ES" }, robots: { index: false } };
}

export default async function KitPage({ params }: Props) {
  const v = await loadPublicBio(normalizeSlug((await params).slug));
  if (!v) notFound();
  if (!v.kitActive || !v.bio.kit) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md items-center px-4">
        <EmptyState buru="sleep" title="Este media kit no está" highlight="activo" titleAs="h1" text="Su dueña o dueño todavía no lo ha activado."
          primary={v.active ? { label: `Ver la página de @${v.bio.slug}`, href: `/@${v.bio.slug}` } : { label: "Conoce BiBuru", href: "/conoce" }} />
      </main>
    );
  }
  const { bio } = v;
  const kit = bio.kit!; // comprobado arriba (kitActive exige media kit)
  const updated = bio.updatedAt ? new Date(bio.updatedAt).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" }) : null;
  return (
    <main className="bio-kit-print mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-5 px-4 py-10 text-foreground">
      <header className="flex items-center gap-4">
        {bio.avatarUrl
          ? <img src={bio.avatarUrl} alt="" width={72} height={72} className="size-[72px] rounded-full object-cover" />
          : <span className="key-primary flex size-[72px] items-center justify-center rounded-full font-display text-3xl" aria-hidden>{bio.displayName.charAt(0).toUpperCase()}</span>}
        <div className="min-w-0">
          <p className="text-sm text-muted">Media kit</p>
          <h1 className="font-display text-[2rem] leading-tight">{bio.displayName}</h1>
          <p className="text-muted">@{bio.slug}</p>
        </div>
      </header>
      {bio.bio && <p className="text-pretty text-[17px]">{bio.bio}</p>}
      <KitCard kit={kit} href={null} full />
      <p className="text-xs text-muted">Datos de las cuentas conectadas a BiBuru{updated ? ` · actualizado el ${updated}` : ""}. Los marcados como «Dato que indica la creadora» no vienen de una cuenta conectada.</p>
      <div className="bio-noprint flex flex-col gap-2.5 sm:flex-row">
        {bio.showContact && <a href={`/@${bio.slug}#contacto`} className="key-primary press inline-flex min-h-12 flex-1 items-center justify-center rounded-full px-5 font-semibold">Proponer una colaboración</a>}
        <PrintButton />
      </div>
    </main>
  );
}
