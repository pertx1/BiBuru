import { EmptyState } from "@/components/empty/empty-state";
import { LessonPlayer } from "@/components/learn/lesson-player";
import { getContext } from "@/lib/context";
import { nowLocal } from "@/lib/dates";
import { EXERCISE_BY_ID } from "@/lib/learn/content";
import { dueReview } from "@/lib/learn/engine";
import { readProgress } from "@/lib/learn/service";

export const metadata = { title: "Repasar fallos" };

/** Repaso espaciado: hasta 10 ejercicios fallados que tocan hoy. Gratis también (solo repasa lo que ya hiciste). */
export default async function RepasoPage() {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const { progress } = await readProgress({ db: supabase, workspaceId, userId, timezone });
  const ids = dueReview(progress.review, nowLocal(new Date(), timezone).date, (id) => EXERCISE_BY_ID.has(id));
  if (!ids.length) {
    return <div className="py-6"><EmptyState title="Nada que repasar" highlight="hoy" buru="sleep" text="Lo que falles en una lección vuelve aquí al día siguiente, y luego cada vez más espaciado." primary={{ label: "Volver al camino", href: "/aprender" }} /></div>;
  }
  return <LessonPlayer mode="review" title="Repasar fallos" exercises={ids.map((id) => EXERCISE_BY_ID.get(id)!.exercise)} />;
}
