"use client";

import { Bookmark, Eye, ExternalLink, Heart, MessageCircle, Repeat2, Sparkles } from "lucide-react";
import { useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { compact } from "@/lib/social/insights";
import { cn } from "@/lib/utils";
import { PlatformIcon, PLATFORM_NAME } from "./platform-icon";

export type TopMedia = {
  id: string; caption: string | null; permalink: string | null; thumbnail_url: string | null; posted_at: string; media_type: string | null; account_id: string;
  reach: number | null; views: number | null; interactions: number | null; likes: number | null; comments: number | null; shares: number | null; saves: number | null;
};
const BY = { interactions: "Interacciones", views: "Vistas", reach: "Alcance" } as const;
type By = keyof typeof BY;
const val = (m: TopMedia, by: By) => (by === "interactions" ? m.interactions ?? (m.likes ?? 0) + (m.comments ?? 0) : m[by] ?? 0);
const KIND: Record<string, string> = { VIDEO: "Vídeo", REELS: "Reel", REEL: "Reel", IMAGE: "Foto", CAROUSEL_ALBUM: "Carrusel", CAROUSEL: "Carrusel" };
const kindOf = (m: TopMedia, platform?: string) => KIND[(m.media_type ?? "").toUpperCase()] ?? (platform === "tiktok" ? "Vídeo" : "Publicación");
const dmy = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric" });
// Mosaico de la maqueta 068: la 1.ª grande (2×2), 2.ª y 3.ª a su lado, 4.ª–6.ª debajo.
const TILE = ["col-span-2 row-span-2", "", "", "", "", ""];
const FALLBACK = ["from-sky-400 to-blue-600", "from-indigo-400 to-blue-800", "from-blue-200 to-blue-500", "from-blue-800 to-slate-900", "from-sky-200 to-sky-500", "from-sky-400 to-blue-700"];

/** «Lo que mejor funcionó» (068) con su detalle (065). Solo cifras guardadas de las cuentas (sin retención: las APIs no la dan). */
export function TopPosts({ media, platforms }: { media: TopMedia[]; platforms: Record<string, string> }) {
  const [by, setBy] = useState<By>("interactions");
  const [open, setOpen] = useState<TopMedia | null>(null);
  const top = [...media].sort((a, b) => val(b, by) - val(a, by) || b.posted_at.localeCompare(a.posted_at)).slice(0, 6).filter((m) => val(m, by) > 0 || by === "interactions");
  const avg = media.length ? media.reduce((s, m) => s + val(m, by), 0) / media.length : 0;
  const ratio = top[0] && avg > 0 && media.length >= 3 ? Math.round((val(top[0], by) / avg) * 10) / 10 : null;

  return (
    <section aria-labelledby="soc-top" className="flex flex-col gap-3">
      <h2 id="soc-top" className="font-display text-2xl">Lo que <span className="text-accent">mejor</span> funcionó</h2>
      <div role="tablist" aria-label="Ordenar por" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
        {(Object.keys(BY) as By[]).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={by === k} onClick={() => setBy(k)}
            className={cn("inline-flex min-h-11 shrink-0 items-center rounded-full border border-border bg-surface px-4 text-sm font-medium md:min-h-9", by === k && "border-accent bg-accent text-accent-foreground")}>{BY[k]}</button>
        ))}
      </div>
      {top.length === 0 ? <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted">Sin publicaciones todavía. Cuando publiques, aquí verás lo que mejor te funciona.</p> : (
        <ol className="grid auto-rows-[7.5rem] grid-cols-3 gap-2 sm:auto-rows-[9rem] lg:auto-rows-[11rem]">
          {top.map((m, i) => (
            <li key={m.id} className={cn(TILE[i], top.length < 3 && i === 0 && "col-span-3")}>
              <button type="button" onClick={() => setOpen(m)} aria-label={`${i + 1}. ${m.caption?.slice(0, 60) || "Publicación"}: ${compact(val(m, by))} ${BY[by].toLowerCase()}`}
                className={cn("relative flex size-full overflow-hidden rounded-2xl bg-gradient-to-br text-left text-white shadow-[var(--card-shadow)] transition-transform duration-[var(--dur-micro)] active:scale-[0.98]", FALLBACK[i])}>
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatura externa */}
                {m.thumbnail_url && <img src={m.thumbnail_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />}
                <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/10" aria-hidden />
                <span className="absolute left-2 top-2 flex size-7 items-center justify-center rounded-full bg-black/45 text-xs font-semibold backdrop-blur-sm">{i + 1}</span>
                <span className="num absolute bottom-2 left-2.5 flex items-center gap-1 text-sm font-semibold drop-shadow">{by === "views" ? <Eye className="size-3.5" aria-hidden /> : by === "reach" ? <Repeat2 className="size-3.5" aria-hidden /> : <Heart className="size-3.5" aria-hidden />}{compact(val(m, by))}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {ratio != null && ratio > 1 && (
        <p className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-sm">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-fill"><Sparkles className="size-4 text-accent" aria-hidden /></span>
          <span>La primera logró <strong>{ratio.toLocaleString("es-ES")} veces</strong> tu media de {BY[by].toLowerCase()} en este periodo.</span>
        </p>
      )}
      {open && <PostDetail m={open} platform={platforms[open.account_id]} onClose={() => setOpen(null)} />}
    </section>
  );
}

/** Detalle de una publicación (065): cabecera azul, cuatro cifras y abrir en la red. */
function PostDetail({ m, platform, onClose }: { m: TopMedia; platform?: string; onClose: () => void }) {
  const cells = [
    { label: "Reproducciones", v: m.views, Icon: Eye }, { label: "Guardados", v: m.saves, Icon: Bookmark },
    { label: "Me gusta", v: m.likes, Icon: Heart }, { label: "Comentarios", v: m.comments, Icon: MessageCircle },
  ];
  const extra = [m.reach != null && `Alcance ${compact(m.reach)}`, m.shares != null && `Compartido ${compact(m.shares)}`, m.interactions != null && `Interacciones ${compact(m.interactions)}`].filter(Boolean);
  return (
    <Sheet open onClose={onClose} title="Publicación">
      <div className="flex flex-col gap-4">
        <div className="relative -mx-1 overflow-hidden rounded-3xl bg-gradient-to-br from-sky-400 via-blue-600 to-blue-900 p-4 pt-20 text-white">
          {/* eslint-disable-next-line @next/next/no-img-element -- miniatura externa */}
          {m.thumbnail_url && <img src={m.thumbnail_url} alt="" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />}
          <span className="absolute inset-0 bg-gradient-to-t from-blue-950/85 via-blue-900/35 to-transparent" aria-hidden />
          <div className="relative flex flex-col gap-2">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold backdrop-blur-sm">
              {platform && <PlatformIcon platform={platform} className="size-3.5" />}{kindOf(m, platform)} · <span className="num">{dmy(m.posted_at)}</span>
            </span>
            <p className="line-clamp-3 font-display text-2xl leading-tight">{m.caption?.trim() || "(sin texto)"}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-surface">
          {cells.map((c, i) => (
            <div key={c.label} className={cn("flex flex-col gap-0.5 p-3.5", i % 2 === 1 && "border-l border-border", i > 1 && "border-t border-border")}>
              <dd className="num text-xl font-semibold">{compact(c.v)}</dd>
              <dt className="text-xs text-muted">{c.label}</dt>
            </div>
          ))}
        </dl>
        {extra.length > 0 && <p className="text-sm text-muted">{extra.join(" · ")}</p>}
        {m.permalink && (
          <a href={m.permalink} target="_blank" rel="noopener noreferrer" className="key-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold">
            <ExternalLink className="size-4" aria-hidden /> Abrir en {PLATFORM_NAME[platform ?? ""] ?? "la red"}
          </a>
        )}
      </div>
    </Sheet>
  );
}
