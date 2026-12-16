import { headers } from "next/headers";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty/empty-state";
import { AffiliateAdminRow, AffiliateApply, CopyLink, type AdminAffiliate } from "@/components/billing/affiliates";
import { getContext } from "@/lib/context";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { commissionTotals, formatBp } from "@/lib/billing/commission";
import { referralLink, suggestCode } from "@/lib/billing/affiliate-code";
import { euros } from "@/lib/billing/pricing";
import { AFFILIATE_COMMISSION_BP, AFFILIATE_COMMISSION_MONTHS, AFFILIATE_FREE_DAYS } from "@/lib/billing/plans";

export const metadata = { title: "Afiliados" };

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[22px] border border-border bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-[1.75rem] leading-none tabular-nums">{value}</p>
    </div>
  );
}

/** Lista de afiliados para el dueño (clave de servicio, solo tras comprobar que es el dueño). Solo códigos y cifras: sin correos. */
async function ownerList(): Promise<AdminAffiliate[]> {
  const admin = createAdminClient();
  const [{ data: affs }, { data: refs }, { data: coms }] = await Promise.all([
    admin.from("affiliates").select("id, code, status, percent_bp, payout_note, created_at").order("created_at", { ascending: false }).limit(500),
    admin.from("referrals").select("affiliate_id").limit(10_000),
    admin.from("affiliate_commissions").select("affiliate_id, referral_id, status, commission_cents").limit(20_000),
  ]);
  return (affs ?? []).map((a) => {
    const mine = (coms ?? []).filter((c) => c.affiliate_id === a.id);
    const t = commissionTotals(mine);
    return {
      ...a, referrals: (refs ?? []).filter((r) => r.affiliate_id === a.id).length,
      paying: new Set(mine.filter((c) => c.status !== "void").map((c) => c.referral_id)).size,
      pendingCents: t.pending, paidCents: t.paid,
    };
  });
}

/** Afiliados: tu enlace, registros, de pago y comisiones; «Hazte afiliado»; y, para el dueño, la gestión de todos. */
export default async function AfiliadosPage() {
  const [{ supabase, displayName, email }, owner, h] = await Promise.all([getContext(), isOwner(), headers()]);
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "bi-buru.vercel.app"}`;
  const { data: me } = await supabase.from("affiliates").select("id, code, status, percent_bp, payout_note").maybeSingle();
  const [{ data: refs }, { data: coms }] = me
    ? await Promise.all([
        supabase.from("referrals").select("id").eq("affiliate_id", me.id),
        supabase.from("affiliate_commissions").select("referral_id, status, commission_cents").eq("affiliate_id", me.id),
      ])
    : [{ data: [] }, { data: [] }];
  const totals = commissionTotals(coms ?? []);
  const paying = new Set((coms ?? []).filter((c) => c.status !== "void").map((c) => c.referral_id)).size;
  const all = owner ? await ownerList().catch((e) => { console.error("[afiliados]", e instanceof Error ? e.message : e); return null; }) : null;
  const pct = formatBp(me?.percent_bp ?? AFFILIATE_COMMISSION_BP);

  return (
    <>
      <PageHeader title="Afiliados" subtitle={`Invita con tu enlace: tienen ${AFFILIATE_FREE_DAYS} días de Max gratis y tú te llevas el ${pct} de lo que paguen durante ${AFFILIATE_COMMISSION_MONTHS} meses.`} />
      <div className="flex max-w-2xl flex-col gap-5">
        {!me && (
          <section className="rounded-[22px] border border-border bg-surface p-4">
            <EmptyState size="inline" side title="Gana con tu" highlight="enlace" text="Pide tu código. Cuando lo aprobemos, cada persona que se registre con él cuenta para ti." />
            <div className="mt-4"><AffiliateApply suggested={suggestCode(displayName?.trim() || email || "")} /></div>
          </section>
        )}
        {me && me.status !== "approved" && (
          <section className="rounded-[22px] border border-border bg-surface p-4">
            <p className="font-semibold">{me.status === "pending" ? "Solicitud enviada" : me.status === "paused" ? "Tu enlace está en pausa" : "Solicitud no aprobada"}</p>
            <p className="mt-1 text-[15px] text-muted">
              {me.status === "pending" ? `Tu código /r/${me.code} está pendiente de aprobar. Puedes cambiarlo mientras tanto.` : me.status === "paused" ? "Ahora mismo tu enlace no suma registros nuevos." : "Puedes pedir otro código y lo volvemos a mirar."}
            </p>
            <div className="mt-4"><AffiliateApply suggested={me.code} current={{ code: me.code, note: me.payout_note, locked: me.status === "paused" }} /></div>
          </section>
        )}
        {me?.status === "approved" && (
          <>
            <section className="rounded-[22px] border border-border bg-surface p-4">
              <h2 className="mb-3 font-semibold">Tu enlace</h2>
              <CopyLink url={referralLink(origin, me.code)} />
            </section>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Registros" value={String(refs?.length ?? 0)} />
              <Stat label="De pago" value={String(paying)} />
              <Stat label="Comisiones pendientes" value={euros(totals.pending)} />
              <Stat label="Pagadas" value={euros(totals.paid)} />
            </div>
            <p className="text-sm text-muted">Las comisiones se pagan a mano (Bizum o transferencia). Si alguien pide la devolución de un pago, su comisión se anula.</p>
            <section className="rounded-[22px] border border-border bg-surface p-4">
              <h2 className="mb-3 font-semibold">Cómo cobras</h2>
              <AffiliateApply suggested={me.code} current={{ code: me.code, note: me.payout_note, locked: true }} />
            </section>
          </>
        )}

        {all && (
          <section id="gestion" className="scroll-mt-20">
            <h2 className="mt-4 font-display text-2xl">Gestión (solo tú)</h2>
            {all.length === 0
              ? <p className="mt-2 text-[15px] text-muted">Aún no hay solicitudes.</p>
              : <ul className="ruled-soft mt-2">{all.map((a) => <AffiliateAdminRow key={a.id} a={a} />)}</ul>}
          </section>
        )}
      </div>
    </>
  );
}
