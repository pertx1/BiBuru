"use client";

import { Check, Ellipsis, Store } from "lucide-react";
import { useState } from "react";
import { SECTION_ICONS } from "@/components/layout/nav-items";
import { SECTION_BY_KEY, type SectionKey } from "@/lib/home/nav";
import { APPAREL_MODES, KINDS, MODULES, OFFERED_MODULES, PROFILE_COLORS, type ApparelMode, type Kind, type ModuleId } from "@/lib/onboarding/catalog";
import { tabsFor } from "@/lib/onboarding/plan";
import { cn } from "@/lib/utils";
import { Buru } from "./buru";
import { APPAREL_ICONS, KIND_ICONS, MODULE_ICONS } from "./icons";
import { Hl, Primary, Screen, Switch, Title } from "./ui";

const COLOR_NAMES: Record<string, string> = { "#1951fc": "azul", "#0ea5e9": "celeste", "#0b8a63": "verde", "#d97706": "naranja", "#e11d48": "rojo", "#7c3aed": "morado", "#0f172a": "noche" };
/** Nombre corto de cada sección en la tarjeta del perfil. */
const SECTION: Record<ModuleId, string> = { sales: "Pedidos", stock: "Stock", expenses: "Gastos", content: "Contenido", social: "Redes", goals: "Objetivos", production: "Producción" };
/** «Creador UGC» → «creador UGC» (solo la primera letra; las siglas se quedan). */
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Nombre y color del perfil. Buru se viste del color elegido (047); el campo sube la etiqueta al enfocarlo (098). */
export function BusinessStep({ name, setName, color, setColor, onNext }: { name: string; setName: (v: string) => void; color: string; setColor: (c: string) => void; onNext: () => void }) {
  const [focus, setFocus] = useState(false);
  const [shake, setShake] = useState(0);
  const ok = name.trim().length > 0;
  const up = focus || name.length > 0;
  const go = () => (ok ? onNext() : setShake((n) => n + 1));
  return (
    <Screen footer={<Primary soft disabled={!ok} onClick={go}>Continuar</Primary>}>
      <Title sub="Tu negocio, tu marca o tu canal. Buru se viste de su color.">¿Cómo se <Hl>llama</Hl>?</Title>
      <div className="mt-4 flex flex-col items-center">
        <Buru size={136} tint={color} key={color} mood="surprise" />
        <span className="mt-1 inline-flex max-w-full items-center gap-2 truncate rounded-full px-4 py-1.5 font-display text-lg text-white shadow-[0_8px_20px_-8px_rgb(10_26_74/0.5)]" style={{ backgroundColor: color }}>
          <Store className="size-4 shrink-0" aria-hidden />{name.trim() || "Tu negocio"}
        </span>
      </div>
      <div key={shake} className={cn("relative mt-6", shake > 0 && "ob-shake")}>
        <span aria-hidden className={cn("ob-field-halo pointer-events-none absolute -inset-1 rounded-[16px] shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-accent)_35%,transparent)]", focus ? "opacity-100" : "opacity-0")} />
        <label className={cn("ob-field-label pointer-events-none absolute top-[1.1rem] left-4 z-[1] text-base text-muted", up && "-translate-y-[0.8rem] scale-[0.78]")} htmlFor="ob-biz">Nombre del perfil</label>
        <input id="ob-biz" value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} onKeyDown={(e) => e.key === "Enter" && go()}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} placeholder={focus ? "Ej.: Akerra, Taller Norte, @tucanal" : ""} enterKeyHint="next"
          className={cn("h-16 w-full rounded-xl border border-border bg-surface px-4 pt-5 text-lg outline-none", shake > 0 && !ok && "border-bad")} />
        {shake > 0 && !ok && <p className="ob-drop-msg mt-2 text-sm font-medium text-bad" role="alert">Ponle un nombre, aunque sea provisional.</p>}
      </div>
      <p className="mt-5 text-sm text-muted">Su color</p>
      <div className="mt-2 flex flex-wrap gap-2.5" role="radiogroup" aria-label="Color del perfil">
        {PROFILE_COLORS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={`Color ${COLOR_NAMES[c] ?? c}`} onClick={() => setColor(c)}
            className={cn("flex size-11 items-center justify-center rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_6px_14px_-6px_rgb(10_26_74/0.5)] transition-transform duration-300 active:scale-95", color === c && "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[var(--color-accent)]")}
            style={{ backgroundColor: c }}>
            {color === c && <Check className="ob-check size-5 text-white" aria-hidden />}
          </button>
        ))}
      </div>
    </Screen>
  );
}

/** Tarjeta viva del perfil (039): cambia de icono, tipo y secciones al tocar cada tipo; lleva el color elegido. */
function LiveCard({ name, color, kind, modules }: { name: string; color: string; kind: Kind | null; modules: ModuleId[] }) {
  const k = KINDS.find((x) => x.id === kind);
  const Icon = kind ? KIND_ICONS[kind] : Store;
  return (
    <div className="relative overflow-hidden rounded-[26px] p-5 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_24px_44px_-20px_rgb(10_26_74/0.6)]"
      style={{ backgroundImage: `linear-gradient(140deg, color-mix(in oklab, ${color} 70%, white), ${color} 55%, color-mix(in oklab, ${color} 75%, black))` }}>
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgb(255_255_255/0.35),transparent_45%)]" />
      <span key={kind ?? "x"} className="ob-check relative flex size-11 items-center justify-center rounded-2xl bg-white/20"><Icon className="size-6" aria-hidden /></span>
      <p className="relative mt-4 max-w-[70%] truncate font-display text-[1.9rem] leading-none">{name}</p>
      <p className="relative mt-1 text-sm text-white/85">{k?.label ?? "Elige qué es"}</p>
      <p key={modules.join()} className="ob-roll num relative mt-3 max-w-[74%] text-[0.72rem] text-white/85">{modules.map((m) => SECTION[m]).join(" · ") || "Sin secciones"}</p>
      <div className="absolute -right-3 -bottom-4"><Buru size={124} tint={color} /></div>
    </div>
  );
}

/**
 * Tipo de perfil: tarjeta viva arriba (039) y cuadrícula de teclas que se iluminan (040). Buru explica lo que enciende.
 * En «Ropa personalizada» pregunta además si estampa o compra el stock hecho (decide Producción).
 */
export function KindStep({ name, color, kind, modules, apparelMode, onPick, onApparel, onNext }: {
  name: string; color: string; kind: Kind | null; modules: ModuleId[]; apparelMode: ApparelMode | null;
  onPick: (k: Kind) => void; onApparel: (m: ApparelMode) => void; onNext: () => void;
}) {
  const k = KINDS.find((x) => x.id === kind);
  return (
    <Screen footer={<Primary onClick={onNext} disabled={!kind}>Continuar</Primary>}>
      <Title align="left" sub="Elige el más parecido. Luego lo ajustas.">¿Qué <Hl>es</Hl> {name}?</Title>
      <div className="mt-4"><LiveCard name={name} color={color} kind={kind} modules={modules} /></div>
      <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tipo de perfil">
        {KINDS.map((x, i) => {
          const Icon = KIND_ICONS[x.id];
          const on = kind === x.id;
          const wide = x.id === "other";
          return (
            <button key={x.id} type="button" role="radio" aria-checked={on} onClick={() => onPick(x.id)} style={{ "--i": i } as React.CSSProperties} title={x.hint}
              className={cn("ob-piece flex items-center justify-center rounded-[18px] border px-1.5 py-2 text-center text-[0.8rem] leading-tight font-medium active:scale-[0.97]",
                wide ? "col-span-3 min-h-12 flex-row gap-2" : "min-h-[5.2rem] flex-col gap-1.5",
                on ? "key-primary border-transparent text-white shadow-[0_0_0_1.5px_#8fd2ff,0_10px_26px_-8px_rgb(25_81_252/0.8)]" : "border-border bg-surface")}>
              <Icon className={cn("size-6 shrink-0", wide && "size-5", on ? "" : "text-accent")} aria-hidden />{x.label}
            </button>
          );
        })}
      </div>
      {k && (
        <div key={k.id} className="ob-drop-msg mt-3 flex items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-2.5 text-sm">
          <Buru size={36} mood="still" glow={false} />
          <span><span className="text-muted">{k.hint}.</span> Para {lowerFirst(k.label)} te enciendo {listJoin(modules.map((m) => SECTION[m].toLowerCase()))}.</span>
        </div>
      )}
      {kind === "custom_apparel" && (
        <div className="ob-drop-msg mt-4">
          <p className="font-display text-lg">¿Cómo lo haces?</p>
          <div className="mt-2 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Cómo haces la ropa">
            {APPAREL_MODES.map((m) => {
              const Icon = APPAREL_ICONS[m.id];
              const on = apparelMode === m.id;
              return (
                <button key={m.id} type="button" role="radio" aria-checked={on} onClick={() => onApparel(m.id)}
                  className={cn("flex min-h-[5.6rem] flex-col justify-between gap-2 rounded-[20px] border p-3.5 text-left active:scale-[0.98]",
                    on ? "key-primary border-transparent text-white" : "border-border bg-surface")}>
                  <span className="flex items-center justify-between">
                    <Icon className={cn("size-5", !on && "text-accent")} aria-hidden />
                    <span className={cn("flex size-6 items-center justify-center rounded-full", on ? "bg-white text-accent" : "border-2 border-border")} aria-hidden>{on && <Check className="ob-check size-3.5" strokeWidth={3} />}</span>
                  </span>
                  <span><span className="block font-semibold leading-tight">{m.label}</span><span className={cn("block text-[0.75rem] leading-snug", on ? "text-white/85" : "text-muted")}>{m.hint}</span></span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted">{apparelMode === "stock" ? "Sin Producción: te dejo stock y pedidos." : apparelMode === "print" ? "Con Producción: diseños, bolsa de impresión y reglas (si está disponible en tu cuenta)." : "Elige una: cambia las secciones que te enciendo."}</p>
        </div>
      )}
    </Screen>
  );
}

function listJoin(xs: string[]): string {
  if (xs.length <= 1) return xs[0] ?? "lo básico";
  return `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
}

/** Módulos: constelación que se enciende alrededor de Buru (046), teclas con interruptor (043) y lo que tendrás a mano (044). */
export function ModulesStep({ name, kind, modules, allowProduction, onToggle, onNext }: { name: string; kind: Kind | null; modules: ModuleId[]; allowProduction: boolean; onToggle: (m: ModuleId) => void; onNext: () => void }) {
  const list = allowProduction ? MODULES : OFFERED_MODULES;
  const k = KINDS.find((x) => x.id === kind);
  const n = modules.length;
  // Solo el dueño puede encender Producción: es la misma regla que la barra simple (`featuresFor`).
  const simple = !allowProduction;
  const tabs = tabsFor({ kind, modules }, { simple });
  const labelOf = (t: SectionKey) => (simple && t === "negocios" ? "Vender" : SECTION_BY_KEY.get(t)?.label ?? t);
  return (
    <Screen footer={<Primary onClick={onNext} disabled={!n}>{n ? <>Continuar · <span key={n} className="ob-roll">{n}</span> {n === 1 ? "encendida" : "encendidas"}</> : "Enciende al menos una"}</Primary>}>
      <Title align="left" sub={k ? `He encendido lo típico de ${lowerFirst(k.label)}. Toca para cambiarlo.` : "Toca para encender o apagar."}><Hl>Enciende</Hl> lo que vas a usar</Title>
      <Constellation list={list.map((m) => m.id)} on={modules} />
      <div className="grid grid-cols-2 gap-2.5">
        {list.map((m) => {
          const Icon = MODULE_ICONS[m.id];
          const on = modules.includes(m.id);
          return (
            <button key={m.id} type="button" role="switch" aria-checked={on} onClick={() => onToggle(m.id)}
              className={cn("flex min-h-[6.4rem] flex-col justify-between rounded-[20px] border border-border bg-surface p-3.5 text-left transition-opacity duration-300 active:scale-[0.98]",
                on ? "opacity-100 shadow-[0_0_0_1.5px_color-mix(in_oklab,var(--color-accent)_55%,transparent),0_12px_28px_-14px_var(--color-accent)]" : "opacity-60")}>
              <span className="flex items-center justify-between"><Icon className={cn("size-5", on && "text-accent")} aria-hidden /><Switch on={on} /></span>
              <span><span className="block font-semibold">{m.label}</span><span className="block text-[0.75rem] leading-snug text-muted">{m.hint}</span></span>
            </button>
          );
        })}
      </div>
      <div className="mt-5">
        <p className="text-xs text-muted">Lo que tendrás a mano en {name}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {modules.map((m) => { const Icon = MODULE_ICONS[m]; return <span key={m} className="ob-saved inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-[0.8rem] font-medium"><Icon className="size-3.5 text-accent" aria-hidden />{SECTION[m]}</span>; })}
        </div>
        <p className="mt-4 text-xs text-muted">Tu barra de abajo</p>
        <div key={tabs.join()} className="ob-drop-msg glass mt-2 flex items-center justify-around gap-0.5 rounded-full px-1.5 py-1.5" aria-label={`Tu barra de abajo: ${tabs.map(labelOf).join(", ")} y Más`}>
          {[...tabs.map((t, i) => ({ l: labelOf(t), I: simple && t === "negocios" ? Store : SECTION_ICONS[t], on: i === 0 })), { l: "Más", I: Ellipsis, on: false }].map((t) => (
            <span key={t.l} className={cn("flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-full px-1 py-1 text-[0.62rem]", t.on ? "key-primary text-white" : "text-muted")} aria-hidden><t.I className="size-4" /><span className="max-w-full truncate">{t.l}</span></span>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Pedidos, stock y gastos viven dentro de Negocios. Tareas, notas, calendario y búsqueda van siempre incluidos; la barra la cambias en Ajustes.</p>
      </div>
    </Screen>
  );
}

/** Constelación (046): Buru en el centro y cada sección como una estrella unida a él; las encendidas brillan. Solo adorno. */
function Constellation({ list, on }: { list: ModuleId[]; on: ModuleId[] }) {
  const W = 340, H = 176, cx = W / 2, cy = H / 2;
  const pts = list.map((id, i) => {
    const a = -Math.PI / 2 + (i / list.length) * Math.PI * 2;
    return { id, x: cx + Math.cos(a) * 140, y: cy + Math.sin(a) * 68 };
  });
  return (
    <div className="relative mx-auto my-3 aspect-[340/176] w-full max-w-[22rem]" aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible">
        {pts.map((p) => {
          const lit = on.includes(p.id);
          return <line key={p.id} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="var(--color-accent)" strokeWidth={lit ? 1.6 : 1} strokeDasharray={lit ? undefined : "3 5"} opacity={lit ? 0.7 : 0.3} />;
        })}
      </svg>
      <div className="absolute top-1/2 left-1/2 -mt-9 -ml-9"><Buru size={72} /></div>
      {pts.map((p) => {
        const Icon = MODULE_ICONS[p.id];
        const lit = on.includes(p.id);
        return (
          <span key={p.id} className="absolute -mt-4 -ml-4" style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}>
            <span className={cn("flex size-8 items-center justify-center rounded-full transition-transform duration-500 [transition-timing-function:var(--ob-spring)]",
              lit ? "key-primary scale-110 text-white shadow-[0_0_18px_rgb(92_200_255/0.75)]" : "scale-90 border border-dashed border-[var(--color-contour)] text-muted")}>
              <Icon className="size-4" />
            </span>
          </span>
        );
      })}
    </div>
  );
}
