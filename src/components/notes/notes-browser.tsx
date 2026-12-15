"use client";

import { ChevronRight, FileText, Folder as FolderIcon, FolderOpen, FolderPlus, Inbox, Pencil, Pin, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createNote, deleteFolder, moveFolder, moveNote, saveFolder } from "@/app/(app)/notas/actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty/empty-state";
import { OPEN_SEARCH_EVENT } from "@/components/search/search-palette";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { Folder, NoteListItem } from "@/lib/notes/data";
import { cn } from "@/lib/utils";
import type { TagLite } from "./tag-picker";

type Active = { folder: string; tag: string };
const NOTE_MIME = "application/x-biburu-note";
const rootRow = "flex min-h-12 items-center gap-2.5 rounded-2xl px-3 text-[15px] font-medium md:min-h-10 md:text-sm";
const FOLDER_MIME = "application/x-biburu-folder";

function descendants(folders: Folder[], id: string): Set<string> {
  const out = new Set<string>([id]);
  let grew = true;
  while (grew) { grew = false; for (const f of folders) if (f.parent_id && out.has(f.parent_id) && !out.has(f.id)) { out.add(f.id); grew = true; } }
  return out;
}

/** Árbol de carpetas (arrastrar y soltar en escritorio) y lista de notas. */
export function NotesBrowser({ folders, notes, tags, noteTags, active, counts }: {
  folders: Folder[]; notes: NoteListItem[]; tags: TagLite[]; noteTags: Record<string, TagLite[]>; active: Active; counts: Record<string, number>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [, start] = useTransition();
  const [over, setOver] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ parent: string | null } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(() => new Set(folders.map((f) => f.parent_id).filter((x): x is string => !!x)));

  const href = (folder: string, tag = "") => { const sp = new URLSearchParams(); if (folder) sp.set("carpeta", folder); if (tag) sp.set("etiqueta", tag); const q = sp.toString(); return `/notas${q ? `?${q}` : ""}`; };
  const refresh = () => router.refresh();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => { const r = await fn(); setError(r.ok ? null : (r.error ?? "Error")); refresh(); });

  function onDrop(e: React.DragEvent, target: string | null) {
    e.preventDefault();
    setOver(null);
    const noteId = e.dataTransfer.getData(NOTE_MIME);
    const folderId = e.dataTransfer.getData(FOLDER_MIME);
    if (noteId) run(() => moveNote(noteId, target));
    else if (folderId && folderId !== target) {
      if (target && descendants(folders, folderId).has(target)) { setError("No se puede mover una carpeta dentro de sí misma."); return; }
      run(() => moveFolder(folderId, target));
      if (target) setOpen((o) => new Set(o).add(target));
    }
  }
  const dropProps = (target: string | null, key: string) => ({
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes(NOTE_MIME) || e.dataTransfer.types.includes(FOLDER_MIME)) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setOver(key); } },
    onDragLeave: () => setOver((o) => (o === key ? null : o)),
    onDrop: (e: React.DragEvent) => onDrop(e, target),
  });

  function remove(f: Folder) {
    const kids = folders.filter((x) => x.parent_id === f.id).map((x) => x.id);
    const mine = notes.filter((n) => n.folder_id === f.id).map((n) => n.id);
    start(async () => {
      const r = await deleteFolder(f.id);
      if (!r.ok) { setError(r.error); return; }
      if (active.folder === f.id) router.push(href(""));
      toast({
        message: `Carpeta «${f.name}» eliminada`, actionLabel: "Deshacer",
        onAction: () => void (async () => {
          await saveFolder({ id: f.id, name: f.name, parent_id: f.parent_id });
          for (const k of kids) await moveFolder(k, f.id);
          for (const n of mine) await moveNote(n, f.id);
          refresh();
        })(),
      });
      refresh();
    });
  }

  function FolderNode({ f, depth }: { f: Folder; depth: number }) {
    const children = folders.filter((x) => x.parent_id === f.id);
    const isOpen = open.has(f.id);
    return (
      <li>
        <div
          draggable onDragStart={(e) => { e.dataTransfer.setData(FOLDER_MIME, f.id); e.dataTransfer.effectAllowed = "move"; }} {...dropProps(f.id, f.id)}
          className={cn("group flex items-center rounded-2xl", over === f.id && "bg-accent/15 ring-1 ring-accent", active.folder === f.id && "bg-fill-strong")} style={{ paddingLeft: depth * 22 }}
        >
          <button type="button" aria-label={isOpen ? "Contraer" : "Expandir"} onClick={() => setOpen((o) => { const n = new Set(o); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); return n; })}
            className={cn("flex size-11 shrink-0 items-center justify-center text-muted md:size-9", children.length === 0 && "invisible")}><ChevronRight className={cn("size-4 transition-transform duration-200", isOpen && "rotate-90")} aria-hidden /></button>
          {renaming === f.id ? (
            <form className="flex-1" onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get("n") ?? "").trim(); setRenaming(null); if (v && v !== f.name) run(() => saveFolder({ id: f.id, name: v, parent_id: f.parent_id })); }}>
              <Input name="n" defaultValue={f.name} autoFocus maxLength={80} aria-label="Nombre de la carpeta" onBlur={(e) => e.currentTarget.form?.requestSubmit()} className="min-h-11 md:min-h-9" />
            </form>
          ) : (
            <Link href={href(f.id)} aria-current={active.folder === f.id ? "page" : undefined} className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 text-[15px] font-medium md:min-h-10 md:text-sm">{isOpen && children.length > 0 ? <FolderOpen className="size-[18px] shrink-0 text-accent" aria-hidden /> : <FolderIcon className="size-[18px] shrink-0 text-muted" aria-hidden />}<span className="truncate">{f.name}</span><span className="ml-auto pr-2 text-[15px] font-normal text-muted tabular-nums md:text-xs">{counts[f.id] ?? 0}</span></Link>
          )}
          {/* En el móvil, las acciones solo en la carpeta abierta (088: el árbol limpio); en escritorio, al pasar o con el teclado. */}
          <span className={cn("flex shrink-0 md:opacity-0 md:focus-within:opacity-100 md:group-hover:opacity-100", active.folder !== f.id && "max-md:hidden")}>
            <button type="button" aria-label={`Subcarpeta en ${f.name}`} onClick={() => { setAdding({ parent: f.id }); setOpen((o) => new Set(o).add(f.id)); }} className="flex size-11 items-center justify-center text-muted hover:text-foreground md:size-9"><FolderPlus className="size-3.5" aria-hidden /></button>
            <button type="button" aria-label={`Renombrar ${f.name}`} onClick={() => setRenaming(f.id)} className="flex size-11 items-center justify-center text-muted hover:text-foreground md:size-9"><Pencil className="size-3.5" aria-hidden /></button>
            <button type="button" aria-label={`Eliminar ${f.name}`} onClick={() => remove(f)} className="flex size-11 items-center justify-center text-muted hover:text-danger md:size-9"><Trash2 className="size-3.5" aria-hidden /></button>
          </span>
        </div>
        {adding?.parent === f.id && <AddForm parent={f.id} depth={depth + 1} />}
        {isOpen && children.length > 0 && <ul>{children.map((c) => <FolderNode key={c.id} f={c} depth={depth + 1} />)}</ul>}
      </li>
    );
  }

  function AddForm({ parent, depth }: { parent: string | null; depth: number }) {
    return (
      <form style={{ paddingLeft: depth * 12 + 8 }} className="py-1" onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get("n") ?? "").trim(); setAdding(null); if (v) run(() => saveFolder({ name: v, parent_id: parent })); }}>
        <Input name="n" autoFocus placeholder="Nombre de la carpeta" maxLength={80} aria-label="Nueva carpeta" onBlur={(e) => e.currentTarget.form?.requestSubmit()} onKeyDown={(e) => e.key === "Escape" && setAdding(null)} className="min-h-11 md:min-h-9" />
      </form>
    );
  }

  const roots = folders.filter((f) => !f.parent_id);
  const newNote = () => start(async () => { const r = await createNote(active.folder && active.folder !== "none" ? active.folder : null); if (r.ok && r.id) router.push(`/notas/${r.id}`); });
  const title = active.folder === "none" ? "Sin carpeta" : active.folder ? (folders.find((f) => f.id === active.folder)?.name ?? "Carpeta") : "Todas las notas";

  return (
    <div className="grid gap-5 md:grid-cols-[16rem_1fr]">
      <aside aria-label="Carpetas" className="flex min-w-0 flex-col gap-3">
        {/* 088: buscar arriba, árbol en una tarjeta de cristal con recuentos. */}
        <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}
          className="flex min-h-12 items-center gap-2.5 rounded-xl border border-border bg-surface px-4 text-left text-[15px] text-muted md:min-h-10 md:text-sm">
          <Search className="size-4" aria-hidden /> Buscar en {counts.all ?? 0} {counts.all === 1 ? "nota" : "notas"}
        </button>
        <div className="rounded-xl border border-border bg-surface p-1.5">
          <ul className="flex flex-col gap-0.5">
            <li><Link href={href("")} {...dropProps(null, "all")} aria-current={!active.folder ? "page" : undefined} className={cn(rootRow, !active.folder && "bg-fill-strong", over === "all" && "ring-1 ring-accent")}><Inbox className="size-[18px] text-muted" aria-hidden /> Todas<span className="ml-auto text-[15px] font-normal text-muted tabular-nums md:text-xs">{counts.all ?? 0}</span></Link></li>
            {roots.map((f) => <FolderNode key={f.id} f={f} depth={0} />)}
            <li><Link href={href("none")} {...dropProps(null, "none")} aria-current={active.folder === "none" ? "page" : undefined} className={cn(rootRow, active.folder === "none" && "bg-fill-strong", over === "none" && "ring-1 ring-accent")}><FolderIcon className="size-[18px] text-muted" aria-hidden /> Sin carpeta<span className="ml-auto text-[15px] font-normal text-muted tabular-nums md:text-xs">{counts.none ?? 0}</span></Link></li>
          </ul>
          {adding?.parent === null ? <AddForm parent={null} depth={0} /> : (
            <button type="button" onClick={() => setAdding({ parent: null })} className="mt-0.5 flex min-h-12 w-full items-center gap-2.5 rounded-2xl px-3 text-left text-[15px] font-medium text-accent hover:bg-fill md:min-h-10 md:text-sm"><FolderPlus className="size-[18px]" aria-hidden /> Nueva carpeta</button>
          )}
        </div>
        <p className="px-1 text-xs text-muted"><span className="md:hidden">Toca una carpeta para abrirla y ver sus opciones.</span><span className="hidden md:inline">Arrastra notas encima de una carpeta para archivarlas, o una carpeta sobre otra para moverla.</span></p>
        {tags.length > 0 && (
          <div><p className="mb-1 px-3 text-xs font-medium text-muted">Etiquetas</p>
            <div className="flex flex-wrap gap-1.5 px-1">{tags.map((t) => (
              <Link key={t.id} href={href(active.folder, active.tag === t.id ? "" : t.id)} aria-pressed={active.tag === t.id} className={cn("flex min-h-11 md:min-h-9 items-center gap-1.5 rounded-full border border-border px-2.5 text-xs", active.tag === t.id ? "border-accent bg-accent/10" : "bg-surface")}>
                <span className="size-2 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />{t.name}</Link>))}</div>
          </div>
        )}
      </aside>

      <section aria-label="Notas" className="min-w-0">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-[1.375rem] leading-tight">{title}</h2>
          <Button onClick={newNote}><Plus className="size-4" aria-hidden /> Nueva nota</Button>
        </div>
        {error && <p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
        {notes.length === 0 ? (
          <EmptyState size="inline" buru="breathe" title={active.tag ? "Nada con esta" : "Aquí no hay"} highlight={active.tag ? "etiqueta" : "notas"}
            text="Escribe una nueva o arrastra una desde otra carpeta."
            primary={{ label: "Nueva nota", onClick: newNote, icon: <Plus className="size-4" aria-hidden /> }} />
        ) : (
          <ul className="ruled-soft overflow-hidden rounded-xl border border-border bg-surface">
            {notes.map((n) => (
              <li key={n.id} draggable onDragStart={(e) => { e.dataTransfer.setData(NOTE_MIME, n.id); e.dataTransfer.effectAllowed = "move"; }}>
                <Link href={`/notas/${n.id}`} className="flex min-h-16 flex-col justify-center gap-0.5 px-4 py-2.5 hover:bg-fill">
                  <span className="flex items-center gap-2 text-[16px] font-semibold">{n.pinned ? <Pin className="size-3.5 shrink-0 text-accent" aria-label="Fijada" /> : <FileText className="size-3.5 shrink-0 text-muted" aria-hidden />}<span className="truncate">{n.title || "Sin título"}</span></span>
                  {n.preview && <span className="truncate text-[13px] text-muted">{n.preview}</span>}
                  {(noteTags[n.id]?.length ?? 0) > 0 && <span className="mt-0.5 flex flex-wrap gap-1.5">{noteTags[n.id].map((t) => <span key={t.id} className="flex items-center gap-1 text-[11px] text-muted"><span className="size-1.5 rounded-full" style={{ backgroundColor: t.color }} aria-hidden />{t.name}</span>)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
