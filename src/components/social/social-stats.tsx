import { TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { addDays, startOfWeek } from "@/lib/dates";
import { followerDeltas, hourClock, signed } from "@/lib/social/insights";
import { bestTimes, dailySeries, pctChange, periodTotals, type MediaRow } from "@/lib/social/stats";
import { cn } from "@/lib/utils";
import { SocialChartLazy } from "./lazy";
import { PlatformIcon, PLATFORM_NAME } from "./platform-icon";
import { TopPosts, type TopMedia } from "./top-posts";

type Acc = { id: string; platform: string; username: string | null; last_sync_at?: string | null };
type Daily = { day: string; followers: number | null; reach: number | null; views: number | null; interactions: number | null };

const n = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions));
const DOW = ["L", "M", "X", "J", "V", "S", "D"];
const DOW_SHORT = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const dowOf = (iso: string) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
const ago = (iso: string | null | undefined, nowMs: number) => {
  if (!iso) return "sin actualizar todavía";
  const m = Math.max(0, Math.round((nowMs - new Date(iso).getTime()) / 60000));
  return m < 1 ? "actualizado ahora" : m < 60 ? `actualizado hace ${m} min` : m < 1440 ? `actualizado hace ${Math.round(m / 60)} h` : `actualizado hace ${Math.round(m / 1440)} días`;
};

/** Tarjeta de cifra (063): etiqueta, cifra en mono y variación frente al periodo anterior. */
function Kpi({ label, value, delta }: { label: string; value: string; delta: number | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-2xl border border-border bg-surface p-3">
      <p className="truncate text-xs text-muted">{label}</p>
      <p className="num truncate text-lg font-semibold md:text-xl">{value}</p>
      {delta != null
        ? <p className={cn("text-xs font-semibold", delta >= 0 ? "text-good" : "text-bad")}>{delta >= 0 ? "+" : "−"}{Math.abs(delta).toLocaleString("es-ES")} %<span className="sr-only"> frente al periodo anterior</span></p>
        : <p className="text-xs text-muted">sin periodo anterior</p>}
    </div>
  );
}

/**
 * Estadísticas de una cuenta o de todas a la vez (suma de todas las redes del negocio). Diseño 16/12 (pack 21):
 * cifra grande de seguidores con su curva (063), seguidores día a día (070), lo que mejor funcionó en mosaico con
 * detalle (068 + 065) y el reloj de la mejor hora (058). Mismos datos que antes: `social_daily` y `social_media`.
 */
export function SocialStats({ current, accounts, days, daily, media, from, to, prevFrom, href, nowMs }: { current: string | null; accounts: Acc[]; days: number; daily: Daily[]; media: (MediaRow & Partial<TopMedia>)[]; from: string; to: string; prevFrom: string; href: (o: Record<string, string | undefined>) => string; nowMs: number }) {
  const cur = dailySeries(daily.filter((d) => d.day >= from), from, to);
  const now = periodTotals(cur), before = periodTotals(daily.filter((d) => d.day >= prevFrom && d.day < from));
  const hasData = cur.some((d) => d.followers != null || d.reach != null);
  const inPeriod = media.filter((m) => m.posted_at.slice(0, 10) >= from);
  const times = bestTimes(media);
  const clock = hourClock(media);
  const maxDay = Math.max(1, ...times.days.map((d) => d.avg));
  const acc = accounts.find((a) => a.id === current) ?? (accounts.length === 1 ? accounts[0] : null);
  const platforms = Object.fromEntries(accounts.map((a) => [a.id, a.platform]));
  const lastSync = (acc ? [acc] : accounts).map((a) => a.last_sync_at).filter(Boolean).sort()[0] ?? null;
  const chip = (on: boolean) => cn("inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-sm font-medium md:min-h-9", on && "border-accent bg-accent text-accent-foreground");

  // Día a día (070): cinco semanas que acaban en `to` (lunes a domingo).
  const deltas = followerDeltas(dailySeries(daily, addDays(to, -40), to));
  const deltaBy = new Map(deltas.map((d) => [d.day, d.delta]));
  const gridStart = startOfWeek(addDays(to, -34));
  const gridDays = Array.from({ length: Math.ceil((Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${gridStart}T12:00:00Z`)) / 86_400_000) + 1) / 7) * 7 }, (_, i) => addDays(gridStart, i));
  const positives = gridDays.map((d) => deltaBy.get(d)).filter((v): v is number => v != null && v > 0);
  const maxUp = Math.max(1, ...positives);
  const bestDay = gridDays.filter((d) => d <= to && (deltaBy.get(d) ?? 0) > 0).sort((a, b) => (deltaBy.get(b) ?? 0) - (deltaBy.get(a) ?? 0))[0] ?? null;
  const level = (v: number | null | undefined) => (v == null || v <= 0 ? 0 : v / maxUp > 0.66 ? 3 : v / maxUp > 0.33 ? 2 : 1);

  return (
    <div className="flex flex-col gap-6">
      {accounts.length > 1 && (
        <nav aria-label="Cuenta" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          <Link href={href({ cuenta: undefined })} aria-current={!current ? "page" : undefined} className={chip(!current)}>Todas · suma</Link>
          {accounts.map((a) => <Link key={a.id} href={href({ cuenta: a.id })} aria-current={a.id === current ? "page" : undefined} className={chip(a.id === current)}><PlatformIcon platform={a.platform} />@{a.username}</Link>)}
        </nav>
      )}

      {/* 063 · cifra de seguidores */}
      <section aria-labelledby="soc-followers" className="flex flex-col gap-3">
        <div>
          <p id="soc-followers" className="flex items-center gap-1.5 text-sm text-muted">{acc && <PlatformIcon platform={acc.platform} />}Seguidores {acc ? `en ${PLATFORM_NAME[acc.platform] ?? acc.platform}` : "en todas tus redes"}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-6xl font-semibold tabular-nums tracking-[-0.045em] md:text-7xl">{n(now.followers)}</p>
            {now.followersDelta != null && (
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold", now.followersDelta >= 0 ? "bg-good-soft text-good" : "bg-bad/10 text-bad")}>
                {now.followersDelta >= 0 ? <TrendingUp className="size-4" aria-hidden /> : <TrendingDown className="size-4" aria-hidden />}{signed(now.followersDelta)}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted">en los últimos {days} días · {ago(lastSync, nowMs)}</p>
        </div>
        {hasData
          ? <SocialChartLazy data={cur.map((d) => ({ day: d.day, value: d.followers }))} label="Seguidores" bare />
          : <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">Aún no hay fotos diarias de esta cuenta. La primera se guarda en unos minutos y después una cada día; el histórico empieza hoy. (Instagram solo da seguidores diarios a cuentas con 100 o más.)</p>}
        <nav aria-label="Periodo" className="grid grid-cols-3 gap-2">
          {[7, 30, 90].map((d) => <Link key={d} href={href({ dias: String(d) })} aria-current={d === days ? "page" : undefined} className={cn(chip(d === days), "justify-center")}>{d} d</Link>)}
        </nav>
        <div className="grid grid-cols-3 gap-2">
          <Kpi label="Alcance" value={n(now.reach)} delta={pctChange(now.reach, before.reach)} />
          <Kpi label="Visualizaciones" value={n(now.views)} delta={pctChange(now.views, before.views)} />
          <Kpi label="Interacciones" value={n(now.interactions)} delta={pctChange(now.interactions, before.interactions)} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 070 · seguidores día a día */}
        <section aria-labelledby="soc-days" className="flex flex-col gap-3">
          <div>
            <p className="text-sm text-muted">{acc ? `${PLATFORM_NAME[acc.platform] ?? acc.platform} · ` : ""}{MONTHS[+to.slice(5, 7) - 1]}</p>
            <h2 id="soc-days" className="font-display text-2xl">Seguidores <span className="text-accent">día a día</span></h2>
          </div>
          <div className="grid grid-cols-7 gap-1.5" role="list" aria-label="Seguidores ganados cada día">
            {DOW.map((d) => <span key={d} aria-hidden className="text-center text-xs font-medium text-muted">{d}</span>)}
            {gridDays.map((d) => {
              const v = deltaBy.get(d) ?? null, lv = level(v), future = d > to;
              return (
                <div key={d} role="listitem" aria-label={`${+d.slice(8, 10)}/${+d.slice(5, 7)}: ${v == null ? "sin dato" : `${signed(v)} seguidores`}`}
                  className={cn("flex aspect-square min-w-0 flex-col justify-between rounded-xl p-1.5 md:p-2",
                    future || v == null ? "border border-dashed border-border" : "border border-border bg-surface",
                    lv === 1 && "border-transparent bg-accent/20", lv === 2 && "border-transparent bg-accent/45", lv === 3 && "key-primary border-transparent text-accent-foreground")}>
                  <span className="text-xs font-semibold leading-none">{+d.slice(8, 10)}</span>
                  {v != null && <span className={cn("num self-end text-[11px] leading-none", lv === 3 ? "" : v < 0 ? "text-bad" : "text-muted", lv === 2 && "text-foreground")}>{signed(v)}</span>}
                </div>
              );
            })}
          </div>
          {bestDay
            ? (
              <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
                <span className="key-primary flex min-w-20 flex-col items-center rounded-xl px-3 py-2 text-accent-foreground">
                  <span className="text-2xl font-semibold tabular-nums tracking-[-0.03em]">{signed(deltaBy.get(bestDay)!)}</span>
                  <span className="text-xs">{DOW_SHORT[dowOf(bestDay)]} {+bestDay.slice(8, 10)}</span>
                </span>
                <p className="text-sm">Tu mejor día de estas cinco semanas en seguidores.</p>
              </div>
            )
            : <p className="text-sm text-muted">Cuando haya dos fotos diarias seguidas verás aquí cuántos seguidores ganas cada día.</p>}
        </section>

        {/* 058 · reloj de la mejor hora (+ días de la semana) */}
        <section aria-labelledby="soc-clock" className="flex flex-col gap-3">
          <h2 id="soc-clock" className="font-display text-2xl">Tu <span className="text-accent">mejor hora</span></h2>
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center">
            <HourClock clock={clock} />
            <div className="flex w-full flex-col gap-3">
              <p className="text-sm">
                {clock.best
                  ? <>Entre las <strong>{String(clock.best.hour).padStart(2, "0")}:00 y las {String((clock.best.hour + 1) % 24).padStart(2, "0")}:00</strong> tus publicaciones logran {clock.ratio != null && clock.ratio > 1 ? <><strong className="text-accent">{clock.ratio.toLocaleString("es-ES")} veces más</strong> interacciones que en el resto de horas</> : "más interacciones de media"}{times.bestDay ? <>. El mejor día: <strong>{times.bestDay.label.toLowerCase()}</strong></> : null}.</>
                  : "Hacen falta más publicaciones para saberlo (al menos 2 a la misma hora)."}
              </p>
              <ul className="flex flex-col gap-1.5" aria-label="Interacciones medias por día de la semana">
                {times.days.map((d) => (
                  <li key={d.label} className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-2 text-xs">
                    <span className="text-muted">{d.label}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-fill"><span className="block h-full rounded-full bg-accent" style={{ width: `${(d.avg / maxDay) * 100}%` }} /></span>
                    <span className="num text-right">{d.posts ? d.avg : "—"}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* 068 + 065 · lo que mejor funcionó, con detalle */}
      <TopPosts media={(inPeriod.length ? inPeriod : media) as TopMedia[]} platforms={platforms} />

      <details className="group rounded-2xl border border-border bg-surface">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold">Gráficos por día<span className="text-xs font-normal text-muted group-open:hidden">Seguidores, alcance, visualizaciones e interacciones</span></summary>
        <div className="grid gap-4 border-t border-border p-4 md:grid-cols-2">
          <section><h3 className="mb-2 text-sm font-semibold">Seguidores</h3><SocialChartLazy data={cur.map((d) => ({ day: d.day, value: d.followers }))} label="Seguidores" /></section>
          <section><h3 className="mb-2 text-sm font-semibold">Alcance por día</h3><SocialChartLazy data={cur.map((d) => ({ day: d.day, value: d.reach }))} label="Alcance" kind="bar" /></section>
          <section><h3 className="mb-2 text-sm font-semibold">Visualizaciones por día</h3><SocialChartLazy data={cur.map((d) => ({ day: d.day, value: d.views }))} label="Visualizaciones" kind="bar" /></section>
          <section><h3 className="mb-2 text-sm font-semibold">Interacciones por día</h3><SocialChartLazy data={cur.map((d) => ({ day: d.day, value: d.interactions }))} label="Interacciones" kind="bar" /></section>
        </div>
      </details>
    </div>
  );
}

/** Reloj de 24 h (058): una barra por hora, larga según la media de interacciones; la mejor hora y sus vecinas en azul. */
function HourClock({ clock }: { clock: ReturnType<typeof hourClock> }) {
  const R0 = 62, R1 = 100, C = 120;
  const best = clock.best?.hour ?? null;
  const near = (h: number) => best != null && Math.min(Math.abs(h - best), 24 - Math.abs(h - best)) <= 1;
  return (
    <svg viewBox="0 0 240 240" className="size-56 shrink-0" role="img" aria-label={best != null ? `Tu mejor hora: las ${best}:00` : "Sin datos suficientes para la mejor hora"}>
      {clock.hours.map((h) => {
        const a = ((h.hour / 24) * 360 - 90) * (Math.PI / 180);
        const len = clock.max > 0 && h.posts ? 8 + (h.avg / clock.max) * (R1 - R0 - 8) : 4;
        const x1 = C + Math.cos(a) * R0, y1 = C + Math.sin(a) * R0, x2 = C + Math.cos(a) * (R0 + len), y2 = C + Math.sin(a) * (R0 + len);
        return <line key={h.hour} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={9} strokeLinecap="round"
          stroke={near(h.hour) ? "var(--chart-profit)" : "var(--muted)"} strokeOpacity={near(h.hour) ? 1 : h.posts ? 0.45 : 0.18} />;
      })}
      <circle cx={C} cy={C} r={R0 - 10} fill="var(--surface)" stroke="var(--border)" />
      <text x={C} y={C - 12} textAnchor="middle" fontSize="11" fill="var(--muted)">tu mejor hora</text>
      <text x={C} y={C + 18} textAnchor="middle" fontSize="30" fontWeight="600" fill="var(--foreground)" style={{ fontFamily: "var(--font-display-face)", letterSpacing: "-0.03em" }}>{best != null ? `${String(best).padStart(2, "0")}:00` : "—"}</text>
      {[["0", C, 9], ["6", 233, C + 4], ["12", C, 238], ["18", 7, C + 4]].map(([t, x, y]) => <text key={t} x={x} y={y} textAnchor="middle" fontSize="10" fill="var(--muted)" className="num">{t}</text>)}
    </svg>
  );
}
