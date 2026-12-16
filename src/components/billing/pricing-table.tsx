"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import { startCheckout } from "@/app/(app)/planes/actions";
import { euros, founderCents, planBullets, priceCents, yearSavingCents } from "@/lib/billing/pricing";
import { DEFAULT_INTERVAL, PLANS, FOUNDER, type BillingInterval, type PlanId } from "@/lib/billing/plans";
import { trialButton, trialTerms } from "@/lib/billing/trial";
import { cn } from "@/lib/utils";

type Paid = Exclude<PlanId, "free">;
export type CheckoutAvailability = Record<`${Paid}_${BillingInterval}`, boolean>;

/**
 * Tabla de los 4 planes con selector Mensual / Anual. Max destacado («El más elegido», solo diseño) y Pro al lado,
 * casi igual de caro y con mucho menos (señuelo). En móvil Max va primero.
 * - `mode="app"`: cada plan de pago abre Stripe Checkout; sin claves, «Muy pronto».
 * - `mode="public"` (/precios): todo lleva a crear la cuenta.
 * - `soon`: prelanzamiento (no se puede pagar aún): los planes de pago enseñan «Disponible el dd/mm/aaaa» en vez del botón.
 * - `trial`: prueba con tarjeta que se ofrece al elegir un plan de pago (días y día del primer cobro, calculados en el
 *   servidor). Bajo el botón va SIEMPRE el texto de transparencia: cuánto, cuándo y cómo no pagar.
 */
export function PricingTable({ mode, current = null, checkout, founder, trial = null, soon = null }: {
  mode: "app" | "public"; current?: PlanId | null; checkout: CheckoutAvailability; founder: { seatsLeft: number } | null;
  trial?: { days: number; chargeDay: string } | null; soon?: string | null;
}) {
  const [interval, setInterval] = useState<BillingInterval>(DEFAULT_INTERVAL);
  const [busy, setBusy] = useState<Paid | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const maxSaving = yearSavingCents("max");
  // Fundador: solo con pago anual (y si quedan plazas).
  const founderOn = !!founder && founder.seatsLeft > 0 && interval === FOUNDER.interval;

  const buy = (plan: Paid) => {
    setError(null);
    setBusy(plan);
    start(async () => {
      const r = await startCheckout({ plan, interval });
      // Si todo va bien, la acción redirige a Stripe y no vuelve aquí.
      if (r && !r.ok) setError(r.error);
      setBusy(null);
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-2">
        <div role="radiogroup" aria-label="Forma de pago" className="inline-flex rounded-full border border-border bg-surface p-1">
          {(["month", "year"] as const).map((i) => (
            <button key={i} type="button" role="radio" aria-checked={interval === i} onClick={() => setInterval(i)}
              className={cn("press min-h-11 rounded-full px-5 text-[15px] font-semibold", interval === i ? "key-primary" : "text-muted")}>
              {i === "month" ? "Mensual" : "Anual"}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">{interval === "year" ? `Con el anual ahorras hasta ${euros(maxSaving)} al año.` : "Cancela cuando quieras, sin permanencia."}</p>
      </div>

      {founderOn && (
        <section className="rounded-[22px] border border-accent bg-surface p-4 text-center" aria-label="Oferta Fundador">
          <p className="font-display text-xl">Oferta Fundador: −{FOUNDER.percentOff} % el primer año</p>
          <p className="mt-1 text-[15px] text-muted">Con pago anual. Quedan <span className="font-semibold text-foreground tabular-nums">{founder!.seatsLeft}</span> de {FOUNDER.seats} plazas; se aplica sola al pagar.</p>
        </section>
      )}

      {error && <p role="alert" className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm">{error}</p>}

      <ul className="grid gap-3 md:grid-cols-4 md:items-stretch">
        {(["free", "basico", "pro", "max"] as const).map((id) => {
          const p = PLANS[id];
          const paid = id !== "free";
          const cents = priceCents(id, interval);
          const saving = interval === "year" ? yearSavingCents(id) : 0;
          const isCurrent = current === id;
          const can = paid && checkout[`${id}_${interval}` as const];
          const order = { max: "order-1", pro: "order-2", basico: "order-3", free: "order-4" }[id];
          const firstCents = paid && founderOn ? founderCents(cents) : cents;
          const terms = paid && trial && (mode === "public" ? Object.values(checkout).some(Boolean) : can)
            ? trialTerms({ days: trial.days, priceCents: firstCents, interval, chargeDay: trial.chargeDay }) : null;
          return (
            <li key={id} className={cn("relative flex flex-col rounded-[22px] border bg-surface p-5 md:order-none", order,
              p.highlight ? "border-accent ring-2 ring-accent/60" : "border-border")}>
              {p.highlight && <span className="key-primary absolute -top-3 left-5 rounded-full px-3 py-1 text-xs font-semibold">El más elegido</span>}
              <h3 className="font-display text-2xl">{p.name}</h3>
              <p className="text-sm text-muted">{p.tagline}</p>
              <p className="mt-4 flex items-baseline gap-1.5">
                <span className="font-display text-[2.25rem] leading-none tabular-nums">{paid ? euros(cents) : "0 €"}</span>
                <span className="text-sm text-muted">{paid ? (interval === "year" ? "al año" : "al mes") : "siempre"}</span>
              </p>
              <p className="mt-1 min-h-5 text-sm">
                {paid && founderOn
                  ? <span className="font-semibold text-[var(--accent-text)]">Fundador: {euros(founderCents(cents))} el primer año</span>
                  : saving > 0 ? <span className="font-semibold text-good">Ahorras {euros(saving)} al año</span> : null}
              </p>
              <ul className="mt-4 flex flex-1 flex-col gap-2 text-[15px]">
                {planBullets(id).map((b) => (
                  <li key={b} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden /><span>{b}</span></li>
                ))}
              </ul>
              <div className="mt-5">
                {isCurrent ? (
                  <span className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-border px-4 text-[15px] font-semibold text-muted">Tu plan</span>
                ) : paid && soon ? (
                  <span className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-border px-4 text-[15px] font-semibold text-muted" aria-disabled>{soon}</span>
                ) : mode === "public" ? (
                  <Link href="/login?modo=crear" className={cn("press inline-flex min-h-11 w-full items-center justify-center rounded-full px-4 text-[15px] font-semibold", p.highlight ? "key-primary" : "border border-border bg-surface")}>
                    {paid ? (terms && trial ? trialButton(trial.days) : `Empezar con ${p.name}`) : "Crear cuenta gratis"}
                  </Link>
                ) : !paid ? null : can ? (
                  <button type="button" onClick={() => buy(id)} disabled={busy !== null}
                    className={cn("press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 text-[15px] font-semibold disabled:opacity-60", p.highlight ? "key-primary" : "border border-border bg-surface")}>
                    {busy === id && <Loader2 className="size-4 animate-spin" aria-hidden />}{terms && trial ? trialButton(trial.days) : `Elegir ${p.name}`}
                  </button>
                ) : (
                  <span className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-border px-4 text-[15px] font-semibold text-muted opacity-80" aria-disabled>Muy pronto</span>
                )}
                {!isCurrent && terms && <p className="mt-2 text-sm text-muted">{terms}</p>}
                {!isCurrent && !paid && trial && <p className="mt-2 text-sm text-muted">Sin tarjeta y para siempre.</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
