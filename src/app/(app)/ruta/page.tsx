import Link from "next/link";
import { Check, ChevronRight, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { RoutePicker, StreakAlertToggle } from "@/components/ruta/ruta-controls";
import { ShareNumbers } from "@/components/ruta/share-numbers";
import { StreakCard } from "@/components/ruta/streak-card";
import { getContext } from "@/lib/context";
import { loadRuta } from "@/lib/ruta/service";
import { cn } from "@/lib/utils";

export const metadata = { title: "Tu ruta" };

/** Ruta guiada por etapas + racha real + «Compartir mis números». */
export default async function RutaPage() {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const d = await loadRuta({ db: supabase, workspaceId, userId, timezone });
  const v = d.view;
  return (
    <>
      <PageHeader title="Tu ruta" subtitle={v.route.promise} />
      <div className="grid gap-4 md:grid-cols-[1fr_20rem] md:items-start">
        <div className="flex flex-col gap-4">
          {/* Progreso y siguiente misión */}
          <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-2xl leading-tight">{v.route.title}</h2>
              <span className="num shrink-0 text-sm text-muted">{v.done}/{v.total}</span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-fill" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v.pct} aria-label="Progreso de la ruta">
              <div className="key-primary h-full rounded-full" style={{ width: `${v.pct}%` }} />
            </div>
            {v.next ? (
              <Link href={`/ruta/${v.next.id}`} data-tour="ruta-next" className="mt-4 flex min-h-11 items-center gap-3 rounded-2xl border border-border bg-surface-2 p-3">
                <Sparkles className="size-5 shrink-0 text-accent" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted">Siguiente misión</span>
                  <span className="block font-medium">{v.next.title}</span>
                </span>
                <ChevronRight className="size-4 text-muted" aria-hidden />
              </Link>
            ) : (
              <p className="mt-4 text-sm">Has terminado esta ruta. Elige otra abajo o comparte cómo te ha ido.</p>
            )}
          </section>

          {/* Etapas */}
          <ol className="flex flex-col gap-3">
            {v.stages.map((s, i) => {
              const open = i === v.current;
              return (
                <li key={s.id}>
                  <details open={open} className="group rounded-xl border border-border bg-surface">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold", s.complete ? "key-primary text-white" : i === v.current ? "border-2 border-accent text-accent" : "border border-[var(--color-contour)] text-muted")}>
                        {s.complete ? <Check className="size-4" aria-hidden /> : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-muted">Etapa {i + 1}</span>
                        <span className="block font-medium">{s.title}</span>
                      </span>
                      <span className="num text-sm text-muted">{s.done}/{s.total}</span>
                      <ChevronRight className="size-4 text-muted transition-transform group-open:rotate-90" aria-hidden />
                    </summary>
                    <ul className="flex flex-col border-t border-border">
                      {s.missions.map((m) => (
                        <li key={m.id} className="border-b border-border last:border-0">
                          <Link href={`/ruta/${m.id}`} className="flex min-h-11 items-start gap-3 px-4 py-3">
                            <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2", m.done ? "border-transparent bg-accent text-white" : "border-[var(--color-contour)]")}>
                              {m.done && <Check className="size-3" strokeWidth={3} aria-hidden />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className={cn("block text-[15px] font-medium md:text-sm", m.done && "text-muted")}>{m.title}</span>
                              <span className="block text-sm text-muted">{m.why}</span>
                              {!m.done && m.auto && <span className="mt-1 block text-xs text-muted">Se marca sola cuando lo hagas en BiBuru</span>}
                            </span>
                            <ChevronRight className="mt-1 size-4 shrink-0 text-muted" aria-hidden />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              );
            })}
          </ol>
          <div className="rounded-xl border border-border bg-surface p-4"><RoutePicker current={v.route.id} suggested={d.suggested} /></div>
        </div>

        <aside className="flex flex-col gap-4">
          <section className="rounded-xl border border-border bg-surface p-4 sm:p-5" data-tour="ruta-streak">
            <h2 className="mb-3 text-sm font-medium">Tu racha</h2>
            <StreakCard streak={d.streak} best={d.streak.bestEver} />
            <p className="mt-3 text-xs text-muted">Cuenta un día si apuntas algo (pedido, gasto, nota, captura, publicación), completas una tarea o haces una misión.</p>
            <div className="mt-2 border-t border-border pt-2"><StreakAlertToggle enabled={d.alertEnabled} /></div>
          </section>
          <section id="compartir" className="scroll-mt-20 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <h2 className="text-sm font-medium">Compartir mis números</h2>
            <p className="mb-3 mt-1 text-sm text-muted">Una imagen para historias o publicaciones con tus ventas, beneficio, pedidos y racha. Puedes ocultar los importes.</p>
            <ShareNumbers variant="primary" label="Crear tarjeta" />
          </section>
        </aside>
      </div>
    </>
  );
}
