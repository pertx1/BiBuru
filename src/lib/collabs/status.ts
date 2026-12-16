/**
 * Colaboraciones con marcas (solo seguimiento: el cobro no pasa por BiBuru). Lógica pura, sin Zod: vale en el cliente.
 * Estados: propuesta › aceptada › entregada › facturada › cobrada, o perdida. Lo que se debe (`due`) solo cuenta
 * desde «entregada» (igual que la columna generada `brand_deals.due_cents`).
 */
import { diffDays, formatDate, TIMEZONE, todayISO } from "@/lib/dates";
import { formatEUR } from "@/lib/money";
import { firstName, remindedLabel } from "@/lib/orders/reminder";

export const DEAL_STATUSES = ["propuesta", "aceptada", "entregada", "facturada", "cobrada", "perdida"] as const;
export type DealStatus = (typeof DEAL_STATUSES)[number];
/** El camino normal (perdida queda fuera: se elige a mano). */
export const DEAL_FLOW: DealStatus[] = ["propuesta", "aceptada", "entregada", "facturada", "cobrada"];
export const ACTIVE_STATUSES: DealStatus[] = ["propuesta", "aceptada", "entregada", "facturada"];

export const DEAL_LABELS: Record<DealStatus, string> = {
  propuesta: "Propuesta", aceptada: "Aceptada", entregada: "Entregada", facturada: "Facturada", cobrada: "Cobrada", perdida: "Perdida",
};
/** Verbo del gesto «avanzar» (deslizar a la derecha). */
export const ADVANCE_LABELS: Partial<Record<DealStatus, string>> = {
  propuesta: "Aceptada", aceptada: "Entregada", entregada: "Facturada", facturada: "Cobrada",
};

export const DEAL_NETWORKS = ["instagram", "tiktok", "youtube", "otra"] as const;
export type DealNetwork = (typeof DEAL_NETWORKS)[number];
export const NETWORK_LABELS: Record<DealNetwork, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", otra: "Otra" };

export const DELIVERABLE_KINDS = ["reel", "story", "post", "tiktok", "ugc"] as const;
export type DeliverableKind = (typeof DELIVERABLE_KINDS)[number];
export const DELIVERABLE_LABELS: Record<DeliverableKind, string> = { reel: "Reel", story: "Story", post: "Post", tiktok: "TikTok", ugc: "Vídeo UGC" };

export const PAYMENT_METHODS = ["transferencia", "bizum", "paypal", "tarjeta", "efectivo", "otro"] as const;
export type DealPaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_METHOD_LABELS: Record<DealPaymentMethod, string> = {
  transferencia: "Transferencia", bizum: "Bizum", paypal: "PayPal", tarjeta: "Tarjeta", efectivo: "Efectivo", otro: "Otro",
};

export function isDealStatus(s: string | null | undefined): s is DealStatus {
  return !!s && (DEAL_STATUSES as readonly string[]).includes(s);
}
export const isActive = (s: DealStatus) => ACTIVE_STATUSES.includes(s);

/** Siguiente paso del camino (null en cobrada y perdida). */
export function nextStatus(s: DealStatus): DealStatus | null {
  const i = DEAL_FLOW.indexOf(s);
  return i < 0 || i === DEAL_FLOW.length - 1 ? null : DEAL_FLOW[i + 1];
}

/** ¿Cabe una colaboración activa más? (null = sin límite). */
export function canAddActive(activeCount: number, limit: number | null): boolean {
  return limit == null || activeCount < limit;
}

/** Tipo de publicación del borrador que crea cada entregable. */
export function deliverableMediaKind(kind: DeliverableKind): "reel" | "image" {
  return kind === "story" || kind === "post" ? "image" : "reel";
}
/** Título del borrador: «Marca · Reel». */
export function deliverableTitle(brand: string, kind: DeliverableKind): string {
  return `${brand.trim()} · ${DELIVERABLE_LABELS[kind]}`.slice(0, 120);
}

export type DealMoney = { status: DealStatus; amount_cents: number; paid_cents: number };

/** Lo que debe la marca (mismo cálculo que la columna generada). */
export function dueOf(d: DealMoney): number {
  return d.status === "entregada" || d.status === "facturada" ? Math.max(d.amount_cents - d.paid_cents, 0) : 0;
}
/** Lo que falta por cobrar de todo lo pactado (sin fijarse en el estado): para «Cobrada» al deslizar. */
export function remainingOf(d: Pick<DealMoney, "amount_cents" | "paid_cents">): number {
  return Math.max(d.amount_cents - d.paid_cents, 0);
}
export type PayState = "sin_importe" | "sin_cobrar" | "parcial" | "cobrada";
export function payState(d: Pick<DealMoney, "amount_cents" | "paid_cents">): PayState {
  if (d.amount_cents <= 0) return "sin_importe";
  if (d.paid_cents <= 0) return "sin_cobrar";
  return d.paid_cents >= d.amount_cents ? "cobrada" : "parcial";
}

export type DealLike = DealMoney & {
  id: string; brand: string; expected_pay_date: string | null; status_changed_at?: string | null; last_reminder_at?: string | null;
};

/** Agrupa por estado (en el orden del tablero), lo más reciente primero dentro de cada estado. */
export function groupBoard<T extends DealLike & { updated_at?: string }>(deals: T[]): Record<DealStatus, T[]> {
  const out = Object.fromEntries(DEAL_STATUSES.map((s) => [s, [] as T[]])) as Record<DealStatus, T[]>;
  for (const d of deals) out[d.status]?.push(d);
  for (const s of DEAL_STATUSES) out[s].sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? ""));
  return out;
}

export type BrandDebt<T> = { deal: T; dueCents: number; overdueDays: number | null };

/**
 * «Me deben las marcas»: lo entregado o facturado sin cobrar del todo. Primero las que ya pasaron la fecha de cobro
 * prevista (las más atrasadas arriba), después el resto por fecha prevista.
 */
export function brandDebts<T extends DealLike>(deals: T[], today: string): { total: number; count: number; overdue: number; items: BrandDebt<T>[] } {
  const items = deals.map((deal) => ({ deal, dueCents: dueOf(deal), overdueDays: deal.expected_pay_date && deal.expected_pay_date < today ? diffDays(deal.expected_pay_date, today) : null }))
    .filter((x) => x.dueCents > 0)
    .sort((a, b) => (b.overdueDays ?? -1) - (a.overdueDays ?? -1) || (a.deal.expected_pay_date ?? "9").localeCompare(b.deal.expected_pay_date ?? "9") || a.deal.brand.localeCompare(b.deal.brand, "es"));
  return { total: items.reduce((s, x) => s + x.dueCents, 0), count: items.length, overdue: items.filter((x) => x.overdueDays != null).length, items };
}

/** «Vence el 12/01/2027», «Vence hoy», «Atrasada 5 días»; null sin fecha. */
export function dueLabel(expected: string | null, today: string): string | null {
  if (!expected) return null;
  if (expected === today) return "Vence hoy";
  if (expected < today) { const n = diffDays(expected, today); return `Atrasada ${n} ${n === 1 ? "día" : "días"}`; }
  return `Vence el ${formatDate(expected)}`;
}

export type BrandReminderInput = {
  brand: string; contactName?: string | null; dueCents: number; expectedPayDate?: string | null;
  /** Lo entregado, para recordarlo en el mensaje («el reel y 2 stories»). */
  deliverables?: { kind: DeliverableKind }[];
  invoiced?: boolean; paymentNote?: string | null;
};

function listKinds(ds: { kind: DeliverableKind }[]): string {
  const counts = new Map<DeliverableKind, number>();
  for (const d of ds) counts.set(d.kind, (counts.get(d.kind) ?? 0) + 1);
  const parts = [...counts].map(([k, n]) => {
    const l = DELIVERABLE_LABELS[k].toLowerCase();
    return n === 1 ? `el ${l}` : `${n} ${k === "story" ? "stories" : k === "ugc" ? "vídeos UGC" : `${l}s`}`;
  });
  return parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}`;
}

/** Mensaje para la marca: corto, profesional y listo para editar. Nunca inventa datos de pago. */
export function brandReminderMessage(i: BrandReminderInput): string {
  const name = firstName(i.contactName);
  const what = i.deliverables?.length ? `la colaboración (${listKinds(i.deliverables)})` : "la colaboración";
  const when = i.expectedPayDate ? `, que estaba previsto para el ${formatDate(i.expectedPayDate)}` : "";
  return [
    `¡Hola${name ? `, ${name}` : ""}! Te escribo por ${what} con ${i.brand.trim()}.`,
    `${i.invoiced ? "Os envié la factura y me" : "Me"} queda pendiente el pago de ${formatEUR(i.dueCents)}${when}.`,
    `¿Me confirmáis cuándo lo tendréis?${i.paymentNote?.trim() ? ` Datos de pago: ${i.paymentNote.trim()}` : ""}`,
    "¡Muchas gracias!",
  ].join("\n");
}
export function brandReminderSubject(brand: string): string {
  return `Pago pendiente · colaboración con ${brand.trim()}`;
}

/** «Recordado hace N días» (mismo texto que en los pedidos). */
export function brandRemindedLabel(at: string | null | undefined, now: Date = new Date(), timeZone: string = TIMEZONE): string | null {
  return remindedLabel(at, now, timeZone);
}

/** Días que lleva en el estado actual (para el tablero: «hace 3 días»). */
export function daysInStatus(changedAt: string | null | undefined, now: Date = new Date(), timeZone: string = TIMEZONE): number | null {
  if (!changedAt) return null;
  const d = new Date(changedAt);
  return Number.isNaN(d.getTime()) ? null : Math.max(diffDays(todayISO(d, timeZone), todayISO(now, timeZone)), 0);
}
