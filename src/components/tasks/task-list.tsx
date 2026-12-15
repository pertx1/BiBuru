"use client";

import { AlarmClock, Boxes, Check, ChevronRight, ListChecks, Plus, Repeat, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { receiveForTask } from "@/app/(app)/negocios/stock-actions";
import { completeTask, moveToTomorrow, restoreDueDate, uncompleteTask } from "@/app/(app)/tareas/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import type { TaskWithSubs } from "@/lib/tasks/data";
import { relativeDay } from "@/lib/tasks/format";
import { PRIORITY_META } from "@/lib/tasks/priority";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/empty/empty-state";
import { usePendingDeletes } from "./pending-delete";
import { TaskSwipeRow } from "./task-swipe-row";

export type BizOption = { id: string; name: string; color: string; icon?: string };
type Group = { key: string; title: string; tone?: "danger"; tasks: TaskWithSubs[]; addHref?: string };

const HINT_KEY = "biburu:tareas-pista-deslizar";
const OUT_MS = 340; // lo que tarda la tarjeta en salir (task-out-*) antes de quitarla

/**
 * Lista de tareas como Antola con el aspecto de pantallas-a/018: cada tarea es una tarjeta de cristal; el círculo del color
 * de la prioridad completa (optimista, «¡Hecho! ✓» con «Deshacer» 5 s, se refresca a los ~700 ms y vuelve atrás si falla) y
 * la tarjeta abre el detalle `/tareas/<id>`. Con el dedo (animaciones-a/014 y 016): a la derecha descubre el verde «Hecha»
 * y la tarjeta sale; a la izquierda, el azul «Mañana» y sale hacia ese lado. Las borradas con «Deshacer» no se pintan.
 * `compact` (widgets de Inicio): una sola tarjeta con filas, sin pista ni cabeceras grandes.
 */
export function TaskList({ groups, businesses, today, empty, emptyNode, compact }: {
  groups: Group[]; businesses: BizOption[]; today: string; empty: { title: string; text?: string }; emptyNode?: React.ReactNode; compact?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [, start] = useTransition();
  const [done, setDone] = useState<Record<string, boolean>>({});   // estado optimista
  const [gone, setGone] = useState<string[]>([]);                  // movidas a mañana o completadas al deslizar
  const [leaving, setLeaving] = useState<Record<string, "right" | "left">>({});
  const [receiving, setReceiving] = useState<TaskWithSubs | null>(null);
  const [units, setUnits] = useState("");
  const [hint, setHint] = useState(false);
  const deleting = usePendingDeletes();
  const bizById = new Map(businesses.map((b) => [b.id, b]));
  const later = () => setTimeout(() => router.refresh(), 700);
  const unhide = (id: string) => setGone((g) => g.filter((x) => x !== id));

  // Pista «Desliza…» (018) solo la primera vez en el móvil; se guarda que ya se cerró (si el navegador deja).
  useEffect(() => {
    if (compact) return;
    let seen = false;
    try { seen = localStorage.getItem(HINT_KEY) === "1"; } catch { /* sin almacenamiento: se enseña */ }
    if (!seen) { const t = setTimeout(() => setHint(true), 0); return () => clearTimeout(t); }
  }, [compact]);
  const closeHint = () => { setHint(false); try { localStorage.setItem(HINT_KEY, "1"); } catch { /* da igual */ } };

  /** La tarjeta sale hacia un lado y luego se quita (o se queda si no hay animación). */
  function slideOut(id: string, side: "right" | "left", then: () => void) {
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { then(); return; }
    setLeaving((l) => ({ ...l, [id]: side }));
    setTimeout(() => { then(); setLeaving((l) => { const n = { ...l }; delete n[id]; return n; }); }, OUT_MS);
  }

  function toggle(t: TaskWithSubs, swiped = false) {
    const wasDone = done[t.id] ?? t.status === "done";
    setDone((s) => ({ ...s, [t.id]: !wasDone }));
    if (swiped && !wasDone) slideOut(t.id, "right", () => setGone((g) => [...g, t.id]));
    start(async () => {
      if (wasDone) {
        const r = await uncompleteTask(t.id);
        if (!r.ok) { setDone((s) => ({ ...s, [t.id]: true })); toast({ message: r.error }); return; }
        toast({ message: "Marcada como pendiente", durationMs: 3000 });
        later();
        return;
      }
      const r = await completeTask(t.id);
      if (!r.ok) { setDone((s) => ({ ...s, [t.id]: false })); unhide(t.id); toast({ message: r.error }); return; }
      if (t.external_key?.startsWith("stock:")) {
        // Tarea «Pedir …» de Stock: se tacha como cualquier otra (como en BATU); si quieres, apuntas lo que ha llegado.
        toast({ message: "¡Hecho! ✓", actionLabel: "Apuntar unidades", durationMs: 5000, onAction: () => { setUnits(String(t.stock_missing || "")); setReceiving(t); } });
      } else {
        toast({
          message: "¡Hecho! ✓", actionLabel: "Deshacer", durationMs: 5000,
          onAction: () => { setDone((s) => ({ ...s, [t.id]: false })); unhide(t.id); void uncompleteTask(t.id).then(() => router.refresh()); },
        });
      }
      later();
    });
  }

  function tomorrow(t: TaskWithSubs) {
    slideOut(t.id, "left", () => setGone((g) => [...g, t.id]));
    start(async () => {
      const r = await moveToTomorrow(t.id);
      if (!r.ok) { unhide(t.id); toast({ message: r.error }); return; }
      toast({ message: "Pasada a mañana", actionLabel: "Deshacer", durationMs: 5000, onAction: () => { unhide(t.id); void restoreDueDate(t.id, r.previous).then(() => router.refresh()); } });
      later();
    });
  }

  const visible = groups.map((g) => ({ ...g, tasks: g.tasks.filter((t) => !gone.includes(t.id) && !deleting.has(t.id)) })).filter((g) => g.tasks.length > 0 || (g.addHref && !compact));
  if (!visible.some((g) => g.tasks.length > 0) && !groups.some((g) => g.addHref)) {
    if (emptyNode) return <>{emptyNode}</>;
    return compact ? (
      <div className="rounded-xl border border-dashed border-border p-4 text-center">
        <p className="font-semibold">{empty.title}</p>
        {empty.text && <p className="mt-1 text-sm text-muted">{empty.text}</p>}
      </div>
    ) : (
      <EmptyState size="inline" buru="breathe" title={empty.title} text={empty.text} />
    );
  }

  return (
    <>
      <div className={cn("flex flex-col", compact ? "gap-5" : "gap-6")}>
        {visible.map((g) => (
          <section key={g.key} id={g.addHref ? `dia-${g.key}` : undefined} aria-label={g.title || "Tareas"} className="scroll-mt-24">
            {g.title && (compact ? (
              <h2 className={cn("mb-2 flex items-baseline gap-1.5 px-4 text-[15px] font-semibold", g.tone === "danger" ? "text-danger" : "text-foreground")}>{g.title}<span className="font-normal text-muted">{g.tasks.length}</span></h2>
            ) : (
              <div className="mb-2.5 flex items-baseline justify-between gap-3 px-1">
                <h2 className={cn("font-display text-[1.375rem] leading-tight", g.tone === "danger" ? "text-danger" : "text-foreground")}>{g.title}</h2>
                {g.addHref ? (
                  <Link href={g.addHref} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent md:min-h-9"><Plus className="size-4" aria-hidden />Añadir</Link>
                ) : (
                  <span className="text-sm text-muted tabular-nums">{g.tasks.length} {g.tone === "danger" ? (g.tasks.length === 1 ? "vencida" : "vencidas") : g.key === "done" ? (g.tasks.length === 1 ? "hecha" : "hechas") : g.tasks.length === 1 ? "pendiente" : "pendientes"}</span>
                )}
              </div>
            ))}
            {g.tasks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted">Nada este día.</p>
            ) : (
              <ul className={cn(compact ? "overflow-hidden rounded-xl bg-surface [&>li+li_a]:shadow-[inset_0_1px_0_var(--border)]" : "flex flex-col gap-2.5")}>
                {g.tasks.map((t) => {
                  const isDone = done[t.id] ?? t.status === "done";
                  const prio = PRIORITY_META[t.priority] ?? PRIORITY_META[2];
                  const biz = t.business_id ? bizById.get(t.business_id) : undefined;
                  const subDone = t.subtasks.filter((s) => s.done).length;
                  const overdue = !!t.due_date && t.due_date < today && !isDone;
                  return (
                    <TaskSwipeRow key={t.id} joined={compact} leaving={leaving[t.id] ?? null} rightUndo={isDone} rightLabel={isDone ? "Pendiente" : "Hecha"}
                      onRight={() => toggle(t, true)} onLeft={isDone ? undefined : () => tomorrow(t)}>
                      <button type="button" onClick={() => toggle(t)} aria-pressed={isDone} aria-label={isDone ? `Marcar «${t.title}» como pendiente` : `Completar «${t.title}» (prioridad ${prio.label.toLowerCase()})`}
                        className={cn("flex shrink-0 items-center justify-center", compact ? "w-12" : "w-14")}>
                        <span className={cn("task-check flex items-center justify-center rounded-full border-2 transition-colors", compact ? "size-6" : "size-7", prio.ring, isDone && "is-done border-good bg-good text-background")}>
                          {isDone && <Check className="size-4" strokeWidth={3} aria-hidden />}
                        </span>
                      </button>
                      <Link href={`/tareas/${t.id}`} className={cn("flex min-w-0 flex-1 flex-col justify-center gap-0.5 pr-4", compact ? "min-h-14 py-2.5 active:bg-fill md:hover:bg-fill" : "min-h-[4.25rem] py-3")}>
                        <span className={cn("truncate leading-snug", compact ? "text-[17px]" : "text-[17px] font-semibold", isDone && "font-normal text-muted line-through")}>{t.title}</span>
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-muted">
                          {t.due_date && <span className={cn(overdue && "font-medium text-danger")}>{relativeDay(t.due_date, today)}</span>}
                          {t.due_time && <span className="num">{t.due_time.slice(0, 5)}</span>}
                          {biz && <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full" style={{ backgroundColor: biz.color }} aria-hidden />{biz.name}</span>}
                          {t.external_key?.startsWith("stock:") && <span className="inline-flex items-center gap-0.5 rounded-full bg-fill px-1.5 font-medium"><Boxes className="size-3" aria-hidden />Stock</span>}
                          {t.subtasks.length > 0 && <span className="inline-flex items-center gap-0.5 tabular-nums"><ListChecks className="size-3.5" aria-hidden />{subDone}/{t.subtasks.length}</span>}
                          {t.repeat !== "none" && <Repeat className="size-3.5" aria-label="Se repite" />}
                          {t.remind_at && !isDone && <AlarmClock className="size-3.5" aria-label="Con recordatorio" />}
                        </span>
                      </Link>
                    </TaskSwipeRow>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
        {hint && (
          <div className="flex items-center gap-2 rounded-xl border border-border bg-surface py-2 pr-2 pl-4 text-sm md:hidden">
            <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
            <p className="flex-1">Desliza a la <b>derecha</b> para completar y a la <b>izquierda</b> para posponer.</p>
            <button type="button" onClick={closeHint} aria-label="Cerrar la pista" className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted"><X className="size-4" aria-hidden /></button>
          </div>
        )}
      </div>
      <Sheet open={!!receiving} onClose={() => setReceiving(null)} title="¿Cuántas unidades han entrado?">
        {receiving && (
          <form className="flex flex-col gap-3" onSubmit={(e) => {
            e.preventDefault();
            const t = receiving;
            start(async () => {
              setReceiving(null);
              const r = await receiveForTask({ taskId: t.id, units: Math.max(0, parseInt(units, 10) || 0) });
              toast({ message: r.ok ? "Entrada apuntada en Stock ✔" : r.error });
              router.refresh();
            });
          }}>
            <p className="text-sm text-muted">{receiving.title}: se sumarán al stock.</p>
            <Input inputMode="numeric" value={units} onChange={(e) => setUnits(e.target.value)} aria-label="Unidades que han entrado" autoFocus />
            <Button type="submit">Apuntar entrada</Button>
          </form>
        )}
      </Sheet>
    </>
  );
}
