"use client";

import { useState, useTransition } from "react";
import { saveNotificationSettings, type NotificationSettings } from "@/app/(app)/ajustes/actions";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { WEEK_DAYS } from "@/lib/onboarding/plan";
import { cn } from "@/lib/utils";
import { QuietRange, Toggle } from "@/components/settings/quiet-range";

const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const LEADS = [[0, "A su hora"], [5, "5 minutos antes"], [10, "10 minutos antes"], [15, "15 minutos antes"], [30, "30 minutos antes"], [60, "1 hora antes"], [120, "2 horas antes"], [1440, "1 día antes"]] as const;

/** Un tipo de aviso (094): nombre, cuándo sonará y su interruptor; los ajustes de hora aparecen debajo si está encendido. */
function Alert({ title, when, on, onToggle, children }: { title: string; when: string; on?: boolean; onToggle?: (on: boolean) => void; children?: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1"><p className="font-semibold">{title}</p><p className="text-[13px] text-muted">{when}</p></div>
        {onToggle && <Toggle on={!!on} label={title} onChange={onToggle} />}
      </div>
      {children && (on ?? true) && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </li>
  );
}

/** Avisos y silencio (pantallas-b/094): franja de silencio con luna y sol, días sin avisos y cada tipo con cuándo sonará. */
export function NotificationSettingsForm({ initial, showStreak = false }: { initial: NotificationSettings; showStreak?: boolean }) {
  const [s, setS] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof NotificationSettings>(k: K, v: NotificationSettings[K]) => { setS((x) => ({ ...x, [k]: v })); setMsg(null); };
  const lead = (v: number) => LEADS.some(([m]) => m === v) ? LEADS : ([...LEADS, [v, `${v} minutos antes`]] as const);
  const time = (k: "daily_digest_time" | "overdue_alert_time" | "weekly_review_time" | "streak_alert_time" | "quiet_hours_start" | "quiet_hours_end", label: string) => (
    <Input type="time" aria-label={label} className="w-32" value={s[k].slice(0, 5)} onChange={(e) => set(k, e.target.value)} required />
  );
  const hh = (t: string) => t.slice(0, 5);
  const leadLabel = lead(s.event_lead_minutes).find(([m]) => m === s.event_lead_minutes)?.[1] ?? "";

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveNotificationSettings({ ...s, daily_digest_time: s.daily_digest_time.slice(0, 5), overdue_alert_time: s.overdue_alert_time.slice(0, 5), weekly_review_time: s.weekly_review_time.slice(0, 5), streak_alert_time: s.streak_alert_time.slice(0, 5), quiet_hours_start: s.quiet_hours_start.slice(0, 5), quiet_hours_end: s.quiet_hours_end.slice(0, 5) }); setMsg(r.ok ? "Guardado" : r.error); }); }}>
      <section aria-labelledby="quiet-title" className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
        <div>
          <h4 id="quiet-title" className="font-semibold">Horas de silencio</h4>
          <p className="text-[13px] text-muted">{hh(s.quiet_hours_start) === hh(s.quiet_hours_end) ? "Sin silencio: los avisos pueden sonar a cualquier hora." : `De ${hh(s.quiet_hours_start)} a ${hh(s.quiet_hours_end)} nada suena; lo que caiga en ese tramo llega al terminar si sigue siendo útil.`}</p>
        </div>
        <QuietRange start={hh(s.quiet_hours_start)} end={hh(s.quiet_hours_end)} onChange={(a, b) => { set("quiet_hours_start", a); set("quiet_hours_end", b); }} />
        <div className="flex flex-wrap items-center gap-2 text-sm">{time("quiet_hours_start", "Empieza el silencio")}<span className="text-muted">a</span>{time("quiet_hours_end", "Acaba el silencio")}</div>
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <p className="text-sm font-medium">Días sin avisos</p>
          <p className="text-[13px] text-muted">Sin resumen, atrasadas, redes ni racha; los recordatorios con hora sí suenan.</p>
          <span className="flex flex-wrap gap-1" role="group" aria-label="Días sin avisos">
            {WEEK_DAYS.map((d) => {
              const off = (s.quiet_days ?? []).includes(d.n);
              return (
                <button key={d.n} type="button" aria-pressed={off} aria-label={`${d.name}: ${off ? "sin avisos" : "con avisos"}`}
                  onClick={() => set("quiet_days", off ? (s.quiet_days ?? []).filter((x) => x !== d.n) : [...(s.quiet_days ?? []), d.n])}
                  className={cn("flex size-11 items-center justify-center rounded-full border text-sm font-semibold md:size-9", off ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface text-muted")}>{d.short}</button>
              );
            })}
          </span>
        </div>
      </section>

      <ul className="divide-y divide-border rounded-2xl border border-border bg-surface px-4">
        <Alert title="Tareas" when="A la hora que pongas en el «Recordatorio» de cada tarea" on={s.task_reminders_enabled} onToggle={(v) => set("task_reminders_enabled", v)} />
        <Alert title="Eventos con hora" when={leadLabel}>
          <Select aria-label="Antelación de eventos" value={s.event_lead_minutes} onChange={(e) => set("event_lead_minutes", Number(e.target.value))} className="w-full sm:w-52">{lead(s.event_lead_minutes).map(([m, l]) => <option key={m} value={m}>{l}</option>)}</Select>
        </Alert>
        <Alert title="Resumen de la mañana" when={s.daily_digest_enabled ? `Cada día a las ${hh(s.daily_digest_time)}` : "Apagado"} on={s.daily_digest_enabled} onToggle={(v) => set("daily_digest_enabled", v)}>{time("daily_digest_time", "Hora del resumen")}</Alert>
        <Alert title="Tareas atrasadas" when={s.overdue_alert_enabled ? `Cada día a las ${hh(s.overdue_alert_time)}, si queda alguna` : "Apagado"} on={s.overdue_alert_enabled} onToggle={(v) => set("overdue_alert_enabled", v)}>{time("overdue_alert_time", "Hora del aviso de atrasadas")}</Alert>
        <Alert title="Revisión semanal de objetivos" when={s.weekly_review_enabled ? `Los ${DAYS[s.weekly_review_dow]?.toLowerCase()} a las ${hh(s.weekly_review_time)} (solo si apagas la Revisión semanal, que ya los incluye)` : "Apagado (la Revisión semanal ya los incluye)"} on={s.weekly_review_enabled} onToggle={(v) => set("weekly_review_enabled", v)}>
          <Select aria-label="Día de la revisión" value={s.weekly_review_dow} onChange={(e) => set("weekly_review_dow", Number(e.target.value))} className="w-40 sm:w-32">{DAYS.map((n, i) => <option key={n} value={i}>{n}</option>)}</Select>{time("weekly_review_time", "Hora de la revisión")}
        </Alert>
        {showStreak && <Alert title="Racha en peligro" when={s.streak_alert_enabled ? `A las ${hh(s.streak_alert_time)}, si hoy aún no has apuntado nada` : "Apagado"} on={s.streak_alert_enabled} onToggle={(v) => set("streak_alert_enabled", v)}>{time("streak_alert_time", "Hora del aviso de racha")}</Alert>}
      </ul>
      <div className="flex items-center gap-3"><Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</Button>{msg && <span role="status" className="text-sm text-muted">{msg}</span>}</div>
    </form>
  );
}
