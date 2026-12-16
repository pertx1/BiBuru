import "./learn.css";
import Link from "next/link";
import { Check, Crown, Lock, Star } from "lucide-react";
import type { PathNode } from "@/lib/learn/engine";
import type { Course } from "@/lib/learn/types";
import { cn } from "@/lib/utils";

/** Desplazamiento en zigzag de cada nodo (px), como el camino de Duolingo. */
const ZIGZAG = [0, 46, 70, 46, 0, -46, -70, -46];

/**
 * Camino del curso: por unidades, nodos redondos que zigzaguean. Hecho = azul con check; actual = azul con anillo que late
 * y «Empezar» encima; bloqueado = gris con candado; de pago = gris con corona (lleva al muro de pago).
 */
export function LearnPath({ course, nodes }: { course: Course; nodes: PathNode[] }) {
  let n = 0;
  return (
    <div className="flex flex-col gap-8" data-tour="learn-path">
      {course.units.map((u, ui) => {
        const unitNodes = nodes.filter((x) => x.unitIndex === ui);
        const done = unitNodes.filter((x) => x.state === "done").length;
        return (
          <section key={u.id} aria-labelledby={`unit-${u.id}`}>
            <header className={cn("rounded-[22px] p-4", done === unitNodes.length && done > 0 ? "border border-border bg-surface" : "key-primary text-white")}>
              <p className={cn("text-xs font-semibold uppercase tracking-wide", done === unitNodes.length && done > 0 ? "text-muted" : "text-white/80")}>Unidad {ui + 1} · {done}/{unitNodes.length}</p>
              <h2 id={`unit-${u.id}`} className="mt-0.5 font-display text-[1.375rem] leading-tight">{u.title}</h2>
              <p className={cn("mt-0.5 text-sm", done === unitNodes.length && done > 0 ? "text-muted" : "text-white/85")}>{u.summary}</p>
            </header>
            <ol className="mt-8 flex flex-col items-center gap-9">
              {unitNodes.map((node) => {
                const i = n++;
                const x = ZIGZAG[i % ZIGZAG.length];
                return (
                  <li key={node.id} className="flex flex-col items-center" style={{ transform: `translateX(${x}px)` }}>
                    <NodeLink node={node} first={i === 0} />
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

function NodeLink({ node, first }: { node: PathNode; first: boolean }) {
  const { state } = node;
  const label = state === "done" ? `${node.title}, hecha${node.best !== null ? `, ${node.best} % de aciertos` : ""}` : state === "current" ? `${node.title}, empezar` : state === "paywall" ? `${node.title}, con el plan Básico` : `${node.title}, bloqueada`;
  const icon = state === "done" ? <Check className="size-8" strokeWidth={3} aria-hidden />
    : state === "current" ? <Star className="size-8 fill-current" strokeWidth={1.75} aria-hidden />
    : state === "paywall" ? <Crown className="size-7" strokeWidth={1.75} aria-hidden />
    : <Lock className="size-7" strokeWidth={1.75} aria-hidden />;
  const cls = cn("ln-node", state === "done" && "key-primary is-done", state === "current" && "key-primary is-on is-current", (state === "locked" || state === "paywall") && "is-off");
  const body = (
    <>
      {state === "current" && <span className="ln-start rounded-full border border-border bg-[var(--color-sheet)] px-3 py-1.5 text-sm font-bold text-[var(--accent-text)] shadow-[var(--card-shadow)]">Empezar</span>}
      {icon}
    </>
  );
  return (
    <>
      {state === "locked"
        ? <span className={cls} role="img" aria-label={label}>{body}</span>
        : <Link href={`/aprender/${node.id}`} className={cls} aria-label={label} data-tour={state === "current" || (first && state === "paywall") ? "learn-first" : undefined}>{body}</Link>}
      <span className={cn("mt-3 max-w-[10rem] text-balance text-center text-[13px] font-semibold leading-tight", state === "locked" || state === "paywall" ? "text-muted" : "text-foreground")}>{node.title}</span>
      {state === "paywall" && <span className="mt-1 text-[11px] font-semibold text-[var(--accent-text)]">Básico</span>}
    </>
  );
}
