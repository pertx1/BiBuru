import { redirect } from "next/navigation";
import { OfertasHeader } from "@/components/marketplace/header";
import { EMPTY_OFFER, OfferForm } from "@/components/marketplace/offer-form";
import { getMyBrand } from "@/lib/marketplace/service";

export const metadata = { title: "Nueva oferta" };

export default async function NuevaOfertaPage() {
  if (!(await getMyBrand())) redirect("/ofertas/marca");
  return (
    <>
      <OfertasHeader active="marca" subtitle="Nueva oferta. Publicar es gratis." />
      <section className="max-w-xl rounded-[20px] border border-border bg-surface p-4"><OfferForm initial={EMPTY_OFFER} /></section>
    </>
  );
}
