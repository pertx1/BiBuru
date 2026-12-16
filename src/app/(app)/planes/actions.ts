"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/context";
import { getBilling } from "@/lib/billing/entitlements-server";
import { canCheckout, createCheckoutSession, createPortalSession, founderCoupon } from "@/lib/billing/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { FOUNDER } from "@/lib/billing/plans";
import { founderAllowed, launchStatic } from "@/lib/launch/phase";
import { getLaunch } from "@/lib/launch/server";

const checkoutSchema = z.object({ plan: z.enum(["basico", "pro", "max"]), interval: z.enum(["month", "year"]) });
type Result = { ok: false; error: string };

async function origin() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "localhost"}`;
}

/**
 * Pagar un plan: abre Stripe Checkout. Si ya paga un plan, va al portal (allí cambia de plan sin pagar dos veces).
 * Oferta Fundador (solo pago anual): reserva la plaza en la base de datos (atómico) antes de abrir el pago; si el pago caduca, el webhook la suelta.
 * Las primeras 72 h tras el lanzamiento, solo para los 100 primeros de la lista de espera (`waitlist_founder_priority`); después, para cualquiera.
 * En prelanzamiento (o «Todo incluido») no se abre ningún pago.
 * Prueba con tarjeta (15 días; 30 si llegó por un afiliado; los que le queden si tenía la prueba antigua): la decide el
 * servidor (`trialOffer`, una por persona) y Stripe cobra solo al acabar. Sin prueba, se paga desde el primer día.
 */
export async function startCheckout(input: z.input<typeof checkoutSchema>): Promise<Result> {
  const p = checkoutSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Plan no válido" };
  const { plan, interval } = p.data;
  const launch = await getLaunch();
  if (launch.phase !== "live") return { ok: false, error: `${launchStatic(launch.launchAt)}. Hasta entonces no se puede pagar: apúntate a la lista y tendrás precio fundador.` };
  if (!canCheckout(plan, interval)) return { ok: false, error: "Los pagos llegan muy pronto. Aún no se puede pagar este plan." };
  const [{ userId, email }, billing, base] = await Promise.all([getContext(), getBilling(), origin()]);
  if (billing.owner) return { ok: false, error: "Tu cuenta ya tiene Max gratis." };
  if (billing.source === "subscription" && billing.stripeCustomerId) return openPortal();

  let url: string;
  try {
    let founder = false;
    if (founderCoupon() && interval === FOUNDER.interval && !billing.everSubscribed) {
      const admin = createAdminClient();
      const { data: priority } = await admin.rpc("waitlist_founder_priority", { p_user: userId, p_email: email ?? "" });
      if (founderAllowed({ launchAt: launch.launchAt, now: new Date(), priority: priority === true })) {
        const { data } = await admin.rpc("claim_founder_seat", { p_user: userId });
        founder = data === true;
      }
    }
    const trialDays = billing.trialOffer;
    url = await createCheckoutSession({ userId, email, customerId: billing.stripeCustomerId, plan, interval, origin: base, founder, trialDays });
  } catch (e) {
    console.error("[planes] checkout:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo abrir el pago. Inténtalo de nuevo en un momento." };
  }
  redirect(url);
}

/** Portal del cliente de Stripe (cambiar de plan o tarjeta, facturas, cancelar). */
export async function openPortal(): Promise<Result> {
  const [billing, base] = await Promise.all([getBilling(), origin()]);
  if (!billing.stripeCustomerId || !process.env.STRIPE_SECRET_KEY) return { ok: false, error: "Aún no tienes una suscripción que gestionar." };
  let url: string;
  try {
    url = await createPortalSession(billing.stripeCustomerId, `${base}/ajustes#plan`);
  } catch (e) {
    console.error("[planes] portal:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo abrir el portal. Inténtalo de nuevo en un momento." };
  }
  redirect(url);
}

/** Ya ha visto la celebración del primer logro. */
export async function dismissCelebration(): Promise<void> {
  const { supabase } = await getContext();
  await supabase.rpc("billing_celebrated");
  revalidatePath("/", "layout");
}
