import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BioView, themeClass } from "@/components/bio/bio-view";
import { ContactForm } from "@/components/bio/contact-form";
import { EmptyState } from "@/components/empty/empty-state";
import { loadPublicBio } from "@/lib/bio/service";
import { normalizeSlug } from "@/lib/bio/slug";
import { cn } from "@/lib/utils";

/** Página pública de link in bio (`/@usuario` reescribe aquí). Sin sesión. Gratis con la marca «Hecho con biburu»; sin ella con un plan de pago. */
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = normalizeSlug((await params).slug);
  const v = await loadPublicBio(slug);
  if (!v || !v.active) return { title: { absolute: "BiBuru" }, robots: { index: false } };
  const title = `${v.bio.displayName} (@${v.bio.slug})`;
  const description = v.bio.bio ?? `Enlaces, productos y contacto de ${v.bio.displayName}.`;
  return {
    title: { absolute: title }, description, alternates: { canonical: `/@${v.bio.slug}` },
    openGraph: { title, description, url: `/@${v.bio.slug}`, siteName: "BiBuru", locale: "es_ES", type: "profile" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function BioPublicPage({ params }: Props) {
  const slug = normalizeSlug((await params).slug);
  const v = await loadPublicBio(slug);
  if (!v) notFound();
  if (!v.active) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md items-center px-4">
        <EmptyState buru="sleep" title="Esta página no está" highlight="activa" titleAs="h1"
          text="Su dueña o dueño todavía no la ha activado. Vuelve a probar más tarde."
          primary={{ label: "Crea tu propia página", href: "/conoce" }} />
      </main>
    );
  }
  const { bio } = v;
  const click = (id: string) => `/api/bio/clic?s=${encodeURIComponent(bio.slug)}&l=${id}`;
  return (
    <main className={cn("min-h-dvh text-foreground", themeClass(bio.theme))}>
      <BioView
        bio={bio}
        hrefFor={(l) => (l.url ? click(l.id) : null)}
        productHrefFor={(l) => (l.url || bio.whatsapp ? click(l.id) : null)}
        kitHref={v.kitActive ? `/@${bio.slug}/kit` : null}
        branded={v.branded}
        contact={bio.showContact ? <ContactForm slug={bio.slug} name={bio.displayName} /> : null}
      />
    </main>
  );
}
