import { headers } from "next/headers";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty/empty-state";
import { AffiliateAdminRow, AffiliateApply, CopyLink, PayoutChoice, type AdminAffiliate } from "@/components/billing/affiliates";
import { getContext } from "@/lib/context";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { commissionTotals, formatBp } from "@/lib/billing/commission";
import { REF_COOKIE_DAYS, referralLink, suggestCode } from "@/lib/billing/affiliate-code";
import { euros } from "@/lib/billing/pricing";
import { formatDate, todayISO } from "@/lib/dates";
import { commissionStatusLabel, connectEnabled } from "@/lib/affiliates/rules";
import { AFFILIATE_COMMISSION_BP, AFFILIATE_COMMISSION_MONTHS, AFFILIATE_CONNECT_MIN_CENTS, AFFILIATE_FREE_DAYS, AFFILIATE_HOLD_DAYS } from "@/lib/billing/plans";
import { refreshConnectStatus } from "./actions";
import { cn } from "@/lib/utils";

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
    admin.from("affiliates").select("id, code, status, percent_bp, payout_method, created_at").order("created_at", { ascending: false }).limit(500),
    admin.from("referrals").select("affiliate_id").limit(10_000),
    admin.from("affiliate_commissions").select("affiliate_id, referral_id, status, commission_cents").limit(20_000),
  ]);
  return (affs ?? []).map((a) => {
    const mine = (coms ?? []).filter((c) => c.affiliate_id === a.id);
    const t = commissionTotals(mine);
    return {
      ...a, referrals: (refs ?? []).filter((r) => r.affiliate_id === a.id).length,
      paying: new Set(mine.filter((c) => c.status !== "void").map((c) => c.referral_id)).size,
      pendingCents: t.pending, availableCents: t.available, paidCents: t.paid,
    };
  });
}

const TONE: Record<string, string> = { pending: "text-muted", available: "text-[var(--accent-text)]", applied: "text-good", paid: "text-good", void: "text-muted line-through" };

type SP = Promise<{ connect?: string }>;

/** Afiliados: activar tu enlace al instante, tus registros y comisiones con su estado, cómo cobras y, para el dueño, la gestión. */
export default async function AfiliadosPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  if (sp.connect === "vuelta") await refreshConnectStatus();
  const [{ supabase, displayName, email }, owner, h] = await Promise.all([getContext(), isOwner(), headers()]);
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "bi-buru.vercel.app"}`;
  const { data: me } = await supabase.from("affiliates").select("id, code, status, percent_bp, payout_method, connect_account_id, connect_ready").maybeSingle();
  const [{ data: refs }, { data: coms }] = me
    ? await Promise.all([
        supabase.from("referrals").select("id").eq("affiliate_id", me.id),
        supabase.from("affiliate_commissions").select("id, referral_id, status, commission_cents, paid_on, available_at, void_reason").eq("affiliate_id", me.id).order("paid_on", { ascending: false }).limit(100),
      ])
    : [{ data: [] }, { data: [] }];
  const totals = commissionTotals(coms ?? []);
  const paying = new Set((coms ?? []).filter((c) => c.status !== "void").map((c) => c.referral_id)).size;
  const all = owner ? await ownerList().catch((e) => { console.error("[afiliados]", e instanceof Error ? e.message : e); return null; }) : null;
  const pct = formatBp(me?.percent_bp ?? AFFILIATE_COMMISSION_BP);
  const connect = connectEnabled(process.env);

  return (
    <>
      <PageHeader title="Afiliados" subtitle={`Invita con tu enlace: tienen ${AFFILIATE_FREE_DAYS} días de Max gratis y tú te llevas el ${pct} de lo que paguen durante ${AFFILIATE_COMMISSION_MONTHS} meses.`} />
      <div className="flex max-w-2xl flex-col gap-5">
        {!me && (
          <section className="rounded-[22px] border border-border bg-surface p-4">
            <EmptyState size="inline" side title="Gana con tu" highlight="enlace" text="Elige tu código y tu enlace funciona al momento. Cada persona que se registre con él cuenta para ti." />
            <div className="mt-4"><AffiliateApply suggested={suggestCode(displayName?.trim() || email || "")} /></div>
          </section>
        )}
        {me && me.status !== "approved" && (
          <section className="rounded-[22px] border border-border bg-surface p-4">
            <p className="font-semibold">Tu enlace está en pausa</p>
            <p className="mt-1 text-[15px] text-muted">Ahora mismo /r/{me.code} no suma registros ni comisiones nuevas. Lo que ya tienes sigue siendo tuyo.</p>
          </section>
        )}
        {me && (
          <>
            {me.status === "approved" && (
              <section className="rounded-[22px] border border-border bg-surface p-4">
                <h2 className="mb-3 font-semibold">Tu enlace</h2>
                <CopyLink url={referralLink(origin, me.code)} />
              </section>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Registros" value={String(refs?.length ?? 0)} />
              <Stat label="De pago" value={String(paying)} />
              <Stat label="Pendiente" value={euros(totals.pending)} />
              <Stat label="Disponible" value={euros(totals.available)} />
            </div>
            {totals.paid > 0 && <p className="text-[15px]">Ya recibido: <span className="font-semibold tabular-nums">{euros(totals.paid)}</span>{totals.applied > 0 && totals.transferred > 0 ? ` (${euros(totals.applied)} como saldo y ${euros(totals.transferred)} en tu banco)` : totals.transferred > 0 ? " en tu banco" : " como saldo a tu favor"}.</p>}

            <section className="rounded-[22px] border border-border bg-surface p-4" aria-label="Comisiones">
              <h2 className="mb-2 font-semibold">Comisiones</h2>
              {(coms ?? []).length === 0
                ? <p className="text-[15px] text-muted">Aún ninguna. Llegan solas cuando alguien que trajiste paga su plan.</p>
                : (
                  <ul className="flex flex-col divide-y divide-border text-[15px]">
                    {(coms ?? []).map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                        <span className="min-w-0">
                          <span className="block">{formatDate(todayISO(new Date(c.paid_on), "Europe/Madrid"))}</span>
                          <span className={cn("block text-sm", TONE[c.status] ?? "text-muted")}>{commissionStatusLabel(c)}</span>
                        </span>
                        <span className={cn("shrink-0 font-semibold tabular-nums", c.status === "void" && "text-muted line-through")}>{euros(c.commission_cents)}</span>
                      </li>
                    ))}
                  </ul>
                )}
            </section>

            <section className="rounded-[22px] border border-border bg-surface p-4">
              <h2 className="mb-3 font-semibold">Cómo cobras</h2>
              <PayoutChoice method={connect ? me.payout_method : "credit"} connectEnabled={connect} connectAccount={!!me.connect_account_id} connectReady={me.connect_ready} />
            </section>

            <section className="rounded-[22px] border border-border bg-surface p-4 text-[15px]" aria-label="Condiciones">
              <h2 className="mb-2 font-semibold">Condiciones</h2>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-muted">
                <li>Te llevas el {pct} de cada pago de quien se registre con tu enlace (en los {REF_COOKIE_DAYS} días siguientes a abrirlo), durante sus primeros {AFFILIATE_COMMISSION_MONTHS} meses de pago.</li>
                <li>Cada comisión queda pendiente {AFFILIATE_HOLD_DAYS} días por si hay devolución; después pasa sola a disponible.</li>
                <li>Lo disponible se aplica solo como saldo a tu favor en tu suscripción de biburu{connect ? `, o, si lo eliges, te lo transferimos una vez al mes desde ${euros(AFFILIATE_CONNECT_MIN_CENTS)}` : ""}. No hay que pedir nada.</li>
                <li>Si alguien pide la devolución o hay un contracargo, su comisión se anula. Registrarte a ti mismo (otra cuenta, el mismo correo o la misma tarjeta) no cuenta.</li>
                <li>Solo hay comisiones cuando hay pagos de verdad: antes del lanzamiento ya puedes compartir tu enlace y los registros cuentan.</li>
              </ul>
            </section>
          </>
        )}

        {all && (
          <section id="gestion" className="scroll-mt-20">
            <h2 className="mt-4 font-display text-2xl">Gestión (solo tú)</h2>
            <p className="mt-1 text-sm text-muted">Altas, comisiones y abonos van solos. Aquí solo puedes pausar a alguien o cambiarle el %.</p>
            {all.length === 0
              ? <p className="mt-2 text-[15px] text-muted">Aún no hay afiliados.</p>
              : <ul className="ruled-soft mt-2">{all.map((a) => <AffiliateAdminRow key={a.id} a={a} />)}</ul>}
          </section>
        )}
      </div>
    </>
  );
}
