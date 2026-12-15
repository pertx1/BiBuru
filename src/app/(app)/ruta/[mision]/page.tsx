import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, ChevronLeft, Lightbulb, Sigma } from "lucide-react";
import { GuideSteps, MissionToggle } from "@/components/ruta/ruta-controls";
import { buttonVariants } from "@/components/ui/button";
import { getContext } from "@/lib/context";
import { formatDate } from "@/lib/dates";
import { resolveHref, resolveMission } from "@/lib/ruta/catalog";
import { MISSION_BY_ID, TIP_LABELS, type TipKind } from "@/lib/ruta/missions";
import { loadRuta } from "@/lib/ruta/service";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ mision: string }> }) {
  const { mision } = await params;
  return { title: MISSION_BY_ID.get(mision)?.title ?? "Misión" };
}

const TIP_ICON: Record<TipKind, typeof Lightbulb> = { truco: Lightbulb, error: AlertTriangle, numeros: Sigma };

/** Detalle de una misión: guía paso a paso (marcable), consejos y botón a la pantalla de BiBuru donde se hace. */
export default async function MisionPage({ params }: { params: Promise<{ mision: string }> }) {
  const { mision } = await params;
  if (!MISSION_BY_ID.has(mision)) notFound();
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const d = await loadRuta({ db: supabase, workspaceId, userId, timezone });
  const flat = d.view.stages.flatMap((s, si) => s.missions.map((m) => ({ ...m, stage: s.title, stageIndex: si })));
  const i = flat.findIndex((m) => m.id === mision);
  const inRoute = i >= 0 ? flat[i] : null;
  const m = inRoute ?? (() => {
    const r = resolveMission(mision, d.business?.kind ?? null)!;
    return { ...r, done: false, doneOn: null, auto: !!r.check, link: resolveHref(r.href, d.business?.id ?? null), stepsDone: d.steps[mision] ?? [], stage: null, stageIndex: -1 };
  })();
  const prev = i > 0 ? flat[i - 1] : null;
  const next = i >= 0 && i < flat.length - 1 ? flat[i + 1] : null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link href="/ruta" className="-ml-2 flex min-h-11 w-fit items-center gap-1 px-2 text-sm text-muted hover:text-foreground"><ChevronLeft className="size-4" aria-hidden />Tu ruta</Link>
      <header>
        {m.stage && <p className="text-sm text-muted">Etapa {m.stageIndex + 1} · {m.stage}</p>}
        <h1 className="mt-1 font-display text-[2rem] leading-tight md:text-[2.4rem]">{m.title}</h1>
        <p className="mt-2 text-[15px] text-muted">{m.why}</p>
        {m.done && <p className="mt-2 text-sm text-good">Hecha{m.doneOn ? ` el ${formatDate(m.doneOn)}` : ""}.</p>}
        {!m.done && m.auto && <p className="mt-2 text-sm text-muted">Se marca sola cuando lo hagas en BiBuru. Si ya lo hiciste en otro sitio, márcala tú.</p>}
      </header>

      <div className="flex flex-wrap gap-2">
        <Link href={m.link} className={buttonVariants({ variant: "primary" })}>{m.cta}<ArrowRight className="size-4" aria-hidden /></Link>
        <MissionToggle mission={m.id} done={m.done} auto={m.auto} />
      </div>

      <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-medium">Paso a paso</h2>
        <GuideSteps mission={m.id} steps={m.guide.steps} initial={m.stepsDone.filter((s) => s < m.guide.steps.length)} />
      </section>

      <section className="flex flex-col gap-2">
        {m.guide.tips.map((t, k) => {
          const Icon = TIP_ICON[t.kind];
          return (
            <div key={k} className={cn("flex gap-3 rounded-2xl border border-border p-4 text-[15px] leading-snug md:text-sm", t.kind === "numeros" ? "bg-surface-2" : "bg-surface")}>
              <Icon className={cn("mt-0.5 size-5 shrink-0", t.kind === "error" ? "text-bad" : "text-accent")} aria-hidden />
              <p><b className="font-semibold">{TIP_LABELS[t.kind]}.</b> {t.text}</p>
            </div>
          );
        })}
      </section>

      {(prev || next) && (
        <nav className="flex justify-between gap-2" aria-label="Misiones">
          {prev ? <Link href={`/ruta/${prev.id}`} className={buttonVariants({ variant: "ghost" })}><ArrowLeft className="size-4" aria-hidden /><span className="max-w-[9rem] truncate sm:max-w-none">{prev.title}</span></Link> : <span />}
          {next && <Link href={`/ruta/${next.id}`} className={buttonVariants({ variant: "ghost" })}><span className="max-w-[9rem] truncate sm:max-w-none">{next.title}</span><ArrowRight className="size-4" aria-hidden /></Link>}
        </nav>
      )}
    </div>
  );
}
