import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { getBilling } from "@/lib/billing/entitlements-server";
import { PLANS } from "@/lib/billing/plans";
import { firstChargeCents, firstChargeLine, trialEndingSoon } from "@/lib/billing/trial";

/**
 * Aviso en la app los 2 últimos días de una prueba con tarjeta (como el push del cron): cuándo y cuánto se cobra y
 * dónde cancelar. No sale si ya la canceló. Servidor, en Suspense (no bloquea la pantalla).
 */
export async function TrialEndBanner() {
  const b = await getBilling();
  const s = b.subscription;
  if (b.source !== "subscription" || !s || s.status !== "trialing" || s.cancel_at_period_end) return null;
  const end = s.trial_end ?? s.current_period_end;
  if (!end || !trialEndingSoon(end, new Date())) return null;
  return (
    <aside role="status" className="mb-5 flex items-start gap-3 rounded-2xl border border-border bg-surface px-4 py-3">
      <CalendarClock className="mt-0.5 size-5 shrink-0 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden />
      <div className="min-w-0 flex-1 text-[15px]">
        <p className="font-semibold">Tu prueba de {PLANS[b.plan].name} acaba pronto</p>
        <p className="text-muted">{firstChargeLine(end, firstChargeCents(b.plan, s.billing_interval, s.founder))}. Si no quieres seguir, cancela antes y no se te cobra nada.</p>
        <Link href="/ajustes#plan" className="mt-1 inline-flex min-h-11 items-center font-semibold text-[var(--accent-text)]">Ver mi plan</Link>
      </div>
    </aside>
  );
}
