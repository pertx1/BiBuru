"use client";

import { AlertTriangle, Check, ChevronLeft, ChevronRight, Clapperboard, ImageIcon, Images, Plus, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createDraft, retryTarget } from "@/app/(app)/redes/actions";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { addDays, addMonths, endOfMonth, startOfMonth, startOfWeek } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { PlatformIcon } from "./platform-icon";

export type CalTarget = { id: string; account_id: string; status: string; error: string | null; next_try_at: string | null; external_id: string | null };
export type CalPost = { id: string; title: string | null; caption: string; media_kind: string; scheduled_at: string | null; status: string; social_post_targets: CalTarget[] };
type Metric = { views: number | null };

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const WEEKDAYS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const DOW = ["L", "M", "X", "J", "V", "S", "D"];
const KIND: Record<string, { label: string; Icon: typeof ImageIcon }> = { image: { label: "Foto", Icon: ImageIcon }, carousel: { label: "Carrusel", Icon: Images }, reel: { label: "Vídeo", Icon: Clapperboard } };
const STATUS: Record<string, string> = { borrador: "borrador", programada: "programada", publicando: "publicando", publicada: "publicada", error: "con error" };
const dowOf = (iso: string) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
/** Fecha y hora de pared en Madrid. */
export const wall = (iso: string | null) => (iso ? {
  date: new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }),
  time: new Date(iso).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
} : null);
const titleOf = (p: CalPost) => p.title || p.caption.slice(0, 60) || "(sin texto)";
// Puntos por red (maqueta 052): Instagram azul BiBuru, TikTok azul cielo, sin red elegida en gris.
const DOT: Record<string, string> = { instagram: "bg-accent", tiktok: "bg-sky-400", none: "bg-muted" };

/** Miniatura de la maqueta: cuadrado azul con el icono del tipo (las fotos reales solo se firman al abrir el editor). */
export function PostThumb({ kind, className }: { kind: string; className?: string }) {
  const K = KIND[kind] ?? KIND.image;
  return <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-300 to-blue-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.4)]", className)} aria-hidden><K.Icon className="size-5" /></span>;
}

/** Calendario de contenido del mes (052): puntos por red, el día elegido con su lista y «Añadir». */
export function ContentCalendar({ posts, platformOf, today, businessId, onOpen }: { posts: CalPost[]; platformOf: (accountId: string) => string | undefined; today: string; businessId: string | null; onOpen: (id: string) => void }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  const [month, setMonth] = useState(startOfMonth(today));
  const [sel, setSel] = useState(today);
  const byDay = new Map<string, CalPost[]>();
  for (const p of posts) { const w = wall(p.scheduled_at); if (w) byDay.set(w.date, [...(byDay.get(w.date) ?? []), p]); }
  for (const list of byDay.values()) list.sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""));
  const gridStart = startOfWeek(month);
  const cells = Array.from({ length: Math.ceil((dowOf(month) + +endOfMonth(month).slice(8, 10)) / 7) * 7 }, (_, i) => addDays(gridStart, i));
  const dayPosts = byDay.get(sel) ?? [];
  const nets = (p: CalPost) => { const s = [...new Set(p.social_post_targets.map((t) => platformOf(t.account_id) ?? "none"))]; return s.length ? s : ["none"]; };
  const add = () => start(async () => {
    const r = await createDraft({ businessId, day: sel < today ? today : sel });
    if (!r.ok) { toast({ message: r.error }); return; }
    onOpen(r.id); router.refresh();
  });

  return (
    <section aria-labelledby="cc-title" className="flex flex-col overflow-hidden rounded-3xl border border-border bg-surface">
      <div className="flex flex-col gap-3 p-3 sm:p-4">
        <header className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mes anterior" className="flex size-11 items-center justify-center rounded-full border border-border bg-surface hover:bg-surface-2"><ChevronLeft className="size-5" aria-hidden /></button>
          <h2 id="cc-title" className="font-display text-xl first-letter:uppercase">{MONTHS[+month.slice(5, 7) - 1]} {month.slice(0, 4)}</h2>
          <button type="button" onClick={() => setMonth(addMonths(month, 1))} aria-label="Mes siguiente" className="flex size-11 items-center justify-center rounded-full border border-border bg-surface hover:bg-surface-2"><ChevronRight className="size-5" aria-hidden /></button>
        </header>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {DOW.map((d) => <span key={d} aria-hidden className="pb-1 text-xs font-medium text-muted">{d}</span>)}
          {cells.map((d) => {
            const inMonth = d.slice(0, 7) === month.slice(0, 7), list = byDay.get(d) ?? [];
            if (!inMonth) return <span key={d} aria-hidden />;
            const dots = list.flatMap(nets).slice(0, 3);
            return (
              <button key={d} type="button" onClick={() => setSel(d)} aria-pressed={sel === d} aria-label={`${+d.slice(8, 10)} de ${MONTHS[+d.slice(5, 7) - 1]}: ${list.length} ${list.length === 1 ? "publicación" : "publicaciones"}`}
                className={cn("mx-auto flex size-11 flex-col items-center justify-center gap-0.5 rounded-2xl text-[15px] font-medium tabular-nums transition-transform duration-[var(--dur-micro)] active:scale-95 md:size-12",
                  sel === d ? "key-primary text-accent-foreground" : "hover:bg-fill", d === today && sel !== d && "text-accent ring-1 ring-accent", d < today && sel !== d && "text-muted")}>
                {+d.slice(8, 10)}
                <span className="flex h-1.5 gap-0.5" aria-hidden>{dots.map((n, i) => <span key={i} className={cn("size-1.5 rounded-full", sel === d ? "bg-white" : DOT[n] ?? DOT.none)} />)}</span>
              </button>
            );
          })}
        </div>
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted" aria-hidden>
          <li className="flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", DOT.instagram)} />Instagram</li>
          <li className="flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", DOT.tiktok)} />TikTok</li>
          <li className="flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", DOT.none)} />Sin red</li>
        </ul>
      </div>
      <div className="border-t border-border bg-fill/40">
        <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3">
          <div>
            <p className="text-xs text-muted first-letter:uppercase">{WEEKDAYS[dowOf(sel)]}</p>
            <p className="font-display text-xl">{+sel.slice(8, 10)} de {MONTHS[+sel.slice(5, 7) - 1]}</p>
          </div>
          <Button type="button" disabled={busy} onClick={add}><Plus className="size-4" aria-hidden /> Añadir</Button>
        </div>
        {dayPosts.length === 0 ? <p className="px-4 pb-4 text-sm text-muted">Nada este día.</p> : (
          <ul className="divide-y divide-border">
            {dayPosts.map((p) => {
              const K = KIND[p.media_kind] ?? KIND.image;
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => onOpen(p.id)} className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-fill">
                    <span className="num w-11 shrink-0 text-sm text-muted">{wall(p.scheduled_at)?.time}</span>
                    <PostThumb kind={p.media_kind} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{titleOf(p)}</span>
                      <span className="flex items-center gap-1 text-xs text-muted">{nets(p).filter((n) => n !== "none").map((n) => <PlatformIcon key={n} platform={n} className="size-3.5" />)}{K.label} · {STATUS[p.status] ?? p.status}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Cola de hoy (062): línea de tiempo con lo que sale hoy y su estado; reintentar lo que falló. */
export function TodayQueue({ posts, platformOf, today, metrics, onOpen }: { posts: CalPost[]; platformOf: (accountId: string) => string | undefined; today: string; metrics: Record<string, Metric>; onOpen: (id: string) => void }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  const list = posts.filter((p) => wall(p.scheduled_at)?.date === today).sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""));
  if (!list.length) return null;
  const views = (p: CalPost) => p.social_post_targets.reduce<number | null>((s, t) => { const m = t.external_id ? metrics[`${t.account_id}:${t.external_id}`] : undefined; return m?.views != null ? (s ?? 0) + m.views : s; }, null);
  return (
    <section aria-labelledby="queue-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 id="queue-title" className="font-display text-2xl">Cola de hoy</h2>
        <button type="button" aria-label="Actualizar la cola" disabled={busy} onClick={() => start(() => router.refresh())} className="flex size-11 items-center justify-center rounded-full border border-border bg-surface hover:bg-surface-2"><RefreshCw className={cn("size-4", busy && "animate-spin")} aria-hidden /></button>
      </div>
      <ol className="relative flex flex-col gap-3 before:absolute before:bottom-6 before:left-[15px] before:top-6 before:w-0.5 before:bg-border">
        {list.map((p) => {
          const errors = p.social_post_targets.filter((t) => t.status === "error");
          const failed = p.status === "error" || errors.length > 0;
          const done = p.status === "publicada";
          const running = p.status === "publicando" || p.social_post_targets.some((t) => t.status === "publicando");
          const v = views(p);
          const nets = [...new Set(p.social_post_targets.map((t) => platformOf(t.account_id)).filter(Boolean))] as string[];
          return (
            <li key={p.id} className="relative flex gap-3">
              <span className={cn("relative z-10 mt-3 flex size-8 shrink-0 items-center justify-center rounded-full border-2",
                done ? "border-transparent bg-good text-white" : failed ? "border-transparent bg-bad text-white" : running ? "border-accent bg-surface" : "border-border bg-surface")} aria-hidden>
                {done ? <Check className="size-4" /> : failed ? <AlertTriangle className="size-4" /> : running ? <span className="size-3 rounded-full bg-accent" /> : null}
              </span>
              <div className={cn("flex min-w-0 flex-1 flex-col gap-2 rounded-2xl border border-border bg-surface p-3", failed && "border-bad/40")}>
                <button type="button" onClick={() => onOpen(p.id)} className="flex items-start justify-between gap-2 text-left">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{titleOf(p)}</span>
                    <span className="flex items-center gap-1 text-xs text-muted">{nets.map((n) => <PlatformIcon key={n} platform={n} className="size-3.5" />)}
                      {done ? `Publicado${v != null ? ` · ${v.toLocaleString("es-ES")} vistas` : ""}` : running ? "Publicando…" : failed ? "Con error" : p.status === "borrador" ? "Borrador" : "Programado"}</span>
                  </span>
                  <span className="num shrink-0 text-base">{wall(p.scheduled_at)?.time}</span>
                </button>
                {failed && errors[0]?.error && <p className="text-sm text-bad">{errors[0].error}{errors[0].next_try_at ? ` Reintento solo a las ${wall(errors[0].next_try_at)?.time}.` : ""}</p>}
                {failed && (
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="secondary" onClick={() => onOpen(p.id)}>Ver detalle</Button>
                    {errors.length > 0 && <Button type="button" disabled={busy} onClick={() => start(async () => { for (const t of errors) await retryTarget(t.id); toast({ message: "Lo vuelvo a intentar en un momento" }); router.refresh(); })}><RefreshCw className="size-4" aria-hidden /> Reintentar ya</Button>}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
