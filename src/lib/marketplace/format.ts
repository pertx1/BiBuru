/** Textos de las ofertas (puro, sin Zod: cliente y servidor). */
import { formatDate } from "@/lib/dates";
import { formatEUR } from "@/lib/money";
import type { PayType } from "./catalog";

/** «150,00 €», «Producto» o «150,00 € + producto». */
export function payText(o: { pay_type: string; pay_cents: number | null }): string {
  const t = o.pay_type as PayType;
  if (t === "product") return "Producto";
  const money = o.pay_cents ? formatEUR(o.pay_cents) : "Pago";
  return t === "both" ? `${money} + producto` : money;
}

/** «Quedan 2 de 3 plazas», «1 plaza», «Completa». */
export function slotsText(slots: number, accepted: number): string {
  const left = Math.max(0, slots - accepted);
  if (left === 0) return "Plazas completas";
  if (accepted === 0) return slots === 1 ? "1 plaza" : `${slots} plazas`;
  return `Quedan ${left} de ${slots} plazas`;
}

/** «Hasta el 31/12/2026» o null. */
export function deadlineText(deadline: string | null): string | null {
  return deadline ? `Hasta el ${formatDate(deadline)}` : null;
}
