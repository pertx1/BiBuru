import { getFeatures } from "@/lib/features-server";
import { AlarmClock, ChevronDown, ChevronLeft, Pencil, Repeat } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BusinessIcon } from "@/components/businesses/business-icon";
import { PageHeader } from "@/components/layout/page-header";
import { DeleteTaskButton, SubtaskEditor, TaskQuickActions } from "@/components/tasks/task-detail";
import { TaskForm } from "@/components/tasks/task-form";
import { listBusinesses } from "@/lib/data";
import { nowLocal } from "@/lib/dates";
import { getNow, getTask, listGoals } from "@/lib/tasks/data";
import { whenLabel } from "@/lib/tasks/format";
import { PRIORITY_META, taskToFields } from "@/lib/tasks/input";
import { listCategories } from "@/lib/projects/data";
import { describeRepeat, type Repeat as RepeatKind } from "@/lib/tasks/repeat";
import { cn } from "@/lib/utils";

export const metadata = { title: "Tarea" };

const chip = "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-foreground";

/** Detalle de una tarea (adonde lleva la notificación): acciones rápidas, subtareas, edición y eliminar. */
export default async function TareaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [task, now, businesses, goals, categories] = await Promise.all([getTask(id), getNow(), listBusinesses(), listGoals({ status: "active" }), getFeatures().then((f) => (f.projects ? listCategories() : []))]);
  if (!task) notFound(); // no existe o es de otro espacio
  const done = task.status === "done";
  const biz = businesses.find((b) => b.id === task.business_id);
  const when = whenLabel(task.due_date, task.due_time, now.date);
  const overdue = !done && !!task.due_date && task.due_date < now.date;
  const remind = task.remind_at && !done ? nowLocal(new Date(task.remind_at), now.timezone) : null;
  const prio = PRIORITY_META[task.priority] ?? PRIORITY_META[2];
  const fields = taskToFields(task, now.timezone);

  return (
    <div className="mx-auto w-full max-w-xl">
      <Link href={biz ? `/tareas?f=${biz.id}` : "/tareas"} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted hover:text-foreground md:min-h-10"><ChevronLeft className="size-4" aria-hidden /> Tareas</Link>
      <PageHeader title={task.title} />
      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-2 text-sm">
        <span className={cn(chip, "font-semibold", prio.text)}>{prio.emoji} {prio.label}</span>
        {when && <span className={cn(chip, overdue && "font-semibold text-danger")}>{when}</span>}
        {biz && <span className={chip}><BusinessIcon name={biz.icon} color={biz.color} className="size-5 rounded-md" />{biz.name}</span>}
        {task.repeat !== "none" && <span className={chip}><Repeat className="size-4" aria-hidden />{describeRepeat(task.repeat as RepeatKind, task.repeat_days, task.due_date)}</span>}
        {remind && <span className={chip}><AlarmClock className="size-4" aria-hidden />Aviso {whenLabel(remind.date, remind.time, now.date)?.toLowerCase()}</span>}
        {done && <span className={cn(chip, "font-semibold text-good")}>Completada</span>}
      </div>
      {task.notes && <p className="mb-5 whitespace-pre-wrap rounded-xl border border-border bg-surface p-4 text-[15px]">{task.notes}</p>}

      <div className="flex flex-col gap-6">
        <TaskQuickActions id={task.id} done={done} />
        <SubtaskEditor taskId={task.id} subtasks={task.subtasks} />
        {/* El formulario completo, plegado: lo habitual (hecho, posponer, subtareas) ya está arriba a un toque. */}
        <details className="group rounded-xl border border-border bg-surface px-4 md:px-5">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2"><Pencil className="size-4 text-muted" aria-hidden /> Editar tarea</span>
            <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="pb-4 pt-2 md:pb-5">
            <TaskForm key={task.updated_at} taskId={task.id} initial={fields} categories={categories} businesses={businesses.map((b) => ({ id: b.id, name: b.name, color: b.color, icon: b.icon }))}
              goals={goals.map((g) => ({ id: g.id, title: g.title }))} today={now.date} returnTo={`/tareas/${task.id}`} />
          </div>
        </details>
        <DeleteTaskButton id={task.id} back={biz ? `/tareas?f=${biz.id}` : "/tareas"} />
      </div>
    </div>
  );
}
