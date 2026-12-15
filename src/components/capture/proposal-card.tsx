"use client";

import { Check, Pencil, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { acceptProposal, discardInbox, restoreInbox } from "@/app/(app)/bandeja/actions";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { KINDS, type Kind } from "@/lib/ai/kinds";
import type { Proposal } from "@/lib/ai/classify";
import { formatDate } from "@/lib/dates";
import { formatEUR } from "@/lib/money";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<Kind, string> = { task: "Tarea", note: "Nota", idea: "Idea", expense: "Gasto", order: "Pedido", event: "Evento", goal: "Objetivo", link: "Enlace" };
type Biz = { id: string; name: string };

/** Propuesta de la IA para una captura: se acepta con un toque, se corrige o se descarta. Dinero: siempre «Confirmar». */
export function ProposalCard({ id, text, proposal, businesses, categories }: { id: string; text: string; proposal: Proposal; businesses: Biz[]; categories: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Proposal>(proposal);
  const [error, setError] = useState<string | null>(null);
  const money = proposal.kind === "expense" || proposal.kind === "order";

  const accept = (p?: Proposal) =>
    start(async () => {
      const r = await acceptProposal(id, p);
      if (!r.ok) { setError(r.error); return; }
      setEditing(false);
      toast({ message: money ? `${KIND_LABEL[proposal.kind]} guardado` : `Guardado como ${KIND_LABEL[(p ?? proposal).kind].toLowerCase()}`, actionLabel: "Deshacer", onAction: () => void restoreInbox(id, r.created).then(() => router.refresh()) });
      router.refresh();
    });

  const p = proposal;
  const biz = p.business;
  const head = [KIND_LABEL[p.kind], biz, p.date ? `${formatDate(p.date)}${p.time ? ` ${p.time}` : ""}` : null].filter(Boolean).join(" · ");
  const detail = p.kind === "expense" && p.expense ? `${formatEUR(Math.round(p.expense.amount_eur * 100))} · ${p.expense.concept ?? p.title}${p.expense.category ? ` · ${p.expense.category}` : ""}`
    : p.kind === "order" && p.order ? `${p.order.items.map((i) => `${i.quantity}× ${i.product}`).join(", ")}${p.order.customer ? ` · ${p.order.customer}` : ""}` : p.title;
  const pct = Math.round(Math.max(0, Math.min(1, p.confidence)) * 100);
  const round = "flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface";
  return (
    <div className="mt-3">
      {/* Propuesta de Buru (085): qué sería, dónde y con qué seguridad; el dinero va en ámbar y siempre se confirma. */}
      <div className={cn("flex items-start gap-2.5 rounded-2xl px-3 py-2.5", money ? "bg-[rgb(245_166_35/0.16)] dark:bg-[rgb(245_166_35/0.14)]" : "bg-fill")}>
        <Sparkles className={cn("mt-0.5 size-4 shrink-0", money ? "text-[#a35c00] dark:text-[#ffc46b]" : "text-accent")} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{head}</p>
          {detail && <p className="truncate text-sm text-muted">{detail}</p>}
          {p.kind === "order" && p.order && p.order.items.some((i) => i.unit_price_eur !== null) && <p className="text-xs text-muted">Total: {formatEUR(Math.round(p.order.items.reduce((s, i) => s + i.quantity * (i.unit_price_eur ?? 0), 0) * 100))}</p>}
          {p.tags.length > 0 && <p className="mt-0.5 text-xs text-muted">{p.tags.map((t) => `#${t}`).join(" ")}</p>}
        </div>
        <span className={cn("shrink-0 text-xs tabular-nums", p.confidence < 0.6 ? "font-semibold text-danger" : "text-muted")} title="Seguridad de la propuesta">{pct} %</span>
      </div>
      {p.confidence < 0.6 && <p className="mt-1.5 text-xs text-foreground">Poco segura: revísala antes de aceptar.</p>}
      {error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}
      <div className="mt-3 flex items-center gap-2">
        {money && <p className="min-w-0 flex-1 text-xs text-muted">Los gastos y pedidos los confirmas tú antes de guardarse.</p>}
        <button type="button" aria-label="Descartar" title="Descartar" disabled={pending} className={cn(round, "text-muted hover:text-danger", !money && "mr-auto")}
          onClick={() => start(async () => { await discardInbox(id); toast({ message: "Descartada", actionLabel: "Deshacer", onAction: () => void restoreInbox(id).then(() => router.refresh()) }); router.refresh(); })}><Trash2 className="size-4" aria-hidden /></button>
        <button type="button" aria-label="Corregir" title="Corregir" disabled={pending} className={round} onClick={() => { setDraft(proposal); setEditing(true); }}><Pencil className="size-4" aria-hidden /></button>
        <button type="button" onClick={() => accept()} disabled={pending} className="key-primary inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold"><Check className="size-4" aria-hidden /> {money ? "Confirmar" : "Aceptar"}</button>
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Corregir propuesta">
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); accept(draft); }}>
          <p className="rounded-lg bg-surface-2 p-2 text-xs text-muted">Captura original: {text}</p>
          <Field label="Tipo" htmlFor="pc-kind"><Select id="pc-kind" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Kind })}>{KINDS.filter((k) => k !== "link" || draft.kind === "link").map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</Select></Field>
          <Field label="Título" htmlFor="pc-title"><Input id="pc-title" value={draft.title} maxLength={200} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required /></Field>
          <Field label="Negocio" htmlFor="pc-biz"><Select id="pc-biz" value={draft.business ?? ""} onChange={(e) => setDraft({ ...draft, business: e.target.value || null })}><option value="">Ninguno</option>{businesses.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}</Select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha" htmlFor="pc-date"><Input id="pc-date" type="date" value={draft.date ?? ""} onChange={(e) => setDraft({ ...draft, date: e.target.value || null })} /></Field>
            <Field label="Hora" htmlFor="pc-time"><Input id="pc-time" type="time" value={draft.time ?? ""} onChange={(e) => setDraft({ ...draft, time: e.target.value || null })} /></Field>
          </div>
          {draft.kind === "expense" && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Importe (€)" htmlFor="pc-amt"><Input id="pc-amt" inputMode="decimal" value={draft.expense?.amount_eur ?? ""} onChange={(e) => setDraft({ ...draft, expense: { amount_eur: Number(e.target.value.replace(",", ".")) || 0, concept: draft.expense?.concept ?? null, category: draft.expense?.category ?? null, supplier: draft.expense?.supplier ?? null, payment_method: draft.expense?.payment_method ?? null } })} /></Field>
              <Field label="Categoría" htmlFor="pc-cat"><Select id="pc-cat" value={draft.expense?.category ?? ""} onChange={(e) => draft.expense && setDraft({ ...draft, expense: { ...draft.expense, category: e.target.value || null } })}><option value="">Sin categoría</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
            </div>
          )}
          <Field label="Etiquetas (separadas por comas)" htmlFor="pc-tags"><Input id="pc-tags" value={draft.tags.join(", ")} onChange={(e) => setDraft({ ...draft, tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 6) })} /></Field>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <Button type="submit" disabled={pending}><Check className="size-4" aria-hidden /> Guardar así</Button>
        </form>
      </Sheet>
    </div>
  );
}

export function RetryAi({ id, error, onRetry }: { id: string; error: string | null; onRetry: (id: string) => Promise<{ ok: boolean; error?: string }> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
      {error ? `La IA no pudo clasificarla (${error.slice(0, 60)}).` : "Sin clasificar por la IA."}
      <button type="button" disabled={pending} onClick={() => start(async () => { const r = await onRetry(id); setMsg(r.ok ? null : (r.error ?? "Error")); router.refresh(); })} className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent md:min-h-9"><RotateCcw className="size-3" aria-hidden /> Reintentar</button>
      {msg && <span role="alert" className="text-danger">{msg}</span>}
    </p>
  );
}
