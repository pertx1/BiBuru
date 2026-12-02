/**
 * Ahorro personal (lógica pura, con tests). Dinero en céntimos; fechas ISO «de pared» (Europe/Madrid).
 *   Caja = beneficio neto de todos los negocios (desde el principio) + ingresos personales − gastos personales
 *   («me pago» ya está dentro del beneficio: se guarda solo como nota, no suma)
 *   Ahorro = lo apartado en las huchas · Disponible = Caja − Ahorro
 */
import { endOfMonth } from "@/lib/dates";

export type JarStatus = "active" | "paused" | "achieved" | "archived";
export type Jar = { id: string; name: string; emoji: string | null; target_cents: number | null; target_date: string | null; status: JarStatus; notes?: string | null; sort_order?: number };
export type Totals = { profit: number; income: number; expense: number; saved: number };

export function savingsTotals(t: Totals) {
  const caja = t.profit + t.income - t.expense;
  return { caja, saved: t.saved, available: caja - t.saved };
}

/** 1.234,50 € (con punto de miles siempre, también en 4 cifras). */
const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", useGrouping: "always" });
export const euros = (cents: number) => eur.format(cents / 100);

/**
 * Cuántas veces queda «apartar» antes de la fecha: los finales de mes desde hoy hasta la fecha objetivo (el del mes de la
 * fecha cuenta si la fecha es ese último día). Mínimo 1 si la fecha aún no ha pasado; 0 si ya pasó.
 */
export function monthsLeft(today: string, target: string): number {
  if (target < today) return 0;
  let n = 0;
  for (let end = endOfMonth(today); end <= target; end = endOfMonth(nextMonth(end))) n++;
  return Math.max(1, n);
}
const nextMonth = (iso: string) => { const y = +iso.slice(0, 4), m = +iso.slice(5, 7); return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`; };

export function jarStats(jar: Pick<Jar, "target_cents" | "target_date" | "status">, balance: number, today: string) {
  // Sin meta (p. ej. «Ahorro general»): solo cuenta lo apartado.
  if (jar.target_cents == null) return { balance, remaining: 0, pct: 0, reached: false, monthsLeft: null, perMonth: null, late: false };
  const remaining = Math.max(0, jar.target_cents - balance);
  const pct = jar.target_cents > 0 ? Math.min(100, Math.round((balance / jar.target_cents) * 1000) / 10) : 0;
  const months = jar.target_date ? monthsLeft(today, jar.target_date) : null;
  const perMonth = remaining > 0 && months ? Math.ceil(remaining / months) : null;
  return { balance, remaining, pct, reached: balance >= jar.target_cents, monthsLeft: months, perMonth, late: !!jar.target_date && jar.target_date < today && remaining > 0 };
}

/** La hucha del widget: la activa con la fecha objetivo más cercana (las que no tienen fecha, después; luego por orden). */
export function widgetJar<T extends Jar>(jars: T[]): T | null {
  const active = jars.filter((j) => j.status === "active" && j.target_cents != null);
  return active.sort((a, b) => (a.target_date ?? "9999").localeCompare(b.target_date ?? "9999") || (a.sort_order ?? 0) - (b.sort_order ?? 0))[0] ?? null;
}

/** Sugerencia del aviso mensual: la mitad del beneficio del mes (nada si no hay beneficio). */
export const suggestedSaving = (profitCents: number) => (profitCents > 0 ? Math.round(profitCents / 2) : 0);

export const isLastDayOfMonth = (iso: string) => endOfMonth(iso) === iso;

/** Comprobaciones de un movimiento de hucha. Devuelve el error en español o null. */
export function moveError(kind: "apartar" | "sacar", amount: number, ctx: { available: number; balance: number; status: JarStatus }): string | null {
  if (!Number.isInteger(amount) || amount <= 0) return "El importe tiene que ser mayor que 0.";
  if (ctx.status === "archived") return "Esta hucha está archivada.";
  if (kind === "apartar" && amount > ctx.available) return `Solo tienes ${euros(Math.max(0, ctx.available))} disponibles para apartar.`;
  if (kind === "sacar" && amount > ctx.balance) return `En esta hucha solo hay ${euros(ctx.balance)}.`;
  return null;
}

/** Estado tras un movimiento: llega al objetivo → conseguida; baja de él → vuelve a activa. La pausa se respeta. */
export function statusAfter(status: JarStatus, balance: number, target: number | null): JarStatus {
  if (status === "archived" || status === "paused" || target == null) return status;
  if (balance >= target) return "achieved";
  return status === "achieved" ? "active" : status;
}

/** Nombre de la hucha donde va lo apartado sin objetivo. */
export const GENERAL_JAR = "Ahorro general";

/**
 * Objetivo escrito a mano («AirPods Max 306 €», «iPhone 250», «Viaje»): nombre y, si lo trae al final, la meta en céntimos.
 */
export function parseGoal(raw: string): { name: string; target: number | null } {
  const t = raw.trim().replace(/\s+/g, " ");
  const m = t.match(/^(.*?)[\s:·-]+(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?\s*(?:€|eur(?:os)?)?$/i);
  if (!m || !m[1].trim()) return { name: t, target: null };
  const target = Number(m[2].replace(/\./g, "")) * 100 + (m[3] ? Number(m[3].padEnd(2, "0")) : 0);
  return { name: m[1].trim(), target: target > 0 ? target : null };
}
