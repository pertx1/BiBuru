import { Check, Snowflake } from "lucide-react";
import { daysLabel, nextMilestone, type Streak } from "@/lib/ruta/streak";
import { cn } from "@/lib/utils";

const DAYS = ["L", "M", "X", "J", "V", "S", "D"];

/** Llama de la racha (la misma del onboarding). */
export function Flame({ value, className, dim }: { value: number; className?: string; dim?: boolean }) {
  return (
    <div className={cn("relative shrink-0", className)} aria-hidden>
      <svg viewBox="0 0 120 150" className={cn("absolute inset-0 size-full drop-shadow-[0_10px_18px_rgb(25_81_252/0.45)]", dim && "opacity-45 grayscale")}>
        <defs>
          <linearGradient id="ruta-flame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fd2ff" /><stop offset="0.55" stopColor="#3781fc" /><stop offset="1" stopColor="#1440d0" /></linearGradient>
        </defs>
        <path d="M62 4c6 26 34 40 40 72 6 34-16 66-42 66S14 116 16 86c2-20 14-30 20-44 4 14 10 20 16 22-4-20 0-42 10-60z" fill="url(#ruta-flame)" stroke="rgb(255 255 255 / 0.7)" strokeWidth="2" />
        <path d="M40 40c-6 10-14 20-14 36" fill="none" stroke="rgb(255 255 255 / 0.65)" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <span className="absolute inset-x-0 bottom-[16%] text-center font-display text-[length:var(--flame-num,2rem)] leading-none text-white tabular-nums">{value}</span>
    </div>
  );
}

/** Mensaje corto según el estado de la racha. */
export function streakMessage(s: Streak): string {
  if (s.current === 0) return s.activeToday ? "Hoy ya cuenta." : "Apunta algo hoy y empieza tu racha.";
  if (s.activeToday) return `Hoy ya cuenta. Próximo hito: ${daysLabel(nextMilestone(s.current))}.`;
  return s.freezeLeft ? "Hoy aún no has apuntado nada. Si se te pasa, se gasta el congelador de la semana." : "Hoy aún no has apuntado nada y ya gastaste el congelador: apunta algo antes de medianoche.";
}

/** Racha: llama con los días, los puntos de la semana (L–D) y el congelador. */
export function StreakCard({ streak, best, compact }: { streak: Streak; best: number; compact?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <Flame value={streak.current} dim={streak.current === 0} className={compact ? "h-16 w-13 [--flame-num:1.35rem]" : "h-24 w-20 [--flame-num:2rem]"} />
        <div className="min-w-0">
          <p className="font-display text-2xl leading-tight">{streak.current > 0 ? daysLabel(streak.current) : "Sin racha"}<span className="sr-only"> de racha</span></p>
          <p className={cn("text-sm", streak.atRisk ? "text-bad" : "text-muted")}>{streakMessage(streak)}</p>
          {!compact && <p className="mt-1 text-xs text-muted">Mejor racha: {daysLabel(best)}</p>}
        </div>
      </div>
      <ol className="flex justify-between gap-1 rounded-[18px] border border-border bg-surface-2 px-2 py-2" aria-label="Esta semana">
        {streak.week.map((d, i) => (
          <li key={d.day} className="flex flex-col items-center gap-1 text-xs text-muted">
            <span className={cn("flex size-8 items-center justify-center rounded-full",
              d.mark === "active" && "key-primary text-white",
              d.mark === "frozen" && "bg-sky-500/15 text-sky-600 dark:text-sky-300",
              d.mark === "missed" && "opacity-35",
              (d.mark === "today" || d.mark === "future") && "border border-dashed border-[var(--color-contour)]",
            )} title={d.mark === "frozen" ? "Congelado" : undefined}>
              {d.mark === "active" && <Check className="size-4" aria-hidden />}
              {d.mark === "frozen" && <Snowflake className="size-4" aria-hidden />}
              <span className="sr-only">{{ active: "con actividad", frozen: "congelado", missed: "sin actividad", today: "hoy, pendiente", future: "por llegar" }[d.mark]}</span>
            </span>
            {DAYS[i]}
          </li>
        ))}
      </ol>
      <p className="flex items-center gap-1.5 text-xs text-muted"><Snowflake className="size-3.5" aria-hidden />{streak.freezeLeft ? "Congelador de esta semana disponible: un día sin apuntar no rompe la racha." : "Congelador de esta semana gastado. Vuelve el lunes."}</p>
    </div>
  );
}
