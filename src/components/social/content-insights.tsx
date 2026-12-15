import { Bookmark, Eye, Heart, TrendingUp } from "lucide-react";
import { compact, heatmap, HOUR_BINS, signed, weekPublishing } from "@/lib/social/insights";
import { cn } from "@/lib/utils";
import type { TopMedia } from "./top-posts";

const DOW = ["L", "M", "X", "J", "V", "S", "D"];
const DAY_NAME = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const dowOf = (iso: string) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
const joinY = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}`);
const dm = (iso: string) => `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}`;
const hh = (bin: number) => `${String(bin * 2).padStart(2, "0")}:00`;

/**
 * Resumen semanal (maqueta 061): lo publicado en las cuentas los últimos 7 días, seguidores ganados, la mejor pieza y
 * tres apuntes para la semana que viene sacados de datos reales (mejor hueco, borradores, primer hueco del colchón).
 */
export function WeekSummary({ media, today, gained, drafts, firstGap }: { media: TopMedia[]; today: string; gained: number | null; drafts: number; firstGap: string | null }) {
  const w = weekPublishing(media, today);
  const max = Math.max(1, ...w.days.map((d) => d.count));
  const best = w.best as TopMedia | null;
  const slot = heatmap(media).best[0];
  const tips = [
    slot && `Publica el ${DAY_NAME[slot.wd]} a las ${hh(slot.bin)}: es tu mejor hueco.`,
    drafts > 0 && (drafts === 1 ? "Queda 1 borrador sin programar." : `Quedan ${drafts} borradores sin programar.`),
    firstGap && `El ${DAY_NAME[dowOf(firstGap)]} ${dm(firstGap)} aún no tiene nada preparado.`,
  ].filter(Boolean) as string[];
  const emptyNames = w.empty.length && w.empty.length < 7 ? w.empty.map((d) => DAY_NAME[dowOf(d)]) : [];

  return (
    <section aria-labelledby="week-title" className="flex flex-col gap-4">
      <p className="num text-xs text-muted">{dm(w.from)}–{dm(w.to)}/{w.to.slice(0, 4)}</p>
      <h2 id="week-title" className="font-display text-4xl leading-[1.05] md:text-5xl">
        Publicaste <span className="text-accent">{w.total} {w.total === 1 ? "pieza" : "piezas"}</span>
        {gained != null ? <> y {gained >= 0 ? "ganaste" : "perdiste"} <span className="text-accent">{Math.abs(gained).toLocaleString("es-ES")} {Math.abs(gained) === 1 ? "seguidor" : "seguidores"}</span>.</> : " esta semana."}
      </h2>
      <ol className="grid h-36 grid-cols-7 items-end gap-2" aria-label="Publicaciones por día">
        {w.days.map((d) => (
          <li key={d.day} className="flex h-full flex-col items-center justify-end gap-1.5">
            <span className="sr-only">{DAY_NAME[dowOf(d.day)]} {dm(d.day)}: {d.count}</span>
            <span aria-hidden className={cn("w-full max-w-12 rounded-xl", d.count ? "key-primary" : "h-2.5 bg-fill-strong")} style={d.count ? { height: `${Math.max(18, (d.count / max) * 100)}%` } : undefined} />
            <span aria-hidden className="text-xs text-muted">{DOW[dowOf(d.day)]}</span>
          </li>
        ))}
      </ol>
      {emptyNames.length > 0 && <p className="text-sm text-muted first-letter:uppercase">{joinY(emptyNames)} sin publicar.</p>}
      {best && (
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- miniatura externa */}
          {best.thumbnail_url ? <img src={best.thumbnail_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-20 shrink-0 rounded-xl object-cover" />
            : <span className="size-20 shrink-0 rounded-xl bg-gradient-to-br from-blue-500 to-blue-900" aria-hidden />}
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-good-soft px-2 py-0.5 text-xs font-semibold text-good"><TrendingUp className="size-3.5" aria-hidden /> La mejor</span>
            <p className="mt-1 line-clamp-2 font-semibold">{best.caption?.trim() || "(sin texto)"}</p>
            <p className="num mt-0.5 flex flex-wrap items-center gap-x-3 text-sm">
              {best.views != null && <span className="inline-flex items-center gap-1"><Eye className="size-4 text-muted" aria-hidden />{compact(best.views)}</span>}
              {best.saves != null ? <span className="inline-flex items-center gap-1"><Bookmark className="size-4 text-muted" aria-hidden />{compact(best.saves)}</span>
                : <span className="inline-flex items-center gap-1"><Heart className="size-4 text-muted" aria-hidden />{compact(best.interactions ?? (best.likes ?? 0) + (best.comments ?? 0))}</span>}
            </p>
          </div>
        </div>
      )}
      {tips.length > 0 && (
        <div>
          <h3 className="font-display text-lg">Para la próxima semana</h3>
          <ol className="mt-1 list-decimal pl-5 text-[15px] leading-relaxed">{tips.map((t) => <li key={t}>{t}</li>)}</ol>
        </div>
      )}
    </section>
  );
}

/** «¿Cuándo publicar?» (maqueta 057): mapa día × franja de 2 h con la media de interacciones de tus publicaciones, y los 3 mejores huecos. */
export function BestHoursMap({ media, weeks }: { media: TopMedia[]; weeks: number }) {
  const h = heatmap(media);
  if (h.posts < 3) return null;
  const bestKeys = new Set(h.best.map((b) => b.wd * HOUR_BINS + b.bin));
  const level = (avg: number, posts: number) => (!posts ? 0 : Math.max(1, Math.ceil((avg / Math.max(1, h.max)) * 4)));
  const ALPHA = ["", "bg-accent/15", "bg-accent/35", "bg-accent/60", "bg-accent"];
  return (
    <section aria-labelledby="map-title" className="flex flex-col gap-3">
      <div>
        <h2 id="map-title" className="font-display text-2xl"><span className="text-accent">¿Cuándo</span> publicar?</h2>
        <p className="text-sm text-muted">Según las interacciones de tus {h.posts} últimas publicaciones{weeks ? ` (unas ${weeks} semanas)` : ""}.</p>
      </div>
      <div className="rounded-2xl border border-border bg-surface p-3">
        <div className="grid grid-cols-[1.25rem_repeat(12,minmax(0,1fr))] gap-[3px] md:gap-1" role="table" aria-label="Interacciones medias por día y hora">
          <span aria-hidden />
          {Array.from({ length: HOUR_BINS }, (_, b) => <span key={b} aria-hidden className="num text-center text-[10px] text-muted">{b % 2 === 0 ? b * 2 : ""}</span>)}
          {DOW.map((d, wd) => [
            <span key={`l${wd}`} aria-hidden className="flex items-center text-xs font-medium text-muted">{d}</span>,
            ...Array.from({ length: HOUR_BINS }, (_, b) => {
              const c = h.cells[wd * HOUR_BINS + b];
              return <span key={`${wd}-${b}`} role="cell" title={`${DAY_NAME[wd]} ${hh(b)}: ${c.posts ? `${c.avg} de media (${c.posts})` : "sin publicaciones"}`}
                aria-label={`${DAY_NAME[wd]} ${hh(b)}: ${c.posts ? `${c.avg} interacciones de media` : "sin publicaciones"}`}
                className={cn("aspect-square rounded-[5px] md:rounded-md", c.posts ? ALPHA[level(c.avg, c.posts)] : "bg-fill", bestKeys.has(wd * HOUR_BINS + b) && "ring-2 ring-foreground ring-offset-1 ring-offset-transparent")} />;
            }),
          ])}
        </div>
        <div className="mt-2 flex items-center justify-end gap-2 text-xs text-muted" aria-hidden>Menos<span className="h-1.5 w-20 rounded-full bg-gradient-to-r from-accent/15 to-accent" />Más</div>
      </div>
      {h.best.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-display text-lg">Tus {h.best.length} mejores huecos</h3>
          <ol className="flex flex-col gap-2">
            {h.best.map((b, i) => (
              <li key={`${b.wd}-${b.bin}`} className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-2">
                <span className="key-primary flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-accent-foreground">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold first-letter:uppercase">{DAY_NAME[b.wd]} {hh(b.bin)}</span>
                  <span className={cn("text-xs", b.lift != null && b.lift >= 0 ? "text-good" : "text-muted")}>{b.lift != null ? `${signed(b.lift)} % de interacción sobre tu media` : `${b.avg} de media`} · {b.posts} publicaciones</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
