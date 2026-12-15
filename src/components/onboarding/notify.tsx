"use client";

import { AlarmClock, AtSign, Bell, CalendarClock, Lock, Minus, Moon, Plus, Share, SquarePlus, Sun, type LucideIcon } from "lucide-react";
import { useState, useSyncExternalStore, useTransition } from "react";
import { savePushSubscription } from "@/app/(app)/ajustes/actions";
import { ALERTS, type AlertId } from "@/lib/onboarding/catalog";
import { inQuiet, quietDaysLabel, quietLength, shiftTime, WEEK_DAYS } from "@/lib/onboarding/plan";
import { cn } from "@/lib/utils";
import { Buru } from "./buru";
import { Ghost, Hl, Primary, Screen, Switch, Title, longDate, thousands } from "./ui";

const DIGEST_TIMES = ["07:00", "07:30", "08:00", "08:30", "09:00", "10:00"];
const ALERT_ICONS: Record<AlertId, LucideIcon> = { digest: CalendarClock, tasks: AlarmClock, overdue: Bell, social: AtSign };

function urlBase64ToUint8Array(b64: string) {
  const padding = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
const noSubscribe = () => () => {};
/** iPhone/iPad en Safari (sin instalar): ahí los avisos no existen hasta añadir BiBuru a la pantalla de inicio. */
function needsIosInstall(): boolean {
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && !standalone;
}

/** `quietDays`: días sin avisos no urgentes (0 = domingo); [] = todos los días con avisos. */
export type NotifyState = { digestTime: string; alerts: Record<AlertId, boolean>; quiet: { start: string; end: string }; quietDays: number[] };

/**
 * Avisos en cuatro tiempos: la pantalla bloqueada con el aviso que cae (061/064) y la hora del resumen; qué avisar (066);
 * horas de silencio (068); y el permiso con la campana (081) o, en iPhone sin instalar, cómo añadir BiBuru a inicio (065).
 */
export function NotifyStep({ state, set, nick, bizName, goalLabel, showSocial, vapidPublicKey, today, onDone }: {
  state: NotifyState; set: (s: NotifyState) => void; nick: string; bizName: string | null; goalLabel: string | null; showSocial: boolean;
  vapidPublicKey: string | null; today: string; onDone: () => void;
}) {
  const [phase, setPhase] = useState<"time" | "what" | "quiet" | "allow">("time");
  const alerts = ALERTS.filter((a) => a.id !== "social" || showSocial);
  const anyOn = alerts.some((a) => state.alerts[a.id]);

  if (phase === "time") return <TimePhase state={state} set={set} nick={nick} bizName={bizName} goalLabel={goalLabel} today={today} onNext={() => setPhase("what")} />;
  if (phase === "what") return <WhatPhase state={state} set={set} alerts={alerts} onNext={() => setPhase(anyOn ? "quiet" : "allow")} />;
  if (phase === "quiet") return <QuietPhase state={state} set={set} onNext={() => setPhase("allow")} />;
  return <AllowPhase vapidPublicKey={vapidPublicKey} anyOn={anyOn} onDone={onDone} />;
}

function TimePhase({ state, set, nick, bizName, goalLabel, today, onNext }: { state: NotifyState; set: (s: NotifyState) => void; nick: string; bizName: string | null; goalLabel: string | null; today: string; onNext: () => void }) {
  return (
    <Screen footer={<Primary onClick={onNext} arrow>A esa hora me va bien</Primary>}>
      <div className="dark relative mx-auto h-[19.5rem] w-full max-w-[20rem] overflow-hidden rounded-[40px] text-[#eaf1ff] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14),0_30px_60px_-24px_rgb(3_14_80/0.8)]" style={{ background: "var(--ob-night)" }}>
        <div className="pt-6 text-center">
          <Lock className="mx-auto size-4 opacity-80" aria-hidden />
          <p className="mt-1 text-xs first-letter:uppercase opacity-80">{longDate(today)}</p>
          <p key={state.digestTime} className="ob-roll font-display text-[4.2rem] leading-none tracking-[-0.03em] tabular-nums">{state.digestTime}</p>
        </div>
        <div className="absolute inset-x-3 top-[9.6rem] flex flex-col gap-2">
          <div key={`a${state.digestTime}`} className="ob-notif ob-night-card flex items-start gap-2.5 rounded-[18px] p-3" style={{ animationDelay: "250ms" }}>
            <Buru size={32} mood="still" glow={false} />
            <div className="min-w-0 flex-1 text-[0.8rem] leading-snug">
              <p className="flex justify-between font-semibold">Buru · Tu día{nick ? `, ${nick}` : ""}<span className="font-normal opacity-70">ahora</span></p>
              <p className="opacity-80">3 tareas para hoy, 2 pedidos sin hacer y 1 persona te debe 40,00 €.</p>
            </div>
          </div>
          {bizName && (
            <div key={`b${state.digestTime}`} className="ob-notif flex items-center gap-2.5 rounded-[18px] bg-black/70 p-3" style={{ animationDelay: "1400ms" }}>
              <Buru size={30} mood="still" glow={false} />
              <div className="min-w-0 flex-1 text-[0.8rem]">
                <p className="flex justify-between font-semibold">Pedido nuevo <span className="font-display text-[#4fd1a5]">+32,00 €</span></p>
                <p className="truncate opacity-75">{bizName}{goalLabel ? ` · ${goalLabel}` : ""}</p>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="mt-6"><Title sub="Un resumen cada mañana y lo importante al momento. Nada de spam.">Te aviso <Hl>a tu hora</Hl></Title></div>
      <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Hora del resumen diario">
        {DIGEST_TIMES.map((t) => (
          <button key={t} type="button" role="radio" aria-checked={state.digestTime === t} onClick={() => set({ ...state, digestTime: t })}
            className={cn("num min-h-11 rounded-full border text-[0.95rem]", state.digestTime === t ? "border-accent bg-accent font-semibold text-accent-foreground" : "border-border bg-surface")}>{t}</button>
        ))}
      </div>
    </Screen>
  );
}

function WhatPhase({ state, set, alerts, onNext }: { state: NotifyState; set: (s: NotifyState) => void; alerts: (typeof ALERTS)[number][]; onNext: () => void }) {
  const [seen, setSeen] = useState<AlertId>("digest");
  const p = alerts.find((a) => a.id === seen) ?? alerts[0];
  const n = alerts.filter((a) => state.alerts[a.id]).length;
  return (
    <Screen footer={<Primary onClick={onNext} arrow>{n ? <>Activar <span key={n} className="ob-roll">{n}</span> {n === 1 ? "aviso" : "avisos"}</> : "Seguir sin avisos"}</Primary>}>
      <Title align="left" sub="Toca uno para ver cómo te llegará.">¿De qué quieres que te <Hl>avise</Hl>?</Title>
      <div key={p.id} className="ob-notif mt-5 flex items-start gap-3 rounded-[20px] border border-border bg-surface p-3.5">
        <Buru size={36} mood="still" glow={false} />
        <div className="min-w-0 flex-1 text-sm">
          <p className="flex justify-between font-semibold">BiBuru <span className="num font-normal text-muted">{p.id === "digest" ? state.digestTime : "ahora"}</span></p>
          <p className="text-muted">{p.preview}</p>
        </div>
      </div>
      <ul className="ruled mt-3 overflow-hidden rounded-[20px] border border-border bg-surface">
        {alerts.map((a) => {
          const Icon = ALERT_ICONS[a.id];
          const on = state.alerts[a.id];
          return (
            <li key={a.id}>
              <button type="button" role="switch" aria-checked={on} onClick={() => { setSeen(a.id); set({ ...state, alerts: { ...state.alerts, [a.id]: !on } }); }}
                className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left">
                <Icon className={cn("size-5 shrink-0", on ? "text-accent" : "text-muted")} aria-hidden />
                <span className="min-w-0 flex-1"><span className="block font-semibold">{a.label}</span><span className="block text-[0.8rem] text-muted">{a.id === "digest" ? `Resumen a las ${state.digestTime}` : a.hint}</span></span>
                <Switch on={on} />
              </button>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}

/** Reloj de 24 h con el tramo de silencio (068). Las horas se cambian con − / + de media en media hora. */
function QuietPhase({ state, set, onNext }: { state: NotifyState; set: (s: NotifyState) => void; onNext: () => void }) {
  const { start, end } = state.quiet;
  const len = quietLength(start, end);
  const clash = state.alerts.digest && inQuiet(state.digestTime, start, end);
  const S = 240, c = S / 2, r = 92;
  const ang = (t: string) => ((Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))) / 1440) * 360 - 90;
  const at = (t: string) => { const a = (ang(t) * Math.PI) / 180; return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) }; };
  const a = at(start), b = at(end);
  const sweep = len * 15;
  const setQ = (q: { start: string; end: string }) => set({ ...state, quiet: q });
  return (
    <Screen footer={<><Primary onClick={onNext} arrow>Guardar mis horas</Primary><Ghost onClick={() => { setQ({ start: "00:00", end: "00:00" }); onNext(); }}>Sin horas de silencio</Ghost></>}>
      <Title sub="En esas horas Buru no te molesta. Lo que llegue te espera al acabar.">¿Cuándo <Hl>descansas</Hl>?</Title>
      <div className="relative mx-auto mt-4 size-56">
        <svg viewBox={`0 0 ${S} ${S}`} className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <circle cx={c} cy={c} r={r} fill="none" stroke="var(--fill-strong)" strokeWidth="20" />
          {len > 0 && <path d={`M${a.x} ${a.y} A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${b.x} ${b.y}`} fill="none" stroke="var(--color-accent)" strokeWidth="20" strokeLinecap="round" />}
          {["00", "06", "12", "18"].map((h, i) => { const p = at(`${h}:00`); const k = (r + 24) / r; const q = { x: c + (p.x - c) * k, y: c + (p.y - c) * k }; return <text key={h} x={q.x} y={q.y + 4} textAnchor="middle" fontSize="11" fill="var(--muted)" className="num">{["00", "06", "12", "18"][i]}</text>; })}
        </svg>
        {len > 0 && <>
          <span className="absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#1546e0] shadow-[0_4px_14px_rgb(25_81_252/0.45)]" style={{ left: `${(a.x / S) * 100}%`, top: `${(a.y / S) * 100}%` }}><Moon className="size-4" aria-hidden /></span>
          <span className="absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#d97706] shadow-[0_4px_14px_rgb(25_81_252/0.45)]" style={{ left: `${(b.x / S) * 100}%`, top: `${(b.y / S) * 100}%` }}><Sun className="size-4" aria-hidden /></span>
        </>}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span key={len} className="ob-roll font-display text-[2.3rem] leading-none tabular-nums">{thousands(Math.round(len * 10) / 10)} h</span>
          <span className="text-sm text-muted">sin avisos</span>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {([["start", "Desde", Moon], ["end", "Hasta", Sun]] as const).map(([k, l, I]) => (
          <div key={k} className="rounded-2xl border border-border bg-surface p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted"><I className="size-3.5" aria-hidden />{l}</p>
            <div className="mt-1 flex items-center justify-between">
              <button type="button" aria-label={`${l}: media hora antes`} onClick={() => setQ({ ...state.quiet, [k]: shiftTime(state.quiet[k], -30) })} className="flex size-11 items-center justify-center rounded-full text-accent active:scale-95"><Minus className="size-4" aria-hidden /></button>
              <span className="num text-xl font-semibold">{state.quiet[k]}</span>
              <button type="button" aria-label={`${l}: media hora después`} onClick={() => setQ({ ...state.quiet, [k]: shiftTime(state.quiet[k], 30) })} className="flex size-11 items-center justify-center rounded-full text-accent active:scale-95"><Plus className="size-4" aria-hidden /></button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-2xl border border-border bg-surface p-3">
        <p className="text-xs text-muted" id="ob-days-label">Días con avisos</p>
        <div className="mt-1.5 flex justify-between gap-1" role="group" aria-labelledby="ob-days-label">
          {WEEK_DAYS.map((d) => {
            const on = !state.quietDays.includes(d.n);
            return (
              <button key={d.n} type="button" aria-pressed={on} aria-label={`${d.name}: ${on ? "con avisos" : "sin avisos"}`}
                onClick={() => set({ ...state, quietDays: on ? [...state.quietDays, d.n] : state.quietDays.filter((x) => x !== d.n) })}
                className={cn("flex size-11 items-center justify-center rounded-full text-sm font-semibold transition-colors", on ? "key-primary text-white" : "bg-fill-strong text-muted")}>{d.short}</button>
            );
          })}
        </div>
        {quietDaysLabel(state.quietDays) && (
          <p className="mt-2 text-xs text-muted">{quietDaysLabel(state.quietDays)}, silencio todo el día: sin resumen ni avisos de atrasadas o redes. Los recordatorios de tareas con hora sí suenan.</p>
        )}
      </div>
      {clash && (
        <div className="ob-drop-msg mt-3 rounded-2xl border border-border bg-surface p-3 text-sm" role="alert">
          <p>Tu resumen de las <b>{state.digestTime}</b> cae dentro y no llegaría.</p>
          <button type="button" onClick={() => setQ({ ...state.quiet, end: state.digestTime })} className="mt-1 min-h-11 font-semibold text-accent">Acabar el silencio a las {state.digestTime}</button>
        </div>
      )}
    </Screen>
  );
}

function AllowPhase({ vapidPublicKey, anyOn, onDone }: { vapidPublicKey: string | null; anyOn: boolean; onDone: () => void }) {
  const iosInstall = useSyncExternalStore(noSubscribe, needsIosInstall, () => false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function enable() {
    start(async () => {
      setMsg(null);
      try {
        if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window) || !vapidPublicKey) { onDone(); return; }
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
          const reg = await navigator.serviceWorker.ready;
          const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) }));
          const json = sub.toJSON();
          await savePushSubscription({ endpoint: sub.endpoint, keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" }, userAgent: navigator.userAgent.slice(0, 300) });
        }
        onDone();
      } catch {
        setMsg("No se pudieron activar ahora. Puedes hacerlo luego en Ajustes.");
      }
    });
  }

  if (iosInstall) {
    return (
      <Screen footer={<Primary onClick={onDone} arrow>Seguir</Primary>}>
        <Title align="left" sub="En iPhone los avisos solo llegan si abres BiBuru desde su icono. Son 3 toques.">Ponme en tu <Hl>pantalla de inicio</Hl></Title>
        <ol className="mt-5 flex flex-col gap-4">
          <li className="ob-piece" style={{ "--i": 0 } as React.CSSProperties}>
            <p className="flex items-center gap-3 font-semibold"><Num n={1} />Toca Compartir en Safari</p>
            <div className="mt-2 ml-11 flex items-center justify-around rounded-full border border-border bg-surface px-2 py-1.5 text-muted" aria-hidden>
              <span className="text-lg">‹</span><span className="text-lg">›</span>
              <span className="flex size-10 items-center justify-center rounded-xl text-accent shadow-[0_0_0_2px_var(--color-accent)]"><Share className="size-5" /></span>
              <span className="size-5 rounded border-2 border-current opacity-60" /><span className="size-5 rounded border-2 border-current opacity-60" />
            </div>
          </li>
          <li className="ob-piece" style={{ "--i": 1 } as React.CSSProperties}>
            <p className="flex items-center gap-3 font-semibold"><Num n={2} />Elige «Añadir a pantalla de inicio»</p>
            <div className="mt-2 ml-11 flex min-h-12 items-center justify-between rounded-2xl border border-border bg-surface px-4 text-sm" aria-hidden>Añadir a pantalla de inicio <SquarePlus className="size-5" /></div>
          </li>
          <li className="ob-piece" style={{ "--i": 2 } as React.CSSProperties}>
            <p className="flex items-center gap-3 font-semibold"><Num n={3} />Abre BiBuru desde su icono</p>
            <div className="mt-2 ml-11 flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-sm"><Buru size={40} mood="still" glow={false} />A partir de ahí entra siempre por el icono y activa los avisos en Ajustes.</div>
          </li>
        </ol>
        <p className="mt-5 flex items-start gap-2 rounded-2xl border border-border bg-surface p-3 text-sm text-muted"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden />Tus datos son los mismos: no hay que volver a registrarse.</p>
      </Screen>
    );
  }

  return (
    <Screen footer={<>
      {msg && <p className="text-center text-sm text-bad" role="alert">{msg}</p>}
      <Primary onClick={anyOn ? enable : onDone} disabled={pending}><Bell className="size-5" aria-hidden />{pending ? "Activando…" : anyOn ? "Permitir avisos" : "Seguir"}</Primary>
      {anyOn && <Ghost onClick={onDone}>Ahora no</Ghost>}
    </>}>
      <div className="relative mx-auto mt-10 flex size-44 items-center justify-center">
        {[0, 1, 2].map((i) => <span key={i} className="ob-ripple absolute inset-0 rounded-full border-2 border-[var(--color-accent-2)]" style={{ "--i": i } as React.CSSProperties} aria-hidden />)}
        <span className="key-primary flex size-28 items-center justify-center rounded-full text-white"><Bell className="ob-bell size-12" aria-hidden /></span>
      </div>
      <div className="mt-10"><Title sub={anyOn ? "Tu móvil te preguntará ahora. Si dices que no, lo puedes activar luego en Ajustes." : "Sin avisos: lo verás todo al abrir BiBuru."}>Último toque: <Hl>los avisos</Hl></Title></div>
    </Screen>
  );
}

function Num({ n }: { n: number }) {
  return <span className="key-primary flex size-8 shrink-0 items-center justify-center rounded-full text-sm text-white">{n}</span>;
}
