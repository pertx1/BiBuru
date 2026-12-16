import { UserRound } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty/empty-state";
import { OfertasHeader } from "@/components/marketplace/header";
import { OfferCard } from "@/components/marketplace/offer-card";
import { listBoard } from "@/lib/marketplace/service";
import { cn } from "@/lib/utils";

export const metadata = { title: "Marcas" };

type SP = { red?: string; tipo?: string; pago?: string; cumplo?: string };

/** Tablón de ofertas (ver es gratis; apuntarse es del plan Pro). Filtros en la URL. */
export default async function OfertasPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const filters = { red: sp.red, tipo: sp.tipo, pago: sp.pago, cumplo: sp.cumplo === "1" };
  const { offers, facts } = await listBoard(filters);
  const needsProfile = !facts.profile.exists || !facts.ageRange || Object.keys(facts.followers).length === 0;
  const chip = (key: keyof SP, value: string, label: string) => {
    const on = sp[key] === value;
    const next = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== key && typeof v === "string") as [string, string][]);
    if (!on) next.set(key, value);
    const qs = next.toString();
    return (
      <Link key={key + value} href={`/ofertas${qs ? `?${qs}` : ""}`} aria-pressed={on} scroll={false}
        className={cn("inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium md:min-h-9", on ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface")}>
        {label}
      </Link>
    );
  };
  const filtered = Object.values(sp).some(Boolean);
  return (
    <>
      <OfertasHeader active="tablon" />
      {needsProfile && (
        <Link href="/ofertas/ficha" className="press mb-4 flex items-center gap-3 rounded-[20px] border border-accent bg-surface p-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-fill text-accent"><UserRound className="size-5" strokeWidth={1.75} aria-hidden /></span>
          <span className="min-w-0"><span className="block font-semibold">Completa tu ficha de creador</span><span className="block text-sm text-muted">Tus nichos, tu zona y tus seguidores: así ves al momento si cumples cada oferta.</span></span>
        </Link>
      )}
      <div className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0" role="group" aria-label="Filtros">
        <div className="flex w-max gap-2">
          {chip("cumplo", "1", "Las que cumplo")}
          {chip("red", "instagram", "Instagram")}
          {chip("red", "tiktok", "TikTok")}
          {chip("red", "youtube", "YouTube")}
          {chip("tipo", "ugc", "UGC")}
          {chip("tipo", "post", "Publicación")}
          {chip("pago", "dinero", "Con pago")}
          {chip("pago", "producto", "Producto")}
        </div>
      </div>
      {offers.length === 0
        ? filtered
          ? <EmptyState size="inline" buru="think" title="Nada con estos" highlight="filtros" text="Quita alguno para ver más ofertas." primary={{ label: "Ver todas", href: "/ofertas" }} />
          : <EmptyState buru="breathe" title="Todavía no hay" highlight="ofertas" text="Cuando una marca publique una oferta, la verás aquí con lo que paga y si cumples los requisitos."
            primary={{ label: "Prepara tu ficha", href: "/ofertas/ficha" }} secondary={{ label: "¿Eres una marca?", href: "/ofertas/marca" }} />
        : (
          <ul className="flex flex-col gap-3">
            {offers.map((o) => <OfferCard key={o.id} o={{ ...o, brandName: o.brand?.name ?? "Marca" }} />)}
          </ul>
        )}
    </>
  );
}
