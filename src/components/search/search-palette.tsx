"use client";

import { CheckSquare, Euro, FileText, Search, ShoppingBag, Video, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { searchGlobal } from "@/app/(app)/buscar/actions";
import { saveNote } from "@/app/(app)/notas/actions";
import { createTaskQuick } from "@/app/(app)/tareas/actions";
import { EmptyState } from "@/components/empty/empty-state";
import { Buru } from "@/components/onboarding/buru";
import { useToast } from "@/components/ui/toast";
import type { SearchHit } from "@/lib/notes/data";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

export const OPEN_SEARCH_EVENT = "biburu:open-search";
const ICONS = { note: FileText, task: CheckSquare, order: ShoppingBag, expense: Euro, video: Video } as const;
const LABELS = { note: "Nota", task: "Tarea", order: "Pedido", expense: "Gasto", video: "Vídeo" } as const;
const GROUPS = { note: "Notas", task: "Tareas", order: "Pedidos", expense: "Gastos", video: "Vídeos" } as const;
const ORDER: SearchHit["kind"][] = ["note", "task", "order", "expense", "video"];
type Kind = SearchHit["kind"];

const clean = (t: string) => t.replace(/[#*_`>\[\]]/g, "").replace(/\s+/g, " ");
const escapeRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Resalta las palabras buscadas (por prefijo, sin distinguir mayúsculas) con `mark.hit` (090). */
function Hl({ text, q }: { text: string; q: string }) {
  const words = q.trim().split(/\s+/).filter((w) => w.length > 1).map(escapeRe);
  if (words.length === 0) return <>{text}</>;
  const re = new RegExp(`(${words.join("|")})`, "gi");
  return <>{text.split(re).map((part, i) => (i % 2 === 1 ? <mark key={i} className="hit">{part}</mark> : <Fragment key={i}>{part}</Fragment>))}</>;
}
/** El fragmento llega con <b>…</b> (ts_headline): se pinta como resaltado, nunca como HTML. */
function Snippet({ text }: { text: string }) {
  return <>{text.split(/<\/?b>/).map(clean).map((part, i) => (i % 2 === 1 ? <mark key={i} className="hit">{part}</mark> : <Fragment key={i}>{part}</Fragment>))}</>;
}

export function hitHref(h: SearchHit): string {
  switch (h.kind) {
    case "note": return `/notas/${h.id}`;
    case "task": return `/tareas?v=todas&abrir=${h.id}`;
    case "order": return h.business_id ? `/negocios/${h.business_id}/pedidos?abrir=${h.id}` : "/negocios";
    case "expense": return h.business_id ? `/negocios/${h.business_id}/gastos?abrir=${h.id}` : "/negocios";
    case "video": return `/favoritos?abrir=${h.id}`;
  }
}

/**
 * Buscador global (Ctrl/Cmd+K) con el aspecto de pantallas-b/090: campo de cristal, filtros por tipo con su recuento y
 * resultados agrupados con lo buscado resaltado. Sin resultados (099): Buru con la lupa y «O apúntalo ya» (tarea o nota).
 */
export function SearchPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [result, setResult] = useState<{ q: string; hits: SearchHit[] }>({ q: "", hits: [] });
  const [active, setActive] = useState(0);
  const [kind, setKind] = useState<Kind | "all">("all");
  const all = q.trim() ? result.hits : [];
  const hits = kind === "all" ? all : all.filter((h) => h.kind === kind);
  // Orden visual (agrupado) = orden del teclado.
  const ordered = ORDER.flatMap((k) => hits.filter((h) => h.kind === k));
  const loading = !!q.trim() && result.q !== q;
  const router = useRouter();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
      if (e.key === "Escape") setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener(OPEN_SEARCH_EVENT, onOpen); };
  }, []);

  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 30); }, [open]);

  useEffect(() => {
    if (!open || !q.trim()) return;
    const id = ++seq.current;
    const t = setTimeout(async () => {
      const r = await searchGlobal(q);
      if (id === seq.current) { setResult({ q, hits: r }); setActive(0); }
    }, 180);
    return () => clearTimeout(t);
  }, [q, open]);

  function close() { setOpen(false); }
  function go(h: SearchHit) {
    setOpen(false);
    setQ("");
    router.push(hitHref(h));
  }
  async function jot(what: "task" | "note") {
    const text = q.trim();
    if (!text) return;
    const r = what === "task" ? await createTaskQuick(text) : await saveNote({ title: text.slice(0, 200), body: "" });
    if (!r.ok) { toast({ message: r.error ?? "No se pudo guardar" }); return; }
    setOpen(false); setQ("");
    if (what === "note" && r.id) router.push(`/notas/${r.id}`);
    else { toast({ message: "Tarea añadida", durationMs: 2500 }); router.refresh(); }
  }

  if (!open) return null;
  const count = (k: Kind) => all.filter((h) => h.kind === k).length;
  const kinds = ORDER.filter((k) => count(k) > 0);
  const chip = (on: boolean) => cn("inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold md:min-h-9", on ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface");
  let n = -1;
  return (
    <div className="fixed inset-0 z-[60] bg-black/30 md:flex md:items-start md:justify-center md:p-4 md:pt-24" onClick={(e) => e.target === e.currentTarget && close()} role="presentation">
      <div role="dialog" aria-modal="true" aria-label="Buscar"
        className="capture-sheet flex h-dvh w-full flex-col px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] md:h-auto md:max-h-[75dvh] md:max-w-xl md:rounded-[24px] md:px-4 md:pt-4 md:shadow-2xl">
        <div className="flex items-center gap-2">
          <div className="flex min-h-14 flex-1 items-center gap-2.5 rounded-full border border-border bg-surface px-4 md:min-h-12">
            <Search className="size-5 shrink-0 text-muted" aria-hidden />
            <input
              ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setKind("all"); }} placeholder="Buscar en notas, tareas, pedidos y gastos…" aria-label="Buscar"
              enterKeyHint="search" className="min-h-12 min-w-0 flex-1 bg-transparent text-[17px] font-semibold outline-none placeholder:font-normal placeholder:text-muted md:min-h-10 md:text-base"
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, ordered.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
                if (e.key === "Enter" && ordered[active]) go(ordered[active]);
              }}
            />
            {q && <button type="button" onClick={() => { setQ(""); inputRef.current?.focus(); }} aria-label="Borrar la búsqueda" className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted"><X className="size-5" aria-hidden /></button>}
          </div>
          <button type="button" onClick={close} className="min-h-11 shrink-0 rounded-full px-2 text-sm font-semibold text-accent md:hidden">Cerrar</button>
          <kbd className="hidden rounded border border-border px-1.5 text-xs text-muted md:block">Esc</kbd>
        </div>

        {all.length > 0 && (
          <nav aria-label="Filtrar resultados" className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
            <button type="button" aria-pressed={kind === "all"} onClick={() => { setKind("all"); setActive(0); }} className={chip(kind === "all")}>Todo <span className="tabular-nums opacity-80">{all.length}</span></button>
            {kinds.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setActive(0); }} className={chip(kind === k)}>{GROUPS[k]} <span className="tabular-nums opacity-80">{count(k)}</span></button>)}
          </nav>
        )}

        <div className="-mx-4 mt-2 flex-1 overflow-y-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-4">
          {ordered.length > 0 && (
            <div role="listbox" aria-label="Resultados" className="flex flex-col gap-4 pt-1">
              {ORDER.filter((k) => ordered.some((h) => h.kind === k)).map((k) => {
                const Icon = ICONS[k];
                return (
                  <section key={k} aria-label={GROUPS[k]}>
                    <h3 className="mb-1.5 flex items-center gap-1.5 px-1 text-[13px] font-semibold text-muted"><Icon className="size-4" aria-hidden />{GROUPS[k]}</h3>
                    <ul className="flex flex-col gap-2">
                      {ordered.filter((h) => h.kind === k).map((h) => {
                        const i = ++n;
                        return (
                          <li key={`${h.kind}-${h.id}-${i}`} role="option" aria-selected={i === active}>
                            <button type="button" onClick={() => go(h)} onMouseEnter={() => setActive(i)}
                              className={cn("flex min-h-14 w-full flex-col justify-center gap-0.5 rounded-2xl border border-border bg-surface px-4 py-2.5 text-left", i === active && "ring-2 ring-accent")}>
                              <span className="flex w-full items-baseline gap-2">
                                <span className="min-w-0 flex-1 truncate text-[16px] font-semibold"><Hl text={h.title} q={q} /></span>
                                {h.happened_on && <span className="num shrink-0 text-xs text-muted">{formatDate(h.happened_on)}</span>}
                              </span>
                              {h.snippet && <span className="block truncate text-[13px] text-muted"><Snippet text={h.snippet} /></span>}
                              <span className="sr-only">{LABELS[h.kind]}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
          {q.trim() && !loading && all.length === 0 && (
            <EmptyState size="inline" className="pt-6"
              art={<div className="relative mb-1" aria-hidden><Buru size={120} mood="think" /><Search className="absolute -right-6 bottom-1 size-16 text-accent" strokeWidth={2.25} /></div>}
              title={<>Nada con «{q.trim()}»</>} text="Prueba con otra palabra o menos letras. Busca en notas, tareas, pedidos, gastos y vídeos.">
              <div>
                <p className="mb-2 text-[13px] font-semibold text-muted">O apúntalo ya</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void jot("task")} className={chip(false)}><CheckSquare className="size-4" aria-hidden /> Tarea «{q.trim().slice(0, 24)}»</button>
                  <button type="button" onClick={() => void jot("note")} className={chip(false)}><FileText className="size-4" aria-hidden /> Nota</button>
                </div>
              </div>
            </EmptyState>
          )}
          {!q.trim() && <p className="px-3 py-8 text-center text-sm text-muted">Escribe para buscar en notas, tareas, pedidos, gastos y vídeos.<span className="hidden md:inline"> Atajo: Ctrl/Cmd + K</span></p>}
        </div>
      </div>
    </div>
  );
}
