/**
 * Comisión del tablón de marcas (pura, sin Zod; la usan el servidor y la tarjeta de solicitudes). La paga la MARCA al
 * aceptar a un creador: 10 % del importe pactado, mínimo 5 € (si es solo producto, 5 €). El creador cobra su importe
 * íntegro directamente de la marca. Misma regla en SQL: `marketplace_fee_cents` (migración 20261217001201).
 */
import { MARKETPLACE_FEE_BP, MARKETPLACE_FEE_MIN_CENTS } from "@/lib/billing/plans";
import { euros } from "@/lib/billing/pricing";

export function marketFeeCents(payCents: number | null | undefined): number {
  const pay = Math.max(0, Math.trunc(payCents ?? 0));
  return Math.max(MARKETPLACE_FEE_MIN_CENTS, Math.round((pay * MARKETPLACE_FEE_BP) / 10_000));
}

/** «Comisión biburu: 10 % = 15 €» (o «mínimo 5 €» cuando el 10 % no llega). */
export function marketFeeLine(payCents: number | null | undefined): string {
  const fee = marketFeeCents(payCents);
  const pct = `${MARKETPLACE_FEE_BP / 100} %`;
  const raw = Math.round((Math.max(0, payCents ?? 0) * MARKETPLACE_FEE_BP) / 10_000);
  return raw >= MARKETPLACE_FEE_MIN_CENTS ? `Comisión biburu: ${pct} = ${euros(fee)}` : `Comisión biburu: ${euros(fee)} (mínimo; el ${pct} no llega)`;
}

/** Lo que paga la marca en total por un creador: lo pactado (al creador) + la comisión (a biburu). */
export function brandTotalCents(payCents: number | null | undefined): number {
  return Math.max(0, payCents ?? 0) + marketFeeCents(payCents);
}
