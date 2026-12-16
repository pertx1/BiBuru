/**
 * Estudio IA · recargas: lectura pura (con tests) de la sesión de Checkout que manda el webhook de Stripe.
 * Solo vale una sesión `mode=payment` con `metadata.kind = studio_topup` creada por nosotros (los metadatos los pone el
 * servidor y el webhook llega firmado), pagada y por al menos el precio del pack.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const TOPUP_KIND = "studio_topup";

export type TopupFacts = { session: string; userId: string; credits: number; packCents: number; amount: number; paid: boolean };

/* eslint-disable @typescript-eslint/no-explicit-any */
export function topupFacts(s: any): TopupFacts | null {
  if (!s || s.object !== "checkout.session" || s.metadata?.kind !== TOPUP_KIND || typeof s.id !== "string") return null;
  const userId = [s.client_reference_id, s.metadata?.user_id].find((v) => typeof v === "string" && UUID.test(v)) as string | undefined;
  const credits = Number(s.metadata?.credits), packCents = Number(s.metadata?.pack_cents);
  if (!userId || !Number.isInteger(credits) || credits <= 0 || credits > 1_000_000 || !Number.isInteger(packCents) || packCents <= 0) return null;
  const amount = Number.isFinite(s.amount_total) ? Math.max(0, Math.trunc(s.amount_total)) : 0;
  return { session: s.id, userId, credits, packCents, amount, paid: s.payment_status === "paid" && amount >= packCents };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
