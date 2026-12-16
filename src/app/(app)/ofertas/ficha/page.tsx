import Link from "next/link";
import { CreatorForm } from "@/components/marketplace/creator-form";
import { OfertasHeader } from "@/components/marketplace/header";
import { AGE_RANGES } from "@/lib/onboarding/catalog";
import { getCreatorFacts, syncedFollowers } from "@/lib/marketplace/service";

export const metadata = { title: "Tu ficha de creador" };

/** Ficha del creador: lo que se compara con los requisitos de cada oferta. La edad vive en Ajustes › Sobre ti. */
export default async function FichaPage() {
  const [facts, synced] = await Promise.all([getCreatorFacts(), syncedFollowers()]);
  const age = AGE_RANGES.find((a) => a.id === facts.ageRange);
  return (
    <>
      <OfertasHeader active={null} subtitle="Tu ficha: así sabes al momento qué ofertas cumples." />
      <div className="flex max-w-xl flex-col gap-4">
        <section className="rounded-[20px] border border-border bg-surface p-4">
          <CreatorForm synced={synced} initial={{
            country: facts.profile.country ?? "", city: facts.profile.city ?? "", niches: facts.profile.niches,
            declared: facts.profile.declared, about: facts.profile.about ?? "",
          }} />
        </section>
        <Link href="/ajustes#cuenta" className="press flex min-h-12 items-center justify-between rounded-[20px] border border-border bg-surface px-4 text-[15px]">
          <span>Edad</span><span className="text-muted">{age && age.id !== "undisclosed" ? age.label : "Sin decir"} · Cambiar</span>
        </Link>
      </div>
    </>
  );
}
