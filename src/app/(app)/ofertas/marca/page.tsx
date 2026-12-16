import { Plus } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty/empty-state";
import { BrandForm } from "@/components/marketplace/brand-form";
import { OfertasHeader } from "@/components/marketplace/header";
import { BRAND_STATUS_LABEL, OFFER_STATUS_LABEL, type BrandStatus, type OfferStatus } from "@/lib/marketplace/catalog";
import { payText } from "@/lib/marketplace/format";
import { getMyBrand, myOffers } from "@/lib/marketplace/service";
import { cn } from "@/lib/utils";

export const metadata = { title: "Soy una marca" };

/** Lado marca: perfil (en revisión hasta que lo apruebe el dueño), ofertas y cuántas solicitudes esperan. Publicar es gratis. */
export default async function MarcaPage() {
  const brand = await getMyBrand();
  if (!brand) {
    return (
      <>
        <OfertasHeader active="marca" subtitle="Publica ofertas de publicidad o UGC y elige a los creadores que encajan." />
        <div className="flex max-w-xl flex-col gap-4">
          <EmptyState size="inline" buru="surprise" title="Encuentra creadores para tu" highlight="marca"
            text="Publicar ofertas es gratis. Revisamos cada marca antes de que sus ofertas salgan en el tablón, para que no haya spam." />
          <section className="rounded-[20px] border border-border bg-surface p-4">
            <BrandForm isNew initial={{ name: "", website: "", instagram: "", about: "", contact_email: "", country: "España", city: "" }} />
          </section>
        </div>
      </>
    );
  }
  const offers = await myOffers();
  const status = brand.status as BrandStatus;
  return (
    <>
      <OfertasHeader active="marca" subtitle="Tus ofertas y quién se ha apuntado." />
      <div className="flex max-w-xl flex-col gap-4">
        {status !== "approved" && (
          <section className={cn("rounded-[20px] border bg-surface p-4", status === "rejected" ? "border-[var(--color-error)]" : "border-accent")} role="status">
            <p className="font-semibold">{brand.name} · {BRAND_STATUS_LABEL[status]}</p>
            <p className="mt-1 text-sm text-muted">
              {status === "pending"
                ? "Estamos revisando tu marca. Puedes preparar ofertas ya: saldrán en el tablón en cuanto la aprobemos."
                : `No hemos podido aprobarla${brand.review_note ? `: ${brand.review_note}` : ""}. Corrige tus datos abajo y volverá a revisión.`}
            </p>
          </section>
        )}
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Tus ofertas</h2>
          <Link href="/ofertas/marca/nueva" className="key-primary press inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold"><Plus className="size-4" aria-hidden />Nueva oferta</Link>
        </div>
        {offers.length === 0
          ? <EmptyState size="inline" buru="breathe" title="Tu primera" highlight="oferta" text="Di qué necesitas, en qué redes, cuánto pagas y cuántas plazas hay." primary={{ label: "Crear oferta", href: "/ofertas/marca/nueva" }} />
          : (
            <ul className="flex flex-col gap-3">
              {offers.map((o) => (
                <li key={o.id}>
                  <Link href={`/ofertas/marca/${o.id}`} className="press flex items-center gap-3 rounded-[20px] border border-border bg-surface p-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{o.title}</p>
                      <p className="num text-sm text-muted">{payText(o)} · {OFFER_STATUS_LABEL[o.status as OfferStatus]} · {o.accepted}/{o.slots} plazas</p>
                    </div>
                    {o.pending > 0 && <span className="num inline-flex min-h-7 items-center rounded-full bg-accent px-2.5 text-xs font-semibold text-accent-foreground">{o.pending} {o.pending === 1 ? "nueva" : "nuevas"}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        <details className="rounded-[20px] border border-border bg-surface p-4" open={status === "rejected"}>
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Datos de la marca</summary>
          <div className="mt-3">
            <BrandForm isNew={false} initial={{
              name: brand.name, website: brand.website ?? "", instagram: brand.instagram ?? "", about: brand.about ?? "",
              contact_email: brand.contact_email ?? "", country: brand.country ?? "", city: brand.city ?? "",
            }} />
          </div>
        </details>
      </div>
    </>
  );
}
