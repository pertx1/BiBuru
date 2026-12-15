import { Ban, Box, Clock, Home, Truck, TriangleAlert, type LucideIcon } from "lucide-react";
import type { OrderStatus } from "@/lib/constants";

/**
 * Colores de los estados SOLO para Pedidos (barra de estados, raya de la fila, anillos), como en las maquetas
 * pedidos-v2: azul BiBuru → cielo → lavanda → verde (enviado), rojo para lo que va mal y gris para cancelado.
 * Son rellenos, nunca color de texto (el texto de las cápsulas se mezcla con la tinta: ver `toneText`).
 */
export const ORDER_TONE: Record<OrderStatus, string> = {
  sin_hacer: "#1951fc", en_casa: "#5c9bff", en_paquete: "#9aa8ff",
  enviado: "#22b07d", sin_llegar: "#e5484d", cancelado: "#9ca3af",
};

/** Texto legible (≥ 4,5:1 en claro y Noche) con el tono del estado. */
export const toneText = (s: OrderStatus) => `color-mix(in srgb, ${ORDER_TONE[s]} 62%, var(--foreground))`;
export const toneFill = (s: OrderStatus, pct = 14) => `color-mix(in srgb, ${ORDER_TONE[s]} ${pct}%, transparent)`;

export const ORDER_ICON: Record<OrderStatus, LucideIcon> = {
  sin_hacer: Clock, en_casa: Home, en_paquete: Box, enviado: Truck, sin_llegar: TriangleAlert, cancelado: Ban,
};

/** «Irati Zubiri» → «IZ»; sin cliente, «#». */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "#";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0][1] ?? "")).toUpperCase();
}

/** Euros grandes partidos como en las maquetas: «44» + «,00 €». */
export function splitEuros(formatted: string): [string, string] {
  const i = formatted.indexOf(",");
  return i < 0 ? [formatted, ""] : [formatted.slice(0, i), formatted.slice(i)];
}

const WEEKDAY = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
/** Cabecera de día de la lista: «Hoy», «Ayer», «Viernes 11» (esta semana) o la fecha dd/mm/aaaa. */
export function dayLabel(iso: string, today: string, diff: (a: string, b: string) => number, format: (iso: string) => string): string {
  const d = diff(iso, today);
  if (d === 0) return "Hoy";
  if (d === 1) return "Ayer";
  if (d > 1 && d < 7) {
    const [y, m, day] = iso.split("-").map(Number);
    return `${WEEKDAY[new Date(Date.UTC(y, m - 1, day)).getUTCDay()]} ${day}`;
  }
  return format(iso);
}
