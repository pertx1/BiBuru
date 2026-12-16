import { getBilling } from "@/lib/billing/entitlements-server";
import { euros } from "@/lib/billing/pricing";
import { PLANS } from "@/lib/billing/plans";
import { TrialCelebration } from "./celebration";

/** Enseña la celebración del primer logro si toca (servidor; no bloquea la pantalla: va en Suspense). */
export async function CelebrationGate() {
  const b = await getBilling();
  return b.celebrate ? <TrialCelebration price={euros(PLANS.basico.monthCents)} /> : null;
}
