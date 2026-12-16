import { notFound } from "next/navigation";
import { EmptyState } from "@/components/empty/empty-state";
import { Applications } from "@/components/marketplace/applications";
import { OfertasHeader } from "@/components/marketplace/header";
import { OfferForm, type OfferInitial } from "@/components/marketplace/offer-form";
import { OfferStatusButtons } from "@/components/marketplace/offer-status";
import { getContext } from "@/lib/context";
import { NETWORKS, OFFER_STATUS_LABEL, type AppStatus, type Network, type OfferStatus } from "@/lib/marketplace/catalog";
import { payText, slotsText } from "@/lib/marketplace/format";
import { minFollowersOf } from "@/lib/marketplace/requirements";
import { offerApplications, parseApplicantProfile } from "@/lib/marketplace/service";
import { marketFeeCents, marketFeeLine } from "@/lib/marketplace/fee";
import { canCharge } from "@/lib/launch/server";
import { isOwner } from "@/lib/owner-server";
import { formatDecimal } from "@/lib/money";

export const metadata = { title: "Tu oferta" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Una oferta de mi marca: solicitudes (aceptar/rechazar), abrir/cerrar y editar (plegado). */
export default async function MiOfertaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ editar?: string; comision?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const { supabase, userId } = await getContext();
  const { data: o } = await supabase.from("brand_offers").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!o) notFound();
  const [apps, owner, charge] = await Promise.all([offerApplications(id), isOwner(), canCharge()]);
  const accepted = apps.filter((a) => a.status === "accepted" || a.status === "awaiting_payment").length;
  // Comisión de biburu al aceptar (solo ya lanzado; en prelanzamiento se acepta gratis; el dueño de la app no paga). Se enseña ANTES de aceptar.
  const fee = charge && !owner ? { cents: marketFeeCents(o.pay_cents), line: marketFeeLine(o.pay_cents) } : null;
  const initial: OfferInitial = {
    title: o.title, description: o.description, kind: o.kind as OfferInitial["kind"], networks: o.networks.filter((n): n is Network => (NETWORKS as readonly string[]).includes(n)),
    min_followers: minFollowersOf(o.min_followers as Record<string, unknown>), country: o.country ?? "", city: o.city ?? "", niches: o.niches, min_age: o.min_age,
    pay_type: o.pay_type as OfferInitial["pay_type"], pay: o.pay_cents ? formatDecimal(o.pay_cents) : "", product_note: o.product_note ?? "", slots: o.slots, deadline: o.deadline ?? "",
    status: o.status as OfferStatus,
  };
  return (
    <>
      <OfertasHeader active="marca" subtitle="Elige a quién aceptas. Le llegará un aviso." />
      <div className="flex max-w-xl flex-col gap-4">
        <section className="rounded-[20px] border border-border bg-surface p-4">
          <p className="text-sm text-muted">{OFFER_STATUS_LABEL[o.status as OfferStatus]} · {slotsText(o.slots, accepted)}</p>
          <h2 className="mt-1 font-display text-[1.5rem] leading-tight">{o.title}</h2>
          <p className="num mt-1 font-semibold">{payText(o)}</p>
          <OfferStatusButtons id={o.id} status={o.status as OfferStatus} />
        </section>
        {sp.comision === "ok" && <p role="status" className="rounded-2xl border border-border bg-surface px-4 py-3 text-[15px]">¡Gracias! En cuanto Stripe confirme el pago, la solicitud queda aceptada y le avisamos (suele tardar segundos).</p>}
        {sp.comision === "cancelada" && <p role="status" className="rounded-2xl border border-border bg-surface px-4 py-3 text-[15px]">No se ha cobrado nada. La solicitud sigue esperando el pago: puedes pagar cuando quieras o rechazarla.</p>}
        <h3 className="font-display text-xl">Solicitudes</h3>
        {apps.length === 0
          ? <EmptyState size="inline" buru="sleep" title="Aún no se ha apuntado" highlight="nadie" text={o.status === "open" ? "Cuando alguien se apunte, lo verás aquí con sus seguidores y su mensaje." : "Publica la oferta para que los creadores la vean."} />
          : <Applications fee={fee} items={apps.map((a) => ({
            id: a.id, status: a.status as AppStatus, message: a.message, createdAt: a.created_at, feeCents: a.fee_cents,
            profile: { ...parseApplicantProfile(a.profile), ...(a.links ? { bio: a.links.bio, kit: a.links.kit } : {}) },
          }))} />}
        <details className="rounded-[20px] border border-border bg-surface p-4" open={sp.editar === "1"}>
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Editar la oferta</summary>
          <div className="mt-3"><OfferForm initial={initial} id={o.id} /></div>
        </details>
      </div>
    </>
  );
}
