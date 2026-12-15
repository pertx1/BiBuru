import type { BufferDay } from "@/lib/content/buffer";
import { cn } from "@/lib/utils";

const DOW = ["L", "M", "X", "J", "V", "S", "D"];
const STATUS_LABEL: Record<BufferDay["status"], string> = { covered: "cubierto", draft: "solo borrador", gap: "hueco", rest: "descanso" };

/** Tira de días del colchón: lleno = cubierto, medio = borrador, vacío = hueco, rayado = descanso. Sin estado: sirve en servidor y cliente. */
export function BufferStrip({ days, compact = false }: { days: BufferDay[]; compact?: boolean }) {
  return (
    <ol className="flex gap-1" aria-label="Días del colchón">
      {days.map((d) => {
        const dow = (new Date(`${d.day}T12:00:00Z`).getUTCDay() + 6) % 7;
        return (
          <li key={d.day} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${d.day.split("-").reverse().join("/")}: ${STATUS_LABEL[d.status]}${d.count ? ` (${d.count})` : ""}`}>
            <span
              className={cn(
                "block w-full rounded-full border",
                compact ? "h-2" : "h-2.5",
                d.status === "covered" && "border-transparent bg-accent dark:bg-[var(--accent-text)]",
                d.status === "draft" && "border-accent bg-transparent",
                d.status === "gap" && "border-dashed border-bad bg-transparent",
                d.status === "rest" && "buffer-rest border-border",
              )}
              aria-hidden
            />
            {!compact && <span className="text-[11px] tabular-nums text-muted">{DOW[dow]}{+d.day.slice(8, 10)}</span>}
            <span className="sr-only">{d.day.split("-").reverse().join("/")}: {STATUS_LABEL[d.status]}</span>
          </li>
        );
      })}
    </ol>
  );
}
