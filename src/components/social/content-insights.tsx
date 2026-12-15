import { heatmap, HOUR_BINS, signed } from "@/lib/social/insights";
import type { bestTimes, MediaRow } from "@/lib/social/stats";
import { cn } from "@/lib/utils";

const DOW = ["L", "M", "X", "J", "V", "S", "D"];
const DAY_NAME = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const hh = (bin: number) => `${String(bin * 2).padStart(2, "0")}:00`;

/**
 * «¿Cuándo publicar?» (maqueta 057) en Estadísticas: tus 3 mejores huecos (día y franja de 2 h, media de interacciones por
 * publicación real) a la vista; el mapa día × hora, plegado en «Ver el mapa». Sustituye al reloj (058): decían lo mismo.
 */
export function BestHoursMap({ media, times }: { media: MediaRow[]; times: ReturnType<typeof bestTimes> }) {
  const weekdays = times.days;
  const h = heatmap(media);
  if (h.posts < 3) return null;
  const bestKeys = new Set(h.best.map((b) => b.wd * HOUR_BINS + b.bin));
  const level = (avg: number, posts: number) => (!posts ? 0 : Math.max(1, Math.ceil((avg / Math.max(1, h.max)) * 4)));
  const ALPHA = ["", "bg-accent/15", "bg-accent/35", "bg-accent/60", "bg-accent"];
  const maxDay = Math.max(1, ...weekdays.map((d) => d.avg));
  return (
    <section aria-labelledby="map-title" className="flex flex-col gap-3">
      <div>
        <h2 id="map-title" className="font-display text-2xl"><span className="text-accent">¿Cuándo</span> publicar?</h2>
        <p className="text-sm text-muted">{h.best.length ? `Según las interacciones de tus ${h.posts} últimas publicaciones.` : "Aún no hay 2 publicaciones en una misma franja para comparar huecos."}</p>
      </div>
      {/* Con pocas publicaciones no hay huecos fiables: se dice lo que sí se sabe (mejor día y parte del día, como antes). */}
      {!h.best.length && times.bestDay && (
        <p className="rounded-2xl border border-border bg-surface p-3 text-[15px]">Publica mejor el <strong>{times.bestDay.label.toLowerCase()}</strong>{times.bestSlot ? <> por la <strong>{times.bestSlot.label.split(" (")[0].toLowerCase()}</strong> ({times.bestSlot.label.split(" (")[1]?.replace(")", "")})</> : null}: es cuando tus publicaciones logran más interacciones de media.</p>
      )}
      {h.best.length > 0 && (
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
      )}
      <details className="group rounded-2xl border border-border bg-surface">
        <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 py-3 text-sm font-semibold">Ver el mapa por día y hora</summary>
        <div className="flex flex-col gap-4 border-t border-border p-3">
        <div>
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
        <ul className="flex flex-col gap-1.5" aria-label="Interacciones medias por día de la semana">
          {weekdays.map((d) => (
            <li key={d.label} className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-2 text-xs">
              <span className="text-muted">{d.label}</span>
              <span className="h-2 overflow-hidden rounded-full bg-fill"><span className="block h-full rounded-full bg-accent" style={{ width: `${(d.avg / maxDay) * 100}%` }} /></span>
              <span className="num text-right">{d.posts ? d.avg : "—"}</span>
            </li>
          ))}
        </ul>
        </div>
      </details>
    </section>
  );
}
