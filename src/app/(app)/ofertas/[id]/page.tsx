import { CircleCheck, CircleDashed } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Paywall } from "@/components/billing/paywall";
import { OfertasHeader } from "@/components/marketplace/header";
import { ApplyForm, WithdrawButton } from "@/components/marketplace/apply-form";
import { StatusPill } from "@/components/marketplace/offer-card";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { getContext } from "@/lib/context";
import { NETWORK_LABEL, OFFER_KIND_HINT, OFFER_KIND_LABEL, type AppStatus, type Network, type OfferKind } from "@/lib/marketplace/catalog";
import { deadlineText, payText, slotsText } from "@/lib/marketplace/format";
import { checkRequirements, formatFollowers, minFollowersOf } from "@/lib/marketplace/requirements";
import { getCreatorFacts, getOffer } from "@/lib/marketplace/service";

export const metadata = { title: "Oferta" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Una oferta: qué pide, qué paga, si cumples y apuntarte (Pro) o el estado de tu solicitud. */
export default async function OfferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [offer, facts, ent, { supabase, userId }] = await Promise.all([getOffer(id), getCreatorFacts(), getEntitlements(), getContext()]);
  if (!offer) notFound();
  const mine = offer.user_id === userId;
  const [{ data: app }, { data: counts }] = await Promise.all([
    supabase.from("brand_offer_applications").select("id, status, message").eq("offer_id", id).eq("user_id", userId).maybeSingle(),
    supabase.rpc("marketplace_offer_counts", { p_offers: [id] }),
  ]);
  const accepted = counts?.[0]?.accepted ?? 0;
  const check = checkRequirements({ ...offer, min_followers: offer.min_followers as Record<string, unknown> }, facts);
  const mins = minFollowersOf(offer.min_followers as Record<string, unknown>);
  const reqs = [
    `${offer.networks.map((n) => `${NETWORK_LABEL[n as Network] ?? n}${mins[n as Network] ? ` (${formatFollowers(mins[n as Network]!)} seguidores)` : ""}`).join(" o ")}`,
    offer.country || offer.city ? [offer.city, offer.country].filter(Boolean).join(", ") : null,
    offer.niches.length ? `Nichos: ${offer.niches.join(", ")}` : null,
    `${offer.min_age} años o más`,
  ].filter(Boolean) as string[];
  const due = deadlineText(offer.deadline);
  const full = accepted >= offer.slots;
  return (
    <>
      <OfertasHeader active="tablon" />
      <article className="flex max-w-xl flex-col gap-4">
        <header>
          <p className="text-sm text-muted">{offer.brand?.name ?? "Marca"}{offer.brand?.website ? <> · <a href={offer.brand.website} target="_blank" rel="noopener nofollow" className="text-accent">web</a></> : null}{offer.brand?.instagram ? ` · @${offer.brand.instagram}` : ""}</p>
          <h2 className="mt-1 text-pretty font-display text-[1.75rem] leading-tight">{offer.title}</h2>
          <p className="num mt-2 text-xl font-semibold">{payText(offer)}</p>
          {offer.product_note && <p className="text-sm text-muted">Producto: {offer.product_note}</p>}
          <p className="mt-2 text-sm text-muted">{OFFER_KIND_LABEL[offer.kind as OfferKind]}: {OFFER_KIND_HINT[offer.kind as OfferKind]} · {slotsText(offer.slots, accepted)}{due ? ` · ${due}` : ""}</p>
        </header>
        <p className="whitespace-pre-line text-[16px] leading-relaxed">{offer.description}</p>
        <section className="rounded-[20px] border border-border bg-surface p-4" aria-labelledby="reqs">
          <h3 id="reqs" className="font-semibold">Requisitos</h3>
          <ul className="mt-2 flex flex-col gap-1.5 text-[15px]">{reqs.map((r) => <li key={r} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />{r}</li>)}</ul>
          {!mine && (check.ok
            ? <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-good"><CircleCheck className="size-4" strokeWidth={1.75} aria-hidden />Cumples los requisitos</p>
            : <div className="mt-3 flex items-start gap-1.5 text-sm text-muted"><CircleDashed className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              <span>Te falta: {check.missing.join(", ")}. <Link href="/ofertas/ficha" className="font-semibold text-accent">Completar mi ficha</Link></span></div>)}
        </section>
        {mine ? (
          <Link href={`/ofertas/marca/${offer.id}`} className="key-primary press inline-flex min-h-12 items-center justify-center rounded-full px-5 font-semibold">Ver solicitudes de esta oferta</Link>
        ) : app ? (
          <section className="flex flex-col gap-3 rounded-[20px] border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-3"><h3 className="font-semibold">Tu solicitud</h3><StatusPill status={app.status as AppStatus} /></div>
            <p className="whitespace-pre-line text-[15px] text-muted">{app.message}</p>
            {app.status === "accepted" && <p className="text-[15px]">¡Te han elegido! La marca te escribirá con los detalles. {offer.brand?.instagram ? `También puedes escribirle a @${offer.brand.instagram}.` : ""}</p>}
            {app.status === "pending" && <WithdrawButton appId={app.id} />}
          </section>
        ) : full ? (
          <p className="rounded-[20px] border border-border bg-surface p-4 text-[15px] text-muted">Esta oferta ya tiene todas sus plazas cubiertas.</p>
        ) : ent.can("marketplace") ? (
          <section className="rounded-[20px] border border-border bg-surface p-4"><ApplyForm offerId={offer.id} fits={check.ok} /></section>
        ) : (
          <Paywall feature="marketplace" />
        )}
      </article>
    </>
  );
}
