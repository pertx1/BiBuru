/**
 * Stock parado («Sin moverse»): lógica pura (probada en tests), válida en cliente y servidor.
 * Un artículo está parado si tiene existencias y no ha salido ninguna unidad en N días (30 / 60 / 90): cuenta desde la
 * última salida (pedido o movimiento negativo) o, si nunca salió, desde que entró. Valor inmovilizado = unidades × coste
 * por unidad (el suyo o, en materiales y productos, el del producto vinculado); sin coste no se inventa: «sin coste».
 */
import { diffDays } from "@/lib/dates";
import type { StockGroup } from "./shortage";

export const DEAD_WINDOWS = [30, 60, 90] as const;
export type DeadWindow = (typeof DEAD_WINDOWS)[number];
export const DEFAULT_DEAD_WINDOW: DeadWindow = 60;

/** Lee el periodo de la URL o de los ajustes del widget («30», «60», «90»); cualquier otra cosa = 60. */
export function parseDeadWindow(v: string | undefined | null): DeadWindow {
  const n = Number(v);
  return (DEAD_WINDOWS as readonly number[]).includes(n) ? (n as DeadWindow) : DEFAULT_DEAD_WINDOW;
}

export type IdleItem = {
  key: string;                 // tshirt|modelo|talla · dtf|diseño|variante · item|<id>
  businessId: string;
  group: StockGroup;
  label: string;
  quantity: number;            // lo que tienes (> 0)
  unitCostCents: number | null;     // coste puesto en el artículo
  productCostCents: number | null;  // coste del producto vinculado (solo materiales y productos)
  enteredOn: string;           // ISO: cuándo entró
  lastOutOn: string | null;    // ISO: última salida (null = nunca salió)
};

export type Suggestion = { label: string; hint: string };

export type DeadLine = IdleItem & {
  since: string;               // desde cuándo está parado
  idleDays: number;
  unitCost: number | null;     // el que se usa (propio o del producto)
  valueCents: number | null;   // unidades × coste (null = sin coste)
  neverSold: boolean;
  suggestion: Suggestion;
};

export type DeadSummary = { days: DeadWindow; lines: DeadLine[]; units: number; valueCents: number; unpriced: number };

/** Coste por unidad: el del artículo manda; si no, el del producto (solo si es > 0). */
export function unitCost(i: Pick<IdleItem, "unitCostCents" | "productCostCents">): number | null {
  if (i.unitCostCents != null && i.unitCostCents >= 0) return i.unitCostCents;
  return i.productCostCents != null && i.productCostCents > 0 ? i.productCostCents : null;
}

/**
 * Sugerencia corta por artículo (una sola, la más útil):
 * muchas unidades → pack; parado de verdad (≥ 120 días) → bajar precio; nunca vendido → sorteo para darle visibilidad;
 * el resto → volver a subirlo (Vinted reordena por fecha). Los DTF no se venden sueltos: pack o sorteo con prenda.
 */
export function suggestFor(l: { group: StockGroup; quantity: number; idleDays: number; neverSold: boolean }): Suggestion {
  if (l.group === "dtf") return l.quantity >= 5
    ? { label: "Haz un pack", hint: "Estampa varias prendas con este diseño y véndelas juntas." }
    : { label: "Sorteo", hint: "Sortea una prenda con este diseño: da visibilidad y libera stock." };
  if (l.quantity >= 6) return { label: "Haz un pack", hint: "Junta varias unidades (o con otro artículo) a mejor precio." };
  if (l.idleDays >= 120) return { label: "Bájalo un 20 %", hint: "Lleva mucho sin salir: una rebaja clara lo mueve." };
  if (l.neverSold) return { label: "Sorteo", hint: "Nunca se ha vendido: un sorteo le da visibilidad." };
  return { label: "Súbelo otra vez a Vinted", hint: "Volver a publicarlo lo pone arriba otra vez." };
}

/** Artículos parados `days` días o más a fecha `today`, de más dinero inmovilizado a menos. */
export function deadStock(items: IdleItem[], today: string, days: DeadWindow): DeadSummary {
  const lines: DeadLine[] = [];
  for (const i of items) {
    if (i.quantity <= 0) continue;
    const since = i.lastOutOn ?? i.enteredOn;
    const idleDays = Math.max(0, diffDays(since, today));
    if (idleDays < days) continue;
    const cost = unitCost(i);
    const neverSold = i.lastOutOn == null;
    lines.push({ ...i, since, idleDays, unitCost: cost, valueCents: cost == null ? null : cost * i.quantity, neverSold, suggestion: suggestFor({ group: i.group, quantity: i.quantity, idleDays, neverSold }) });
  }
  lines.sort((a, b) => (b.valueCents ?? -1) - (a.valueCents ?? -1) || b.idleDays * b.quantity - a.idleDays * a.quantity || a.label.localeCompare(b.label, "es"));
  return {
    days, lines,
    units: lines.reduce((s, l) => s + l.quantity, 0),
    valueCents: lines.reduce((s, l) => s + (l.valueCents ?? 0), 0),
    unpriced: lines.filter((l) => l.valueCents == null).length,
  };
}

/** «hace 74 días» / «nunca ha salido (74 días)». */
export function idleLabel(l: Pick<DeadLine, "idleDays" | "neverSold">): string {
  return l.neverSold ? `Nunca ha salido · ${l.idleDays} días` : `Última salida hace ${l.idleDays} días`;
}
