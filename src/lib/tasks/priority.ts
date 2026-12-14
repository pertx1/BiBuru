/** Prioridades de tareas (sin Zod: las usan componentes de cliente). Monocromo: rojo solo la alta. */
export const PRIORITIES = [3, 2, 1] as const;
export const PRIORITY_META: Record<number, { label: string; emoji: string; ring: string; text: string }> = {
  3: { label: "Alta", emoji: "🔴", ring: "border-danger", text: "text-danger" },
  2: { label: "Media", emoji: "🟡", ring: "border-foreground/60", text: "text-foreground" },
  1: { label: "Baja", emoji: "⚪", ring: "border-muted/60", text: "text-muted" },
};
