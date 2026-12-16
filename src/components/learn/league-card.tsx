import { Trophy } from "lucide-react";
import type { League } from "@/lib/learn/engine";

const DAYS = ["L", "M", "X", "J", "V", "S", "D"];

/** Liga semanal contra tu propia semana anterior (no hay datos de otras personas, y no se inventan). */
export function LeagueCard({ league, today }: { league: League; today: string }) {
  const max = Math.max(league.thisWeek, league.lastWeek, 1);
  const msg = league.lastWeek === 0 && league.thisWeek === 0
    ? "Haz una lección y empieza tu primera semana."
    : league.beat ? "Ya has superado tu semana pasada. ¡Sigue así!"
    : `Te faltan ${league.toBeat} XP para superar tu semana pasada${league.daysLeft > 0 ? ` (quedan ${league.daysLeft} ${league.daysLeft === 1 ? "día" : "días"})` : ""}.`;
  return (
    <section id="liga" className="scroll-mt-20 rounded-[22px] border border-border bg-surface p-4" aria-labelledby="ln-league">
      <div className="flex items-center gap-2">
        <Trophy className="size-5 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden />
        <h2 id="ln-league" className="font-semibold">Tu liga semanal</h2>
        <span className="ml-auto text-xs text-muted">tú contra tu semana pasada</span>
      </div>
      <dl className="mt-3 grid gap-2">
        {[{ k: "Esta semana", v: league.thisWeek, main: true }, { k: "Semana pasada", v: league.lastWeek, main: false }].map((r) => (
          <div key={r.k} className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-2 text-sm">
            <dt className={r.main ? "font-medium" : "text-muted"}>{r.k}</dt>
            <dd className="h-3 overflow-hidden rounded-full bg-fill" aria-hidden>
              <div className={`anim-grow-x h-full rounded-full ${r.main ? "key-primary" : "bg-[var(--color-contour)]"}`} style={{ width: `${Math.round((100 * r.v) / max)}%` }} />
            </dd>
            <dd className="num text-right font-semibold">{r.v} XP</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">{msg}</p>
      <ol className="mt-3 grid grid-cols-7 gap-1 text-center" aria-label="XP de cada día de esta semana">
        {league.days.map((d, i) => (
          <li key={d.day} className="flex flex-col items-center gap-1">
            <span className={`flex size-8 items-center justify-center rounded-full text-[11px] font-semibold ${d.xp > 0 ? "key-primary text-white" : d.day === today ? "border-2 border-accent text-[var(--accent-text)]" : "bg-fill text-muted"}`}>{d.xp > 0 ? d.xp : ""}</span>
            <span className="text-[11px] text-muted">{DAYS[i]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
