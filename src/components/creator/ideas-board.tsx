"use client";

import { ChevronRight, ExternalLink, Lightbulb, Lock, Plus, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { deleteIdea, ideaFromTemplateAction, ideaToDraft, quickIdea, saveIdea, type IdeaInput } from "@/app/(app)/redes/idea-actions";
import { EmptyState } from "@/components/empty/empty-state";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { countByStatus, FORMAT_LABELS, hasScript, IDEA_FORMATS, IDEA_LABELS, IDEA_NETWORKS, IDEA_STATUSES, parseTags, type IdeaStatus } from "@/lib/ideas/status";
import type { ScriptTemplate } from "@/lib/ideas/templates";
import { cn } from "@/lib/utils";

export type IdeaRow = {
  id: string; business_id: string | null; title: string; notes: string | null; network: string | null; format: string | null; tags: string[]; status: string;
  hook: string | null; body: string | null; cta: string | null; template_id: string | null; deal_id: string | null; post_id: string | null; created_at: string; updated_at: string;
};
const NET_LABELS: Record<string, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", otra: "Otra" };
const STATUS_TONE: Record<IdeaStatus, string> = { idea: "border-border text-muted", guion: "border-accent/50 text-[var(--accent-text)]", grabado: "border-accent/50 text-[var(--accent-text)]", programado: "border-good/50 text-good" };

/**
 * Banco de ideas y guiones: apuntar una idea en segundos, filtrar por estado, escribir el guion (gancho, desarrollo, llamada
 * a la acción) y «Pasar a borrador» (publicación con fecha en el calendario). Plantillas por tipo de negocio (plan Básico).
 */
export function IdeasBoard({ ideas, hidden, templates, templatesUnlocked, canAdd, deals, businessId, contentHref, today, lockedNode, limitNode }: {
  ideas: IdeaRow[]; hidden: number; templates: ScriptTemplate[]; templatesUnlocked: boolean; canAdd: boolean;
  deals: { id: string; brand: string }[]; businessId: string | null; contentHref: string; today: string;
  /** Muro de pago de las plantillas y del límite de ideas (plan gratis). */
  lockedNode?: React.ReactNode; limitNode?: React.ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState("");
  const [filter, setFilter] = useState<IdeaStatus | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const counts = countByStatus(ideas);
  const shown = ideas.filter((i) => !filter || i.status === filter);
  const current = ideas.find((i) => i.id === open) ?? null;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) { input.current?.focus(); return; }
    start(async () => {
      const r = await quickIdea({ title: t, businessId });
      if (!r.ok) { toast(upgradeToast(r, router)); return; }
      setTitle("");
      toast({ message: "Idea guardada", actionLabel: "Escribir guion", onAction: () => r.id && setOpen(r.id) });
      router.refresh();
    });
  };
  const applyTemplate = (t: ScriptTemplate) => start(async () => {
    const r = await ideaFromTemplateAction(t.id, businessId);
    if (!r.ok) { toast(upgradeToast(r, router)); return; }
    router.refresh();
    if (r.id) setOpen(r.id);
  });

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={add} className="flex gap-2" aria-label="Apuntar una idea">
        <label htmlFor="idea-quick" className="sr-only">Nueva idea</label>
        <Input ref={input} id="idea-quick" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} placeholder="Apunta una idea para un vídeo…" autoComplete="off" enterKeyHint="done" disabled={!canAdd} className="min-w-0 flex-1" />
        <Button type="submit" disabled={pending || !canAdd} aria-label="Guardar idea"><Plus className="size-4" strokeWidth={1.75} aria-hidden /><span className="hidden sm:inline">Guardar</span></Button>
      </form>
      {hidden > 0 ? lockedNode : !canAdd && limitNode}

      {ideas.length === 0 ? (
        <EmptyState size="inline" buru="think" title="Tu banco de" highlight="ideas"
          text="Cuando se te ocurra algo, apúntalo arriba en un segundo. Luego le escribes el gancho, lo grabas y lo pasas al calendario." />
      ) : (
        <section aria-labelledby="ideas-title" className="flex flex-col gap-3">
          <h2 id="ideas-title" className="sr-only">Tus ideas</h2>
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0" role="group" aria-label="Filtrar por estado">
            {IDEA_STATUSES.map((s) => (
              <button key={s} type="button" onClick={() => setFilter(filter === s ? null : s)} aria-pressed={filter === s}
                className={cn("flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-sm md:min-h-9", filter === s && "border-accent bg-accent text-accent-foreground")}>
                {IDEA_LABELS[s]} <span className="tabular-nums opacity-80">{counts[s]}</span>
              </button>
            ))}
          </div>
          {shown.length ? (
            <ul className="flex flex-col gap-2">
              {shown.map((i) => (
                <li key={i.id}>
                  <button type="button" onClick={() => setOpen(i.id)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-left transition-transform duration-[var(--dur-micro)] active:scale-[0.99]">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{i.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted">
                        {[i.format ? FORMAT_LABELS[i.format as keyof typeof FORMAT_LABELS] : null, i.network ? NET_LABELS[i.network] : null, hasScript(i) ? "con guion" : null, ...i.tags.slice(0, 3).map((t) => `#${t}`)].filter(Boolean).join(" · ") || "Sin guion todavía"}
                      </span>
                    </span>
                    <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold", STATUS_TONE[i.status as IdeaStatus])}>{IDEA_LABELS[i.status as IdeaStatus] ?? i.status}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">Ninguna en «{filter ? IDEA_LABELS[filter] : ""}».</p>}
        </section>
      )}

      <details className="group" open={ideas.length === 0 && templatesUnlocked}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 font-display text-xl [&::-webkit-details-marker]:hidden">
          <ChevronRight className="size-5 transition-transform group-open:rotate-90" strokeWidth={1.75} aria-hidden />
          Plantillas de <span className="text-accent">guion</span>{!templatesUnlocked && <Lock className="ml-1 size-4 text-muted" strokeWidth={1.75} aria-label="Bloqueadas" />}
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          {!templatesUnlocked && lockedNode}
          <ul className="grid gap-2 md:grid-cols-2">
            {templates.map((t) => (
              <li key={t.id} className="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-3">
                <div className="flex items-start gap-2">
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{t.title} <span className="text-xs font-normal text-muted">· {FORMAT_LABELS[t.format]}</span></p>
                    <p className="text-xs text-muted">{t.why}</p>
                  </div>
                </div>
                <p className={cn("rounded-xl bg-fill px-3 py-2 text-sm", !templatesUnlocked && "select-none blur-[3px]")} aria-hidden={!templatesUnlocked}>«{t.hook}»</p>
                <Button variant="secondary" className="self-start" disabled={pending || !templatesUnlocked || !canAdd} onClick={() => applyTemplate(t)}>Usar plantilla</Button>
              </li>
            ))}
          </ul>
        </div>
      </details>

      {current && <IdeaSheet key={current.id} idea={current} deals={deals} contentHref={contentHref} today={today} onClose={() => { setOpen(null); router.refresh(); }} />}
    </div>
  );
}

function IdeaSheet({ idea, deals, contentHref, today, onClose }: { idea: IdeaRow; deals: { id: string; brand: string }[]; contentHref: string; today: string; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    title: idea.title, notes: idea.notes ?? "", network: idea.network ?? "", format: idea.format ?? "", tags: idea.tags.join(", "), status: idea.status as IdeaStatus,
    hook: idea.hook ?? "", body: idea.body ?? "", cta: idea.cta ?? "", dealId: idea.deal_id ?? "",
  });
  const [when, setWhen] = useState({ date: today, time: "" });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const payload = (): IdeaInput => ({ id: idea.id, ...f, network: f.network as IdeaInput["network"], format: f.format as IdeaInput["format"], tags: parseTags(f.tags), businessId: idea.business_id });
  const open = (postId: string) => `${contentHref}${contentHref.includes("?") ? "&" : "?"}abrir=${postId}`;

  const save = () => start(async () => {
    setError(null);
    const r = await saveIdea(payload());
    if (!r.ok) { setError(r.error); return; }
    toast({ message: "Idea guardada" });
    onClose();
  });
  const toDraft = () => start(async () => {
    setError(null);
    const s = await saveIdea(payload());
    if (!s.ok) { setError(s.error); return; }
    const r = await ideaToDraft({ id: idea.id, date: when.date, time: when.time || null });
    if (!r.ok) { setError(r.error); return; }
    toast({ message: "Borrador creado en tu calendario" });
    router.push(open(r.postId));
  });

  return (
    <Sheet open onClose={onClose} title="Idea" variant="panel">
      <div className="flex flex-col gap-4 text-sm">
        <Field label="Título" htmlFor="id-title"><Input id="id-title" value={f.title} maxLength={140} onChange={(e) => set("title", e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Estado" htmlFor="id-status"><Select id="id-status" value={f.status} onChange={(e) => set("status", e.target.value as IdeaStatus)}>{IDEA_STATUSES.map((s) => <option key={s} value={s}>{IDEA_LABELS[s]}</option>)}</Select></Field>
          <Field label="Formato" htmlFor="id-format"><Select id="id-format" value={f.format} onChange={(e) => set("format", e.target.value)}><option value="">Sin decidir</option>{IDEA_FORMATS.map((x) => <option key={x} value={x}>{FORMAT_LABELS[x]}</option>)}</Select></Field>
          <Field label="Red" htmlFor="id-net"><Select id="id-net" value={f.network} onChange={(e) => set("network", e.target.value)}><option value="">Cualquiera</option>{IDEA_NETWORKS.map((x) => <option key={x} value={x}>{NET_LABELS[x]}</option>)}</Select></Field>
          <Field label="Colaboración" htmlFor="id-deal"><Select id="id-deal" value={f.dealId} onChange={(e) => set("dealId", e.target.value)}><option value="">Ninguna</option>{deals.map((d) => <option key={d.id} value={d.id}>{d.brand}</option>)}</Select></Field>
        </div>
        <Field label="Etiquetas (separadas por comas)" htmlFor="id-tags"><Input id="id-tags" value={f.tags} maxLength={400} onChange={(e) => set("tags", e.target.value)} placeholder="tutorial, verano" autoComplete="off" /></Field>
        <div role="group" aria-labelledby="id-script" className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3">
          <h3 id="id-script" className="font-display text-lg">Guion</h3>
          <Field label="Gancho (los 2 primeros segundos)" htmlFor="id-hook" hint="Lo primero que se ve y se oye. Una frase que haga parar el dedo."><Textarea id="id-hook" value={f.hook} maxLength={300} rows={2} onChange={(e) => set("hook", e.target.value)} /></Field>
          <Field label="Desarrollo" htmlFor="id-body"><Textarea id="id-body" value={f.body} maxLength={3000} rows={5} onChange={(e) => set("body", e.target.value)} placeholder="Plano a plano: qué enseñas y qué dices." /></Field>
          <Field label="Llamada a la acción" htmlFor="id-cta"><Textarea id="id-cta" value={f.cta} maxLength={300} rows={2} onChange={(e) => set("cta", e.target.value)} placeholder="Qué quieres que hagan: guardar, comentar, escribirte…" /></Field>
        </div>
        <Field label="Notas" htmlFor="id-notes"><Textarea id="id-notes" value={f.notes} maxLength={4000} rows={3} onChange={(e) => set("notes", e.target.value)} /></Field>
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        <Button disabled={pending} onClick={save}>Guardar</Button>

        <section aria-labelledby="id-draft" className="flex flex-col gap-2 border-t border-border pt-4">
          <h3 id="id-draft" className="font-display text-lg">Pasar a <span className="text-accent">borrador</span></h3>
          {idea.post_id ? (
            <Link href={open(idea.post_id)} className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-[var(--accent-text)]"><ExternalLink className="size-4" strokeWidth={1.75} aria-hidden /> Ver su publicación</Link>
          ) : <p className="text-xs text-muted">Crea la publicación en tu calendario con el texto del guion. Luego subes el vídeo y la programas.</p>}
          <div className="grid grid-cols-2 items-end gap-2 [&>*]:min-w-0">
            <Field label="Día" htmlFor="id-date"><Input id="id-date" type="date" value={when.date} min={today} onChange={(e) => setWhen({ ...when, date: e.target.value })} /></Field>
            <Field label="Hora (opcional)" htmlFor="id-time"><Input id="id-time" type="time" value={when.time} onChange={(e) => setWhen({ ...when, time: e.target.value })} /></Field>
          </div>
          <Button variant="secondary" className="self-start" disabled={pending || !when.date} onClick={toDraft}>
            <Send className="size-4" strokeWidth={1.75} aria-hidden /> {idea.post_id ? "Mover el borrador a ese día" : "Pasar a borrador"}
          </Button>
        </section>

        <Button variant="ghost" className="self-start text-bad" disabled={pending} onClick={() => { if (confirm("¿Borrar esta idea? Su publicación, si la tiene, se queda.")) start(async () => { const r = await deleteIdea(idea.id); if (!r.ok) toast({ message: r.error }); onClose(); }); }}>
          <Trash2 className="size-4" strokeWidth={1.75} aria-hidden /> Borrar idea
        </Button>
      </div>
    </Sheet>
  );
}

/** Aviso de un error de acción; si lo bloquea el plan, con «Ver planes». */
function upgradeToast(r: { error: string; upgrade?: string }, router: { push: (href: string) => void }) {
  return r.upgrade ? { message: r.error, actionLabel: "Ver planes", onAction: () => router.push(`/planes?f=${r.upgrade}`) } : { message: r.error };
}
