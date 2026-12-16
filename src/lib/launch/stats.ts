/**
 * Panel /lanzamiento (solo dueño): apuntadas por día y origen, CSV y la lista «Antes de lanzar». Puro y sin Zod (con tests).
 * La lista mira SOLO si cada variable existe; nunca su valor.
 */
import { formatDate, todayISO } from "@/lib/dates";
import { PAID_PLANS, priceEnvName } from "@/lib/billing/stripe-core";

export type WaitDailyRow = { day: string; source: string; people: number };

/** Totales por día (de más reciente a más antiguo) y por origen (de más a menos). */
export function waitlistSummary(rows: WaitDailyRow[]): { total: number; byDay: { day: string; people: number }[]; bySource: { source: string; people: number }[] } {
  const days = new Map<string, number>(), sources = new Map<string, number>();
  let total = 0;
  for (const r of rows) {
    const n = Number(r.people) || 0;
    total += n;
    days.set(r.day, (days.get(r.day) ?? 0) + n);
    sources.set(r.source || "directo", (sources.get(r.source || "directo") ?? 0) + n);
  }
  return {
    total,
    byDay: [...days].map(([day, people]) => ({ day, people })).sort((a, b) => b.day.localeCompare(a.day)),
    bySource: [...sources].map(([source, people]) => ({ source, people })).sort((a, b) => b.people - a.people || a.source.localeCompare(b.source)),
  };
}

export type CsvRow = { rank: number; email: string; invites: number; code: string; source: string | null; medium: string | null; campaign: string | null; hasAccount: boolean; createdAt: string };

/** Una celda CSV (comillas si hace falta y sin fórmulas: «=», «+», «-», «@» al principio se escapan). */
export function csvCell(v: string | number): string {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV para Excel en España (separador «;», BOM UTF-8, fecha dd/mm/aaaa hh:mm de Madrid). */
export function waitlistCsv(rows: CsvRow[]): string {
  const head = ["Puesto", "Correo", "Invitadas", "Código", "Origen", "Medio", "Campaña", "Con cuenta", "Fecha"];
  const hm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
  const lines = [...rows].sort((a, b) => a.rank - b.rank).map((r) => [
    r.rank, r.email, r.invites, r.code, r.source ?? "directo", r.medium ?? "", r.campaign ?? "", r.hasAccount ? "Sí" : "No",
    `${formatDate(todayISO(new Date(r.createdAt), "Europe/Madrid"))} ${hm(r.createdAt)}`,
  ].map(csvCell).join(";"));
  return `﻿${[head.join(";"), ...lines].join("\r\n")}\r\n`;
}

export type CheckItem = { id: string; label: string; ok: boolean; optional?: boolean; hint: string };

/** «Antes de lanzar»: qué variables hay (sí/no). Los precios cuentan si están los dos de un plan de pago al menos. */
export function launchChecklist(env: Record<string, string | undefined>): CheckItem[] {
  const has = (k: string) => !!env[k]?.trim();
  const prices = PAID_PLANS.filter((p) => has(priceEnvName(p, "month")) && has(priceEnvName(p, "year")));
  return [
    { id: "stripe", label: "Clave secreta de Stripe", ok: has("STRIPE_SECRET_KEY"), hint: "STRIPE_SECRET_KEY en Vercel. Sin ella nunca se cobra, aunque llegue la fecha." },
    { id: "webhook", label: "Webhook de Stripe", ok: has("STRIPE_WEBHOOK_SECRET"), hint: "STRIPE_WEBHOOK_SECRET (endpoint /api/stripe/webhook). Sin él los pagos no activan el plan." },
    { id: "prices", label: `Precios de los planes (${prices.length} de ${PAID_PLANS.length})`, ok: prices.length === PAID_PLANS.length, hint: "STRIPE_PRICE_BASICO_MONTH/YEAR, STRIPE_PRICE_PRO_… y STRIPE_PRICE_MAX_…" },
    { id: "founder", label: "Cupón Fundador (−40 %)", ok: has("STRIPE_COUPON_FOUNDER"), optional: true, hint: "STRIPE_COUPON_FOUNDER. Sin él no hay precio fundador." },
    { id: "service", label: "Clave de servicio de Supabase", ok: has("SUPABASE_SERVICE_ROLE_KEY"), hint: "SUPABASE_SERVICE_ROLE_KEY: webhook, lista de espera y avisos." },
    { id: "gemini", label: "Clave de Gemini (IA)", ok: has("GEMINI_API_KEY"), hint: "GEMINI_API_KEY: las funciones con IA del plan Max." },
    { id: "email", label: "Correo automático (Resend)", ok: has("RESEND_API_KEY") || (env.EMAIL_PROVIDER?.trim().toLowerCase() === "brevo" && has("BREVO_API_KEY")), hint: "RESEND_API_KEY (o EMAIL_PROVIDER=brevo + BREVO_API_KEY). Sin ella no sale ningún correo: bienvenida, cuenta atrás, lanzamiento, cobros y afiliados." },
    { id: "email-from", label: "Remitente del correo", ok: has("EMAIL_FROM"), hint: "EMAIL_FROM, p. ej. «biburu <hola@tudominio.es>», con el dominio verificado en Resend." },
    { id: "push", label: "Avisos push (aviso del lanzamiento)", ok: has("NEXT_PUBLIC_VAPID_PUBLIC_KEY") && has("VAPID_PRIVATE_KEY") && has("CRON_SECRET"), optional: true, hint: "VAPID_* y CRON_SECRET: el aviso a quien está en la lista con cuenta." },
  ];
}
