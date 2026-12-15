/**
 * «Buru saluda» (pantallas-a/002) y el anillo del beneficio (006): lógica pura, sin Zod (la usan componentes de servidor
 * y sus tests). Las cifras llegan ya calculadas de las funciones de siempre (pedidos, cobros, tareas, stats_*).
 */
import { diffDays, endOfMonth } from "@/lib/dates";

export type BuruMoodName = "breathe" | "surprise" | "think" | "sleep";

/** Saludo según la hora local («de pared»): 6–14 buenos días, 14–21 buenas tardes, el resto buenas noches. */
export function salutation(time: string): string {
  const h = Number(time.slice(0, 2));
  return h >= 6 && h < 14 ? "Buenos días" : h >= 14 && h < 21 ? "Buenas tardes" : "Buenas noches";
}

/** Primer nombre para el saludo («Oier Etxeberria» → «Oier»); vacío si no hay. */
export const firstName = (name: string | null | undefined) => (name ?? "").trim().split(/\s+/)[0] ?? "";

export type GreetingFacts = {
  /** Pedidos «Sin hacer» y la fecha del más antiguo. */
  toMake: number; oldestToMake: string | null;
  /** Tareas de hoy y atrasadas sin hacer; la primera, para la acción. */
  tasks: number; firstTask: { id: string; title: string } | null;
  /** Lo que me deben y quién debe más. */
  dueCents: number; topDebtor: { customer: string; dueCents: number; days: number; href: string } | null;
  /** Próxima publicación programada (solo si la cuenta usa Redes). */
  nextPost: { id: string; title: string; when: string } | null;
  /** Primer negocio, para los enlaces a pedidos. */
  ordersHref: string;
};

export type GreetingAction = { key: string; kind: "orders" | "debt" | "task" | "post"; title: string; sub: string; href: string; value?: string; tone?: "bad" };

/** Las tres acciones de «Empieza por aquí», por orden de urgencia: hacer pedidos, cobrar, la primera tarea y lo siguiente que se publica. */
export function greetingActions(f: GreetingFacts, today: string, euros: (cents: number) => string): GreetingAction[] {
  const out: GreetingAction[] = [];
  if (f.toMake > 0) {
    const days = f.oldestToMake ? diffDays(f.oldestToMake, today) : 0;
    out.push({ key: "orders", kind: "orders", title: `Hacer ${f.toMake} ${f.toMake === 1 ? "pedido" : "pedidos"}`, value: String(f.toMake), href: f.ordersHref,
      sub: days <= 0 ? "El más antiguo es de hoy" : `El más antiguo es de hace ${days} ${days === 1 ? "día" : "días"}` });
  }
  if (f.topDebtor) {
    const d = f.topDebtor;
    out.push({ key: "debt", kind: "debt", title: `Cobrar a ${d.customer}`, value: euros(d.dueCents), tone: "bad", href: d.href,
      sub: d.days <= 0 ? "Desde hoy" : `Desde hace ${d.days} ${d.days === 1 ? "día" : "días"}` });
  }
  if (f.firstTask) out.push({ key: "task", kind: "task", title: f.firstTask.title, sub: f.tasks > 1 ? `Y ${f.tasks - 1} ${f.tasks === 2 ? "tarea más" : "tareas más"} para hoy` : "Tu tarea de hoy", href: `/tareas/${f.firstTask.id}` });
  if (f.nextPost) out.push({ key: "post", kind: "post", title: f.nextPost.title, sub: f.nextPost.when, href: `/redes?vista=contenido&abrir=${f.nextPost.id}` });
  return out.slice(0, 3);
}

/** Trozos del bocadillo: texto normal y cifras resaltadas (en azul, o en rojo si es deuda). */
export type Piece = { text: string; strong?: "accent" | "bad" };

export function greetingPieces(f: Pick<GreetingFacts, "toMake" | "tasks" | "dueCents">, euros: (cents: number) => string): Piece[] {
  const parts: Piece[][] = [];
  if (f.toMake > 0) parts.push([{ text: `${f.toMake} ${f.toMake === 1 ? "pedido" : "pedidos"}`, strong: "accent" }, { text: " sin hacer" }]);
  if (f.tasks > 0) parts.push([{ text: `${f.tasks} ${f.tasks === 1 ? "tarea" : "tareas"}`, strong: "accent" }]);
  if (f.dueCents > 0) parts.push([{ text: euros(f.dueCents), strong: "accent" }, { text: " por cobrar" }]);
  if (!parts.length) return [{ text: "Hoy lo tienes todo al día. Buen momento para adelantar algo." }];
  const out: Piece[] = [{ text: "Hoy tienes " }];
  parts.forEach((p, i) => {
    if (i > 0) out.push({ text: i === parts.length - 1 ? " y " : ", " });
    out.push(...p);
  });
  out.push({ text: "." });
  return out;
}

/** Estado de Buru en el saludo: duerme en horas de silencio, se sorprende si hoy han entrado pedidos y, si no, respira. */
export function greetingMood({ quiet, newOrdersToday }: { quiet: boolean; newOrdersToday: number }): BuruMoodName {
  if (quiet) return "sleep";
  return newOrdersToday > 0 ? "surprise" : "breathe";
}

// ------------------------------------------------------------------ anillo del beneficio (006)
/** Días del mes y día de hoy (fechas ISO de pared). */
export function monthProgress(today: string): { day: number; days: number; left: number } {
  const day = Number(today.slice(8, 10));
  const days = Number(endOfMonth(today).slice(8, 10));
  return { day, days, left: days - day };
}

/** «Si sigues así»: proyección lineal del mes a partir de lo que va (céntimos, redondeado a euros). null al empezar el mes (poca muestra). */
export function monthForecast(profitSoFar: number, today: string): number | null {
  const { day, days } = monthProgress(today);
  if (day < 3) return null;
  return Math.round((profitSoFar * days) / day / 100) * 100;
}

/** Porcentaje del anillo (0–100, nunca NaN). */
export const ringPct = (value: number, target: number) => (target > 0 ? Math.max(0, Math.min(100, (value / target) * 100)) : 0);
