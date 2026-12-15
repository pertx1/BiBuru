"use client";

import { CheckSquare, FileText, Link2, Mic, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { acceptInboxAsNote, acceptInboxAsTask, discardInbox, restoreInbox, retryClassification } from "@/app/(app)/bandeja/actions";
import { ProposalCard, RetryAi } from "./proposal-card";
import type { Proposal } from "@/lib/ai/classify";
import { EmptyState } from "@/components/empty/empty-state";
import { useCapture } from "./capture-provider";
import { useToast } from "@/components/ui/toast";
import { formatDate, todayISO } from "@/lib/dates";
import type { InboxItem } from "@/lib/notes/data";
import { extractUrl } from "@/lib/notes/url";
import { dueLabel } from "@/lib/tasks/format";
import { parseQuickTask } from "@/lib/tasks/quick-parse";
import { describeRecurrence } from "@/lib/tasks/recurrence";

function when(iso: string, today: string) {
  const d = new Date(iso);
  const day = todayISO(d);
  const t = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(d);
  if (day === today) return `hoy ${t}`;
  // Ayer y los días de este año sin el año: «ayer 19:38», «12 dic 19:38».
  const y = new Date(`${today}T12:00:00Z`); y.setUTCDate(y.getUTCDate() - 1);
  if (day === y.toISOString().slice(0, 10)) return `ayer ${t}`;
  if (day.slice(0, 4) === today.slice(0, 4)) return `${new Date(`${day}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "")} ${t}`;
  return `${formatDate(day)} ${t}`;
}

export function InboxList({ items, today, nowTime, businesses = [], categories = [], aiEnabled = false }: { items: InboxItem[]; today: string; nowTime: string; businesses?: { id: string; name: string }[]; categories?: string[]; aiEnabled?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [, start] = useTransition();
  const [gone, setGone] = useState<string[]>([]);
  const capture = useCapture();
  const visible = useMemo(() => items.filter((i) => !gone.includes(i.id)), [items, gone]);

  function act(item: InboxItem, kind: "task" | "note" | "discard") {
    setGone((g) => [...g, item.id]);
    start(async () => {
      const r = kind === "task" ? await acceptInboxAsTask(item.id) : kind === "note" ? await acceptInboxAsNote(item.id) : await discardInbox(item.id);
      if (!r.ok) { setGone((g) => g.filter((x) => x !== item.id)); toast({ message: r.error }); return; }
      const created = ("created" in r ? r.created : undefined) as { kind: "task" | "note"; id: string } | undefined;
      toast({
        message: kind === "task" ? "Convertida en tarea" : kind === "note" ? "Guardada como nota" : "Descartada", actionLabel: "Deshacer",
        onAction: () => { setGone((g) => g.filter((x) => x !== item.id)); void restoreInbox(item.id, created).then(() => router.refresh()); },
      });
      router.refresh();
    });
  }

  if (visible.length === 0) {
    return (
      <EmptyState title="Bandeja" highlight="vacía" buru="breathe"
        text="Todo lo que apuntes con el botón + aparecerá aquí, con la propuesta de Buru de dónde va."
        primary={{ label: "Apuntar algo", onClick: capture.open, icon: <Plus className="size-4" aria-hidden /> }} />
    );
  }
  const btn = "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-sm font-semibold md:min-h-9";
  return (
    <ul className="flex flex-col gap-3">
      {visible.map((item) => {
        const url = extractUrl(item.raw_text);
        const q = parseQuickTask(item.raw_text, today, nowTime);
        const due = q.date ? dueLabel(q.date, q.time, today).text : "";
        const proposed = item.status === "proposed" && !!item.proposal;
        return (
          <li key={item.id} className="rounded-xl border border-border bg-surface p-4">
            <p className="whitespace-pre-wrap break-words text-[17px] font-semibold leading-snug">«{item.raw_text}»</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              {item.source === "voice" ? <Mic className="size-3.5" aria-hidden /> : url ? <Link2 className="size-3.5" aria-hidden /> : null}
              {when(item.captured_at, today)}
              {item.status === "processing" && " · Buru lo está mirando…"}
            </p>
            {!url && !proposed && (due || q.recurrence) && (
              <p className="mt-2 text-xs text-muted">Como tarea: <span className="font-medium text-foreground">{q.title}</span>{due && <> · {due}</>}{q.recurrence && <> · {describeRecurrence(q.recurrence)}</>}</p>
            )}
            {proposed && (
              <ProposalCard id={item.id} text={item.raw_text} proposal={item.proposal as unknown as Proposal} businesses={businesses} categories={categories} />
            )}
            {item.status === "pending" && aiEnabled && !url && <RetryAi id={item.id} error={item.ai_last_error} onRetry={retryClassification} />}
            {proposed ? (
              <p className="mt-1 flex flex-wrap items-center gap-x-1 text-xs text-muted">
                O guárdalo como
                <button type="button" onClick={() => act(item, "task")} className="min-h-11 rounded-full px-2 font-semibold text-accent md:min-h-8">tarea</button>·
                <button type="button" onClick={() => act(item, "note")} className="min-h-11 rounded-full px-2 font-semibold text-accent md:min-h-8">nota</button>
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => act(item, "task")} className={btn}><CheckSquare className="size-4" aria-hidden /> Tarea</button>
                <button type="button" onClick={() => act(item, "note")} className={btn}><FileText className="size-4" aria-hidden /> Nota</button>
                <button type="button" onClick={() => act(item, "discard")} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted hover:text-danger md:min-h-9"><Trash2 className="size-4" aria-hidden /> Descartar</button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
