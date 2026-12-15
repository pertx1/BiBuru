import { CalendarPlus, ListChecks } from "lucide-react";
import { EmptyState } from "@/components/empty/empty-state";

/**
 * «Día cerrado» (pantallas-a/025): cuando en Hoy no queda nada pendiente. Con tareas hechas hoy celebra con Buru y lo
 * cuenta en una frase (hechas hoy, mañana y racha); sin ninguna hecha, solo dice que el día está despejado. Cada cifra sale
 * una sola vez (16/12: sin la insignia «N de N» ni la fila de cifras, que repetían la frase).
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
  const done = doneToday === 1 ? "Has hecho la tarea de hoy." : `Has hecho las ${doneToday} tareas de hoy.`;
  const run = streak && streak > 1 ? ` Llevas ${streak} días seguidos.` : "";
  return <EmptyState title="Día" highlight="cerrado" titleAs="h2" buru="breathe" actionsRow {...actions} text={`${done}${run} ${next}`} />;
}
