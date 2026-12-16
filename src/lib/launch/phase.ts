/**
 * Lanzamiento (17/12): fase de la facturación, cuenta atrás y lista de espera. Puro y sin Zod: vale en servidor y cliente.
 *
 * Tres modos que elige el dueño en /lanzamiento (guardados en `billing_settings.mode`, sin volver a desplegar):
 * - `off`: «Todo incluido» (como antes de cobrar). Sin límites, muros ni anuncios para nadie.
 * - `prelaunch` (por defecto): los planes SE APLICAN (Gratis para todos salvo el dueño) pero no se puede pagar; los botones
 *   de pago llevan a la lista de espera. Pasa solo a `live` cuando hay clave de Stripe y llega `launch_at`.
 * - `live` («Lanzar ahora»): se cobra en cuanto hay clave de Stripe; sin clave sigue en prelanzamiento.
 * Misma regla en SQL (`billing_phase()`, migración 20261217001400).
 */
import { formatDate, todayISO } from "@/lib/dates";

export type BillingMode = "off" | "prelaunch" | "live";
export type Phase = "off" | "prelaunch" | "live";
export const BILLING_MODES: readonly BillingMode[] = ["off", "prelaunch", "live"];
export const MODE_LABEL: Record<BillingMode, string> = { off: "Todo incluido", prelaunch: "Prelanzamiento", live: "Lanzado" };

export const isMode = (v: unknown): v is BillingMode => typeof v === "string" && (BILLING_MODES as readonly string[]).includes(v);

/** Fase efectiva. `stripeKey`: hay `STRIPE_SECRET_KEY` en el servidor (sin ella nunca se cobra). */
export function resolvePhase(a: { mode: BillingMode; launchAt: string | null; stripeKey: boolean; now: Date }): Phase {
  if (a.mode === "off") return "off";
  const arrived = !!a.launchAt && new Date(a.launchAt).getTime() <= a.now.getTime();
  if (a.stripeKey && (a.mode === "live" || arrived)) return "live";
  return "prelaunch";
}

/** Se aplican los planes (límites, muros, vidas, anuncios propios). */
export const plansEnforcedIn = (p: Phase) => p !== "off";
/** Se puede pagar (Checkout, prueba con tarjeta, comisión del tablón, AdSense). */
export const canChargeIn = (p: Phase) => p === "live";

// ------------------------------------------------------------------ fechas y cuenta atrás
const TZ = "Europe/Madrid";

/** «01/02/2027» del lanzamiento (Europe/Madrid). null si no hay fecha. */
export function launchDay(launchAt: string | null): string | null {
  return launchAt ? formatDate(todayISO(new Date(launchAt), TZ)) : null;
}
/** «01/02/2027 a las 12:00». */
export function launchMoment(launchAt: string | null): string | null {
  if (!launchAt) return null;
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(launchAt));
  return `${launchDay(launchAt)} a las ${time}`;
}

export type Countdown = { days: number; hours: number; minutes: number; seconds: number; done: boolean };
export function countdown(launchAt: string | null, now: Date): Countdown | null {
  if (!launchAt) return null;
  const ms = new Date(launchAt).getTime() - now.getTime();
  if (!Number.isFinite(ms)) return null;
  if (ms <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, done: true };
  const s = Math.floor(ms / 1000);
  return { days: Math.floor(s / 86_400), hours: Math.floor((s % 86_400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60, done: false };
}

/** «3 d 4 h», «4 h 12 min», «12 min» o «menos de 1 min». */
export function countdownShort(c: Countdown): string {
  if (c.days > 0) return `${c.days} d ${c.hours} h`;
  if (c.hours > 0) return `${c.hours} h ${c.minutes} min`;
  if (c.minutes > 0) return `${c.minutes} min`;
  return "menos de 1 min";
}

/** Texto de la cuenta atrás. Sin fecha: «Muy pronto». Fecha pasada (aún sin pagos): «Ya casi está». */
export function launchLine(launchAt: string | null, now: Date): string {
  const c = countdown(launchAt, now);
  if (!c) return "Lanzamos muy pronto";
  if (c.done) return "Lanzamos ya mismo";
  return `Lanzamos en ${countdownShort(c)}`;
}

/** Texto fijo (sin JS): «Lanzamos el 01/02/2027» o «Lanzamos muy pronto». */
export function launchStatic(launchAt: string | null): string {
  const d = launchDay(launchAt);
  return d ? `Lanzamos el ${d}` : "Lanzamos muy pronto";
}

/** Nº de apuntadas a enseñar en público: solo si es real y llega a 50 (si no, nada). */
export const SIGNUPS_MIN_PUBLIC = 50;
export const publicSignups = (n: number | null | undefined): number | null => (typeof n === "number" && n >= SIGNUPS_MIN_PUBLIC ? n : null);

// ------------------------------------------------------------------ lista de espera
/** Puestos que adelanta cada persona que se apunta con tu enlace (mismo número en `waitlist_ranking`). */
export const WAITLIST_JUMP = 5;
/** Plazas de precio fundador con prioridad para la lista (las 100 de `FOUNDER`). */
export const WAITLIST_FOUNDER_SEATS = 100;
/** Horas tras el lanzamiento en las que el precio fundador es SOLO para los 100 primeros de la lista; después, para cualquiera mientras queden. */
export const FOUNDER_PRIORITY_HOURS = 72;

export type WaitRow = { id: string; createdAt: string; invites: number };
/** Puestos (1 = primero): orden de llegada menos `WAITLIST_JUMP` por invitada; empate, quien llegó antes. Igual que en SQL. */
export function rankWaitlist(rows: WaitRow[]): Map<string, number> {
  const seq = [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)).map((r, i) => ({ ...r, seq: i + 1 }));
  seq.sort((a, b) => (a.seq - WAITLIST_JUMP * a.invites) - (b.seq - WAITLIST_JUMP * b.invites) || b.invites - a.invites || a.seq - b.seq);
  return new Map(seq.map((r, i) => [r.id, i + 1]));
}

/**
 * ¿Puede llevarse el precio fundador al pagar? Antes del lanzamiento no se paga. Las primeras `FOUNDER_PRIORITY_HOURS` horas,
 * solo quien está entre los 100 primeros de la lista; después, cualquiera (las plazas las cuenta `claim_founder_seat`).
 */
export function founderAllowed(a: { launchAt: string | null; now: Date; priority: boolean }): boolean {
  if (a.priority) return true;
  if (!a.launchAt) return true;
  return a.now.getTime() >= new Date(a.launchAt).getTime() + FOUNDER_PRIORITY_HOURS * 3600_000;
}

/** Código de invitación válido (8 letras/números; se aceptan 6–12) o null. */
export function normalizeWaitCode(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const c = v.trim().toLowerCase();
  return /^[a-z0-9]{6,12}$/.test(c) ? c : null;
}

/** Enlace para invitar (lleva a la lista con tu código). */
export const inviteUrl = (origin: string, code: string) => `${origin.replace(/\/+$/, "")}/lista?ref=${code}`;
/** Texto para compartir. */
export function inviteText(position: number | null): string {
  return position
    ? `Estoy en la lista de biburu (nº ${position.toLocaleString("es-ES")}). Apúntate con mi enlace y consigue precio fundador:`
    : "Me he apuntado a la lista de biburu. Apúntate con mi enlace y consigue precio fundador:";
}

/** «Eres el nº 12 de 340». */
export function positionLine(rank: number, total: number): string {
  return `Eres el nº ${rank.toLocaleString("es-ES")} de ${total.toLocaleString("es-ES")}`;
}

/** Clave para el aviso push del lanzamiento (una vez por persona y fecha de lanzamiento). */
export const launchPushKey = (launchAt: string) => `launch:${launchAt.slice(0, 16)}`;

/** Ventana del aviso push de lanzamiento: las primeras 72 h. */
export function launchPushDue(launchAt: string | null, now: Date): boolean {
  if (!launchAt) return false;
  const t = new Date(launchAt).getTime();
  return now.getTime() >= t && now.getTime() < t + 72 * 3600_000;
}
