import { EmptyState } from "@/components/empty/empty-state";
import { LessonPlayer } from "@/components/learn/lesson-player";
import { getContext } from "@/lib/context";
import { nowLocal } from "@/lib/dates";
import { EXERCISE_BY_ID } from "@/lib/learn/content";
import { heartsOf, heartsUnlimited, readProgress, reviewSession } from "@/lib/learn/service";

export const metadata = { title: "Repasar" };

/**
 * Repaso espaciado: hasta 10 ejercicios fallados que tocan hoy. Gratis también (solo repasa lo que ya hiciste).
 * Si no toca nada y te faltan vidas: práctica de 5 ejercicios ya vistos; sin fallos, devuelve una vida. Aquí fallar no quita vidas.
 */
export default async function RepasoPage() {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const [{ progress }, unlimited] = await Promise.all([readProgress({ db: supabase, workspaceId, userId, timezone }), heartsUnlimited()]);
  const hearts = heartsOf(progress, unlimited);
  const { ids, practice } = reviewSession(progress, nowLocal(new Date(), timezone).date, hearts);
  if (!ids.length) {
    return <div className="py-6"><EmptyState title="Nada que repasar" highlight="hoy" buru="sleep" text="Lo que falles en una lección vuelve aquí al día siguiente, y luego cada vez más espaciado." primary={{ label: "Volver al camino", href: "/aprender" }} /></div>;
  }
  return <LessonPlayer mode="review" title={practice ? "Practicar para ganar una vida" : "Repasar fallos"} exercises={ids.map((id) => EXERCISE_BY_ID.get(id)!.exercise)} hearts={unlimited ? undefined : hearts} />;
}
