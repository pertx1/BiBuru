/**
 * «Recordar pago»: texto del mensaje y enlaces para enviarlo (WhatsApp, Instagram, correo). Lógica pura, con tests.
 * Sin Zod: lo usa la hoja de cliente.
 */
import { formatDate, todayISO, diffDays, TIMEZONE } from "@/lib/dates";
import { formatEUR } from "@/lib/money";

export type ReminderOrder = {
  order_number: string | null; order_date: string; due_cents: number;
  customer_phone?: string | null; customer_instagram?: string | null; customer_email?: string | null; last_reminder_at?: string | null;
};
export type ReminderInput = { customer: string | null; businessName?: string | null; paymentNote?: string | null; orders: ReminderOrder[] };
export type Contact = { phone: string | null; instagram: string | null; email: string | null };

const MAX_LISTED = 3;

/** Nombre de pila para el saludo («Ana López» → «Ana»); nada si no hay cliente. */
export function firstName(customer: string | null | undefined): string | null {
  const t = (customer ?? "").trim();
  if (!t || /^sin cliente$/i.test(t)) return null;
  return t.split(/\s+/)[0].slice(0, 40);
}

function orderRef(o: ReminderOrder): string {
  return o.order_number ? `nº ${o.order_number} (${formatDate(o.order_date)})` : `del ${formatDate(o.order_date)}`;
}

/** Mensaje corto y amable, listo para editar. Nunca inventa datos de pago: solo pone «Cómo pagarme» si el negocio lo tiene. */
export function reminderMessage(input: ReminderInput): string {
  const due = input.orders.filter((o) => o.due_cents > 0).sort((a, b) => a.order_date.localeCompare(b.order_date));
  const total = due.reduce((s, o) => s + o.due_cents, 0);
  const name = firstName(input.customer);
  const biz = input.businessName?.trim();
  let what: string;
  if (due.length <= 1) what = `el pago del pedido ${due[0] ? orderRef(due[0]) : ""}`.trim();
  else if (due.length <= MAX_LISTED) what = `el pago de los pedidos ${due.slice(0, -1).map(orderRef).join(", ")} y ${orderRef(due[due.length - 1])}`;
  else what = `el pago de ${due.length} pedidos (el primero del ${formatDate(due[0].order_date)})`;
  const lines = [
    `¡Hola${name ? `, ${name}` : ""}! ${biz ? `Te escribo de ${biz}. ` : ""}Me queda pendiente ${what}: ${formatEUR(total)}.`,
    "Cuando puedas, ¿me lo haces?" + (input.paymentNote?.trim() ? ` Puedes pagarme así: ${input.paymentNote.trim()}` : ""),
    "¡Muchas gracias!",
  ];
  return lines.join("\n");
}

/** Asunto del correo. */
export function reminderSubject(input: Pick<ReminderInput, "businessName" | "orders">): string {
  const due = input.orders.filter((o) => o.due_cents > 0);
  const ref = due.length === 1 && due[0].order_number ? ` · pedido nº ${due[0].order_number}` : "";
  return `Pago pendiente${input.businessName?.trim() ? ` · ${input.businessName.trim()}` : ""}${ref}`;
}

/** Teléfono para wa.me: solo dígitos con prefijo de país (un móvil español de 9 cifras recibe el 34). null si no vale. */
export function waPhone(raw: string | null | undefined): string | null {
  let d = (raw ?? "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (/^[6789]\d{8}$/.test(d)) d = `34${d}`;
  d = d.replace(/\D/g, "");
  return /^\d{8,15}$/.test(d) ? d : null;
}

/** Usuario de Instagram sin «@» (también acepta el enlace del perfil). null si no vale. */
export function igUser(raw: string | null | undefined): string | null {
  let t = (raw ?? "").trim();
  const m = t.match(/instagram\.com\/([^/?#\s]+)/i);
  if (m) t = m[1];
  t = t.replace(/^@/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(t) ? t : null;
}

const EMAIL = /^[^\s@,;?&]+@[^\s@,;?&]+\.[^\s@,;?&]+$/;

export function whatsappUrl(phone: string | null | undefined, text: string): string {
  const p = waPhone(phone);
  return `https://wa.me/${p ?? ""}?text=${encodeURIComponent(text)}`;
}

/** Instagram no deja rellenar el mensaje: se copia el texto y se abre el chat (o la bandeja si no hay usuario). */
export function instagramUrl(user: string | null | undefined): string {
  const u = igUser(user);
  return u ? `https://ig.me/m/${u}` : "https://www.instagram.com/direct/inbox/";
}

export function mailtoUrl(email: string | null | undefined, subject: string, body: string): string {
  const to = email && EMAIL.test(email.trim()) ? email.trim() : "";
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Contacto del cliente: lo más reciente que haya en sus pedidos. */
export function contactOf(orders: ReminderOrder[]): Contact {
  const recent = [...orders].sort((a, b) => b.order_date.localeCompare(a.order_date));
  const pick = (f: (o: ReminderOrder) => string | null | undefined) => recent.map(f).find((x) => x && x.trim())?.trim() ?? null;
  return { phone: pick((o) => o.customer_phone), instagram: pick((o) => o.customer_instagram), email: pick((o) => o.customer_email) };
}

/** Último recordatorio enviado de esos pedidos (ISO) o null. */
export function lastReminder(orders: ReminderOrder[]): string | null {
  return orders.map((o) => o.last_reminder_at).filter((x): x is string => !!x).sort().at(-1) ?? null;
}

/** «Recordado hoy», «Recordado ayer», «Recordado hace 3 días» (días naturales en la zona del perfil). */
export function remindedLabel(at: string | null | undefined, now: Date = new Date(), timeZone: string = TIMEZONE): string | null {
  if (!at) return null;
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return null;
  const n = Math.max(diffDays(todayISO(d, timeZone), todayISO(now, timeZone)), 0);
  return n === 0 ? "Recordado hoy" : n === 1 ? "Recordado ayer" : `Recordado hace ${n} días`;
}
