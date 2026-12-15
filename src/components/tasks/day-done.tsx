import { CalendarPlus, ListChecks } from "lucide-react";
import { EmptyState } from "@/components/empty/empty-state";

/**
 * «Día cerrado» (pantallas-a/025): cuando en Hoy no queda nada pendiente. Con tareas hechas hoy celebra con Buru y tres
 * cifras (hechas hoy, mañana y racha); sin ninguna hecha, solo dice que el día está despejado. Todo con datos reales.
 */
export function DayDone({ doneToday, tomorrow, tomorrowFirst, streak, newHref }: {
  doneToday: number; tomorrow: number; tomorrowFirst: string | null; streak: number | null; newHref: string;
}) {
  const next = tomorrow === 0 ? "Mañana no tienes nada apuntado."
    : `Mañana tienes ${tomorrow}${tomorrowFirst ? `, la primera a las ${tomorrowFirst.slice(0, 5)}` : ""}.`;
  const actions = {
    primary: { label: "Planear mañana", href: `${newHref}${newHref.includes("?") ? "&" : "?"}fecha=manana`, icon: <CalendarPlus className="size-4" aria-hidden /> },
    secondary: { label: "Ver hechas", href: "/tareas?f=hechas", icon: <ListChecks className="size-4" aria-hidden /> },
  };
  if (doneToday === 0) {
    return <EmptyState title="Hoy está" highlight="despejado" text={`No tienes nada para hoy. ${next}`} buru="breathe" actionsRow {...actions} />;
  }
  const stats: [number, string][] = [[doneToday, doneToday === 1 ? "hecha hoy" : "hechas hoy"], [tomorrow, "para mañana"]];
  if (streak && streak > 1) stats.push([streak, "días seguidos"]);
  return (
    <div className="relative">
      <span className="absolute top-0 right-0 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-good tabular-nums">{doneToday} de {doneToday}</span>
      <EmptyState title="Día" highlight="cerrado" titleAs="h2" buru="breathe" actionsRow {...actions}
        text={`Has hecho ${doneToday === 1 ? "la tarea de hoy" : `las ${doneToday} tareas de hoy`}. ${next}`}>
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(0,1fr))] divide-x divide-border rounded-2xl border border-border bg-surface py-3.5">
          {stats.map(([n, l]) => (
            <div key={l} className="flex flex-col items-center gap-0.5 px-2">
              <dt className="order-2 text-[13px] text-muted">{l}</dt>
              <dd className="font-display text-3xl tabular-nums">{n}</dd>
            </div>
          ))}
        </dl>
      </EmptyState>
    </div>
  );
}
