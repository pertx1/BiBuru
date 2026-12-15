import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { addDays } from "@/lib/dates";
import { cn } from "@/lib/utils";

const LETTERS = ["D", "L", "M", "X", "J", "V", "S"];

/**
 * Tira de los próximos 7 días con puntos por tarea (pantallas-a/022, «calendario mes», adaptado a la vista de 7 días de
 * Tareas: el mes entero está en Calendario). Cada día salta a su lista; hoy va en la cápsula azul.
 */
export function WeekStrip({ today, counts }: { today: string; counts: Record<string, number> }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  return (
    <div className="mb-6 rounded-xl border border-border bg-surface p-2">
      <ol className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const date = new Date(`${d}T00:00:00Z`);
          const n = counts[d] ?? 0;
          const isToday = d === today;
          return (
            <li key={d}>
              <a href={`#dia-${d}`} aria-label={`${n} ${n === 1 ? "tarea" : "tareas"} el ${date.getUTCDate()}`}
                className={cn("flex min-h-[4.25rem] flex-col items-center justify-center gap-0.5 rounded-2xl text-center", isToday ? "key-primary" : "hover:bg-fill")}>
                <span className={cn("text-xs font-medium", isToday ? "text-white/85" : "text-muted")}>{LETTERS[date.getUTCDay()]}</span>
                <span className="font-display text-lg leading-none tabular-nums">{date.getUTCDate()}</span>
                <span className="flex h-1.5 gap-0.5" aria-hidden>
                  {Array.from({ length: Math.min(n, 3) }, (_, i) => <i key={i} className={cn("size-1.5 rounded-full", isToday ? "bg-white" : "bg-accent")} />)}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
      <Link href="/calendario?v=mes" className="mt-1 flex min-h-11 items-center justify-center gap-1.5 rounded-full text-sm font-medium text-accent md:min-h-9">
        <CalendarDays className="size-4" aria-hidden /> Ver el mes en Calendario
      </Link>
    </div>
  );
}
