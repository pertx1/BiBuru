import Link from "next/link";
import { RotateCcw, Trophy, Zap } from "lucide-react";
import { HeartsBadge } from "@/components/learn/hearts";
import { LeagueCard } from "@/components/learn/league-card";
import { LearnPath } from "@/components/learn/learn-path";
import { PageHeader } from "@/components/layout/page-header";
import { Flame } from "@/components/ruta/streak-card";
import { getContext } from "@/lib/context";
import { COURSES } from "@/lib/learn/content";
import { loadLearn } from "@/lib/learn/service";
import { cn } from "@/lib/utils";

export const metadata = { title: "Aprender" };

/** Aprender: camino de lecciones cortas por curso, racha (la de la Ruta), XP, liga contra tu semana pasada y repaso. */
export default async function AprenderPage({ searchParams }: { searchParams: Promise<{ curso?: string }> }) {
  const [{ supabase, workspaceId, userId, timezone }, sp] = await Promise.all([getContext(), searchParams]);
  const d = await loadLearn({ db: supabase, workspaceId, userId, timezone }, sp.curso ?? null);
  return (
    <>
      <PageHeader title="Aprender" subtitle="Lecciones de 3 minutos para vender y crear mejor." />
      <div className="grid gap-6 md:grid-cols-[1fr_20rem] md:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          {/* Cifras: racha, XP y repaso */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1.5 pr-4 text-sm font-semibold">
              <Flame value={d.streak.current} dim={d.streak.current === 0} className="h-9 w-7 [--flame-num:0.8rem]" />
              {d.streak.current === 1 ? "1 día" : `${d.streak.current} días`}<span className="sr-only"> de racha</span>
            </span>
            <HeartsBadge hearts={d.hearts} showWait href={!d.hearts.unlimited && d.hearts.hearts < d.hearts.max ? "/aprender/repaso" : undefined} />
            <span className="flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-semibold">
              <Zap className="size-4 fill-current text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden /><span className="num">{d.xp.toLocaleString("es-ES")}</span> XP
            </span>
            <a href="#liga" className="flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-semibold md:hidden">
              <Trophy className="size-4 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden /><span className="num">{d.league.thisWeek}</span> XP esta semana
            </a>
            {d.due.length > 0 && (
              <Link href="/aprender/repaso" className="key-primary press flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold">
                <RotateCcw className="size-4" strokeWidth={1.75} aria-hidden /> Repasar fallos ({d.due.length})
              </Link>
            )}
          </div>

          {/* Cursos */}
          <nav aria-label="Cursos" className="flex flex-wrap gap-2">
            {COURSES.map((c) => (
              <Link key={c.id} href={`/aprender?curso=${c.id}`} scroll={false} aria-current={c.id === d.course.id ? "page" : undefined}
                className={cn("press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-medium md:min-h-9", c.id === d.course.id && "border-accent bg-accent text-accent-foreground")}>
                {c.short}{c.id === d.recommended && <span className={cn("text-[11px] font-semibold", c.id === d.course.id ? "text-white/85" : "text-[var(--accent-text)]")}>· para ti</span>}
              </Link>
            ))}
          </nav>
          <div>
            <h2 className="font-display text-2xl leading-tight">{d.course.title}</h2>
            <p className="mt-0.5 text-sm text-muted">{d.course.description}</p>
            {!d.full && <p className="mt-1 text-xs text-muted">En el plan gratis tienes la primera lección de cada curso. El resto, con Básico.</p>}
          </div>

          <LearnPath course={d.course} nodes={d.nodes} />
        </div>

        <aside className="flex flex-col gap-4 md:sticky md:top-6">
          <LeagueCard league={d.league} today={d.today} />
          <p className="px-1 text-xs text-muted">Cada lección cuenta para tu racha de la Ruta. Lo que falles vuelve en «Repasar fallos» al día siguiente, y luego cada vez más espaciado.{!d.hearts.unlimited && " Cada fallo cuesta una vida; se recarga una cada 5 horas, y un repaso sin fallos te devuelve una."}</p>
        </aside>
      </div>
    </>
  );
}
