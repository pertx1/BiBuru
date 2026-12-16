import { PLANS } from "@/lib/billing/plans";
import { daysLeft, type Effective } from "@/lib/billing/effective";
import { formatDate, todayISO } from "@/lib/dates";
import { firstChargeCents, firstChargeLine } from "@/lib/billing/trial";

/** Una línea con el estado del plan: prueba (hasta cuándo), renovación o cancelación. */
export function planStatusLine(b: Effective & { owner: boolean }, now = new Date()): string {
  const day = (iso: string | null) => (iso ? formatDate(todayISO(new Date(iso))) : "");
  if (b.owner) return "Cuenta del dueño: Max gratis y sin anuncios.";
  if (b.source === "unbilled") return "Mientras preparamos los pagos tienes todo incluido, sin límites ni anuncios.";
  if (b.source === "trial") {
    const d = daysLeft(b.trialEndsAt, now);
    const left = d <= 1 ? "termina hoy" : `te quedan ${d} días`;
    return b.trialReason === "affiliate" ? `Mes de Max gratis por invitación: ${left} (hasta el ${day(b.trialEndsAt)}).` : `Max gratis hasta tu primera venta: ${left}.`;
  }
  if (b.source === "subscription" && b.subscription) {
    const s = b.subscription;
    if (s.status === "trialing") {
      const end = s.trial_end ?? s.current_period_end;
      if (!end) return `Prueba de ${PLANS[b.plan].name}.`;
      if (s.cancel_at_period_end) return `Prueba de ${PLANS[b.plan].name} cancelada: no se te cobrará nada y sigues con ella hasta el ${day(end)}.`;
      return `Prueba de ${PLANS[b.plan].name}. ${firstChargeLine(end, firstChargeCents(b.plan, s.billing_interval, s.founder))}. Si cancelas antes en «Cancelar o gestionar», no se te cobra nada.`;
    }
    if (s.status === "past_due") return "No se pudo cobrar el último pago: revisa tu tarjeta en «Cancelar o gestionar».";
    if (s.cancel_at_period_end) return `Cancelado: sigues con ${PLANS[b.plan].name} hasta el ${day(s.current_period_end)}.`;
    return s.current_period_end ? `Se renueva el ${day(s.current_period_end)}.` : "Suscripción activa.";
  }
  return "Plan Gratis, con anuncios. Lo que apuntas es tuyo en cualquier plan.";
}

/** Nombre a enseñar del plan actual («Todo incluido» con la facturación apagada). */
export function planLabel(b: Effective): string {
  return b.source === "unbilled" ? "Todo incluido" : PLANS[b.plan].name;
}
