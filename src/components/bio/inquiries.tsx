"use client";

import { Archive, Mail } from "lucide-react";
import { useState, useTransition } from "react";
import { setInquiryStatus } from "@/app/(app)/bio/actions";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type Inquiry = { id: string; name: string; email: string; company: string | null; message: string; budget: string | null; status: string; created_at: string };

const fmt = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" });

/** Propuestas que llegan por «Trabaja conmigo». Se contestan por correo; archivar las quita de la lista. */
export function Inquiries({ items: initial }: { items: Inquiry[] }) {
  const [items, setItems] = useState(initial);
  const [, start] = useTransition();
  const toast = useToast();
  if (!items.length) return null;
  const mark = (id: string, status: "seen" | "archived") => {
    const prev = items;
    setItems((xs) => (status === "archived" ? xs.filter((x) => x.id !== id) : xs.map((x) => (x.id === id ? { ...x, status } : x))));
    start(async () => {
      const r = await setInquiryStatus(id, status);
      if (!r.ok) { setItems(prev); toast({ message: r.error }); }
      else if (status === "archived") toast({ message: "Propuesta archivada", actionLabel: "Deshacer", onAction: () => { setItems(prev); start(async () => { await setInquiryStatus(id, "seen"); }); } });
    });
  };
  return (
    <section id="propuestas" className="mt-8 scroll-mt-20" aria-labelledby="inq-title">
      <h2 id="inq-title" className="mb-3 font-display text-2xl">Propuestas de marcas</h2>
      <ul className="flex flex-col gap-3">
        {items.map((q) => (
          <li key={q.id} className={cn("rounded-[20px] border border-border bg-surface p-4", q.status === "new" && "border-accent")}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 truncate font-semibold">{q.company ? `${q.company} · ${q.name}` : q.name}</p>
              <span className="num shrink-0 text-xs text-muted">{fmt(q.created_at)}</span>
            </div>
            <p className="mt-2 whitespace-pre-line text-[15px]">{q.message}</p>
            {q.budget && <p className="mt-2 text-sm text-muted">Presupuesto: {q.budget}</p>}
            <div className="mt-3 flex gap-2">
              <a href={`mailto:${q.email}?subject=${encodeURIComponent("Tu propuesta de colaboración")}`} onClick={() => q.status === "new" && mark(q.id, "seen")}
                className="key-primary press inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold"><Mail className="size-4" strokeWidth={1.75} aria-hidden />Responder</a>
              <button type="button" onClick={() => mark(q.id, "archived")} className="press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium">
                <Archive className="size-4" strokeWidth={1.75} aria-hidden />Archivar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
