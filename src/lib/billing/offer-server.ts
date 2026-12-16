import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { canCheckout, founderCoupon, stripeConfigured } from "./stripe";
import { PAID_PLANS } from "./stripe-core";
import { canCharge } from "@/lib/launch/server";
import type { CheckoutAvailability } from "@/components/billing/pricing-table";

/**
 * Qué se puede pagar ya (fase «live»: clave, precios y fecha de lanzamiento) y plazas Fundador que quedan (solo con pagos y cupón).
 * En prelanzamiento nada se puede pagar aunque la clave ya esté puesta.
 */
export async function pricingOffer(): Promise<{ enabled: boolean; checkout: CheckoutAvailability; founder: { seatsLeft: number } | null }> {
  const charge = await canCharge();
  const checkout = Object.fromEntries(PAID_PLANS.flatMap((p) => (["month", "year"] as const).map((i) => [`${p}_${i}`, charge && canCheckout(p, i)]))) as CheckoutAvailability;
  const enabled = charge && stripeConfigured();
  if (!enabled || !founderCoupon()) return { enabled, checkout, founder: null };
  try {
    // Sin cookies (cliente anónimo): así /precios puede regenerarse en segundo plano (ISR) sin volverse dinámica.
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error("sin Supabase");
    const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });
    const { data, error } = await supabase.rpc("founder_seats_left");
    if (error) throw new Error(error.message);
    return { enabled, checkout, founder: { seatsLeft: data ?? 0 } };
  } catch (e) {
    console.error("[billing] plazas:", e instanceof Error ? e.message : e);
    return { enabled, checkout, founder: null };
  }
}
