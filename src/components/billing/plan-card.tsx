import Link from "next/link";
import { Gift, Sparkles } from "lucide-react";
import { getBilling } from "@/lib/billing/entitlements-server";
import { usageSummary } from "@/lib/billing/limits-server";
import { LIMIT_LABELS } from "@/lib/billing/pricing";
import { planLabel, planStatusLine } from "./plan-status";
import { PortalButton } from "./portal-button";

/** Ajustes › Tu plan: plan actual, uso frente a límites y botones (planes, portal de Stripe, afiliados). */
export async function PlanCard() {
  const [b, usage] = await Promise.all([getBilling(), usageSummary().catch(() => [])]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-2xl">{planLabel(b)}{b.trialing && <span className="ml-2 align-middle text-sm font-semibold text-[var(--accent-text)]">prueba</span>}</p>
          <p className="text-sm text-muted">{planStatusLine(b)}</p>
        </div>
      </div>
      {!b.owner && (
        <ul className="flex flex-col gap-3">
          {usage.map((u) => {
            const pct = u.limit === null || u.used === null ? 0 : Math.min(100, Math.round((u.used / Math.max(1, u.limit)) * 100));
            const full = u.limit !== null && u.used !== null && u.used >= u.limit;
            return (
              <li key={u.key}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span>{u.label}</span>
                  <span className="tabular-nums text-muted">{u.used ?? "—"}{u.limit === null ? " · sin límite" : ` de ${u.limit}`}</span>
                </div>
                {u.limit !== null && (
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-fill" role="progressbar" aria-label={LIMIT_LABELS[u.key].label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className={full ? "h-full origin-left rounded-full bg-danger" : "key-primary h-full origin-left rounded-full"} style={{ transform: `scaleX(${pct / 100})` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {!b.owner && (
          <Link href="/planes" className="key-primary press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold">
            <Sparkles className="size-4" aria-hidden />{(b.plan === "max" && b.source === "subscription") || b.source === "unbilled" ? "Ver planes" : "Mejorar plan"}
          </Link>
        )}
        {b.stripeCustomerId && <PortalButton label="Cancelar o gestionar" />}
        <Link href="/afiliados" className="press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-[15px] font-semibold">
          <Gift className="size-4" aria-hidden />Invita y gana
        </Link>
      </div>
    </div>
  );
}
