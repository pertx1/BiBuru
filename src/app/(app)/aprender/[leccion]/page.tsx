import { notFound, redirect } from "next/navigation";
import { Paywall } from "@/components/billing/paywall";
import { LessonPlayer } from "@/components/learn/lesson-player";
import { OutOfHearts } from "@/components/learn/out-of-hearts";
import { getContext } from "@/lib/context";
import { LESSON_INDEX } from "@/lib/learn/content";
import { canOpen, canPlay } from "@/lib/learn/engine";
import { heartsOf, heartsUnlimited, learnFull, readProgress } from "@/lib/learn/service";

export async function generateMetadata({ params }: { params: Promise<{ leccion: string }> }) {
  const ref = LESSON_INDEX.get((await params).leccion);
  return { title: ref ? ref.lesson.title : "Lección" };
}

/**
 * Una lección: a pantalla completa. Si es de pago y la cuenta no la tiene, el muro de pago; si aún está cerrada, al camino;
 * sin vidas, «Te has quedado sin vidas» (las vidas se calculan aquí, con la hora del servidor).
 */
export default async function LeccionPage({ params }: { params: Promise<{ leccion: string }> }) {
  const ref = LESSON_INDEX.get((await params).leccion);
  if (!ref) notFound();
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const [{ progress }, full, unlimited] = await Promise.all([readProgress({ db: supabase, workspaceId, userId, timezone }), learnFull(), heartsUnlimited()]);
  const state = canOpen(ref.course, ref.lesson.id, progress.lessons, full);
  if (state === "locked") redirect(`/aprender?curso=${ref.course.id}`);
  if (state === "paywall") return <div className="py-6"><Paywall feature="learn" size="page" back={{ label: "Volver al camino", href: `/aprender?curso=${ref.course.id}` }} /></div>;
  const hearts = heartsOf(progress, unlimited);
  if (!canPlay(hearts)) return <div className="py-6"><OutOfHearts msToNext={hearts.msToNext} backHref={`/aprender?curso=${ref.course.id}`} /></div>;
  // Solo esta lección viaja al navegador (el resto del contenido se queda en el servidor).
  return <LessonPlayer mode="lesson" lessonId={ref.lesson.id} title={ref.lesson.title} exercises={ref.lesson.exercises} hearts={hearts} />;
}
