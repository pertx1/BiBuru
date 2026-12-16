import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { isExternal, pickAd, type AdPlacement, type HouseAd } from "@/lib/billing/ads";
import { cn } from "@/lib/utils";
import { AdSense } from "./adsense";
import { canCharge } from "@/lib/launch/server";

/**
 * Anuncio del plan Gratis (pocos: uno por pantalla, nunca en formularios ni en la bienvenida). Lleva la etiqueta «Anuncio»
 * y «Quitar anuncios» → /planes. Primero los anuncios propios del dueño (`house_ads`); si no hay y está puesta
 * `NEXT_PUBLIC_ADSENSE_CLIENT`, AdSense (solo ya lanzado: en prelanzamiento, solo los propios, p. ej. la cuenta atrás).
 * Si no hay nada que enseñar, no ocupa sitio. Nunca rompe la pantalla.
 */
export async function AdSlot({ placement, className }: { placement: AdPlacement; className?: string }) {
  const ent = await getEntitlements().catch(() => null);
  if (!ent?.showAds) return null;
  const [ad, live] = await Promise.all([loadAd(placement), canCharge()]);
  const adsense = live ? process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() : undefined;
  if (!ad && !adsense) return null;
  return (
    <aside aria-label="Anuncio" className={cn("flex flex-col gap-2 rounded-[22px] border border-border bg-surface p-4", className)}>
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span className="rounded-full border border-border px-2 py-0.5 font-medium">Anuncio</span>
        <Link href="/planes?f=noAds" className="inline-flex min-h-11 items-center px-1 font-medium underline-offset-2 hover:underline md:min-h-8">Quitar anuncios</Link>
      </div>
      {ad ? <HouseAdBody ad={ad} /> : <AdSense client={adsense!} slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT?.trim() || undefined} />}
    </aside>
  );
}

/** Un anuncio vigente de esta pantalla, al azar por peso (RLS ya deja ver solo los activos y en fecha). */
async function loadAd(placement: AdPlacement): Promise<HouseAd | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("house_ads").select("id, title, body, image_url, link_url, cta, placements, weight, starts_at, ends_at, active").contains("placements", [placement]).limit(50);
    return pickAd((data ?? []) as HouseAd[], placement, new Date(), Math.random());
  } catch (e) {
    console.error("[anuncios]", e instanceof Error ? e.message : e);
    return null;
  }
}

function HouseAdBody({ ad }: { ad: HouseAd }) {
  const ext = isExternal(ad.link_url);
  const inner = (
    <>
      {ad.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ad.image_url} alt="" width={96} height={96} loading="lazy" className="size-16 shrink-0 rounded-2xl object-cover" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{ad.title}</span>
        {ad.body && <span className="mt-0.5 block text-sm text-muted">{ad.body}</span>}
        <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-text)]">{ad.cta || "Ver más"}{ext && <ArrowUpRight className="size-4" aria-hidden />}</span>
      </span>
    </>
  );
  const cls = "press flex items-center gap-3 rounded-2xl";
  return ext
    ? <a href={ad.link_url} target="_blank" rel="sponsored noopener noreferrer" className={cls}>{inner}</a>
    : <Link href={ad.link_url} className={cls}>{inner}</Link>;
}
