/**
 * Campañas a la lista de espera (cuenta atrás y lanzamiento). Puro (con tests): decide QUÉ campaña toca encolar ahora;
 * el cron (`runLaunchEmails`) la encola para toda la lista y la cola la reparte por días según el tope del proveedor.
 *
 * - «Quedan 3 días»: desde 3 días antes del lanzamiento (antes aún si la lista no cabe en un día: un día más por cada
 *   tanda) hasta la hora del lanzamiento. Si alguno se queda en cola al llegar la hora, ya no sale (caducado).
 * - «Ya está aquí»: solo con la fase «live» (hay clave de Stripe), desde la hora del lanzamiento y durante 7 días.
 *   Los 100 primeros de la lista salen antes (prioridad = puesto) y el correo les recuerda sus 72 h de precio fundador.
 */
import type { BillingMode, Phase } from "@/lib/launch/phase";
import { campaignDays, type EmailLimits } from "./budget";

export const COUNTDOWN_DAYS = 3;
export const LAUNCH_EMAIL_DAYS = 7;

export type Campaign = { key: string; kind: string; template: "launch-countdown" | "launch-day"; params: Record<string, unknown>; priorityBase: number };

const DAY = 86_400_000;
const stamp = (launchAt: string) => new Date(launchAt).toISOString().slice(0, 16);

export function launchCampaigns(a: { mode: BillingMode; phase: Phase; launchAt: string | null; now: Date; recipients: number; limits: EmailLimits }): Campaign[] {
  if (a.mode === "off" || !a.launchAt || a.recipients <= 0) return [];
  const at = new Date(a.launchAt).getTime();
  if (!Number.isFinite(at)) return [];
  const now = a.now.getTime();
  const out: Campaign[] = [];
  const lead = COUNTDOWN_DAYS + campaignDays(a.recipients, a.limits) - 1;
  if (now < at && now >= at - lead * DAY) {
    out.push({ key: `launch-3d:${stamp(a.launchAt)}`, kind: "launch", template: "launch-countdown", params: { launchAt: a.launchAt }, priorityBase: 100_000 });
  }
  if (a.phase === "live" && now >= at && now < at + LAUNCH_EMAIL_DAYS * DAY) {
    out.push({ key: `launch:${stamp(a.launchAt)}`, kind: "launch", template: "launch-day", params: { launchAt: a.launchAt }, priorityBase: 0 });
  }
  return out;
}
