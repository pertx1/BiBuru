"use client";

import {
  ArrowLeft, AtSign, Bell, Boxes, Briefcase, Camera, Check, CheckSquare, Clapperboard, Handshake, Package, Palette, Printer,
  Receipt, Shirt, ShoppingBag, Sparkles, Store, Target, Users, Wallet, X, type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { finishOnboarding, saveOnboardingProgress } from "@/app/bienvenida/actions";
import { savePushSubscription } from "@/app/(app)/ajustes/actions";
import { cn } from "@/lib/utils";
import {
  KINDS, OFFERED_MODULES, PROFILE_COLORS, STAGES, STATEMENTS, USE_CASES,
  type Kind, type ModuleId, type StatementId, type UseCase,
} from "@/lib/onboarding/catalog";
import {
  firstName, goalFor, modulesFor, needsBusiness, progressOf, sliderToValue, stepsFor, suggestKind, valueToSlider, type Step,
} from "@/lib/onboarding/plan";

export type Initial = {
  step: Step;
  name: string;
  useCases: UseCase[];
  stage: string | null;
  statements: Partial<Record<StatementId, boolean>>;
  digestTime: string;
};

const USE_ICONS: Record<UseCase, LucideIcon> = { products: Package, services: Handshake, content: Clapperboard, clients: Users, personal: CheckSquare };
const KIND_ICONS: Record<Kind, LucideIcon> = { online_shop: ShoppingBag, local_shop: Store, custom_apparel: Shirt, services: Briefcase, creator: Camera, personal_brand: Sparkles, agency: Palette, other: Briefcase };
const MODULE_ICONS: Record<ModuleId, LucideIcon> = { sales: Receipt, stock: Boxes, expenses: Wallet, content: Clapperboard, social: AtSign, goals: Target, production: Printer };
const DIGEST_TIMES = ["07:00", "07:30", "08:00", "08:30", "09:00", "10:00"];

const INTRO = [
  { title: <>Todo lo tuyo, en <Hl>un solo sitio</Hl></>, text: "Pedidos, gastos, tareas, ideas y redes. Sin libretas ni mil apps." },
  { title: <>Apuntar cuesta <Hl>5 segundos</Hl></>, text: "Lo escribes como te salga y Buru lo ordena por ti." },
  { title: <>Buru te avisa de <Hl>lo importante</Hl></>, text: "Quién te debe, qué falta en stock y qué toca publicar hoy." },
];

/** Palabra destacada del título (en azul, sin cursiva). */
function Hl({ children }: { children: React.ReactNode }) {
  return <span className="text-accent">{children}</span>;
}

function urlBase64ToUint8Array(b64: string) {
  const padding = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function Onboarding({ initial, allowProduction, vapidPublicKey }: { initial: Initial; allowProduction: boolean; vapidPublicKey: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initial.step);
  const [back, setBack] = useState(false);
  const [intro, setIntro] = useState(0);
  const [name, setName] = useState(initial.name);
  const [useCases, setUseCases] = useState<UseCase[]>(initial.useCases);
  const [stage, setStage] = useState<string | null>(initial.stage);
  const [statements, setStatements] = useState(initial.statements);
  const [bizName, setBizName] = useState("");
  const [color, setColor] = useState<string>(PROFILE_COLORS[0]);
  const [kind, setKind] = useState<Kind | null>(null);
  const [modules, setModules] = useState<ModuleId[]>([]);
  const [goal, setGoal] = useState<number | null>(null);
  const [digestTime, setDigestTime] = useState(initial.digestTime);
  const [created, setCreated] = useState<string[]>([]);

  const goalSpec = useMemo(() => goalFor(modules), [modules]);
  const steps = useMemo(() => stepsFor(useCases, goalSpec), [useCases, goalSpec]);
  const progress = progressOf(steps, step);
  const nick = firstName(name);

  function answersNow() {
    return { name: name.trim(), useCases, stage, statements };
  }

  function go(to: Step, opts: { back?: boolean } = {}) {
    setBack(opts.back === true);
    setStep(to);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
    if (!["build", "promise", "done"].includes(to)) void saveOnboardingProgress({ step: to, answers: answersNow() }).catch(() => {});
  }
  function next() {
    const i = steps.indexOf(step);
    let to = steps[i + 1] ?? "done";
    // Al entrar en el perfil, se proponen tipo y módulos según lo que ha contado.
    if (to === "kind" && kind === null) { const k = suggestKind(useCases); setKind(k); setModules(modulesFor(k, { allowProduction })); }
    if (to === "goal" && goal === null && goalSpec) setGoal(goalSpec.initial);
    if (to === "goal" && !goalSpec) to = steps[i + 2] ?? "notify";
    go(to);
  }
  function prev() {
    const i = steps.indexOf(step);
    if (i > 0) go(steps[i - 1], { back: true });
  }

  const showTop = step !== "intro" && step !== "build" && step !== "done";
  const canBack = showTop && step !== "promise" && steps.indexOf(step) > 1;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5">
      {showTop && (
        <div className="flex items-center gap-3 pt-4">
          <button type="button" onClick={prev} disabled={!canBack} aria-label="Atrás"
            className={cn("flex size-11 items-center justify-center rounded-full", canBack ? "text-foreground" : "invisible")}>
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-fill" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Avance">
            <div className="ob-bar h-full w-full origin-left rounded-full" style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
          </div>
          <Image src="/brand/buru-128.webp" alt="" width={28} height={28} className="size-7" />
        </div>
      )}

      <div key={step} className={cn("flex flex-1 flex-col", back ? "ob-enter-back" : "ob-enter")}>
        {step === "intro" && (
          <Screen
            footer={<>
              <Dots n={INTRO.length} i={intro} />
              <Primary onClick={() => (intro < INTRO.length - 1 ? setIntro(intro + 1) : next())}>{intro < INTRO.length - 1 ? "Siguiente" : "Empezar"}</Primary>
              {intro < INTRO.length - 1 && <Ghost onClick={next}>Saltar</Ghost>}
            </>}>
            <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
              <Buru size="xl" mood="float" />
              <div key={intro} className="ob-enter flex flex-col gap-3">
                <h1 className="font-display text-4xl">{INTRO[intro].title}</h1>
                <p className="text-base text-muted">{INTRO[intro].text}</p>
              </div>
            </div>
          </Screen>
        )}

        {step === "name" && (
          <Screen footer={<Primary onClick={next} disabled={!name.trim()}>Continuar</Primary>}>
            <Title sub="Así te llamará Buru.">¿Cómo te <Hl>llamas</Hl>?</Title>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value.slice(0, 80))} onKeyDown={(e) => e.key === "Enter" && name.trim() && next()}
              placeholder="Tu nombre" autoComplete="given-name" aria-label="Tu nombre"
              className="mt-8 min-h-14 w-full rounded-2xl border border-border bg-surface px-5 text-xl" />
          </Screen>
        )}

        {step === "use" && (
          <Screen footer={<Primary onClick={next} disabled={!useCases.length}>Continuar</Primary>}>
            <Title sub="Marca todo lo que encaje contigo.">{nick ? <>{nick}, ¿para qué vas a <Hl>usar BiBuru</Hl>?</> : <>¿Para qué vas a <Hl>usar BiBuru</Hl>?</>}</Title>
            <div className="mt-6 flex flex-col gap-2.5">
              {USE_CASES.map((u) => (
                <Option key={u.id} icon={USE_ICONS[u.id]} label={u.label} hint={u.hint} multi checked={useCases.includes(u.id)}
                  onClick={() => setUseCases((c) => (c.includes(u.id) ? c.filter((x) => x !== u.id) : [...c, u.id]))} />
              ))}
            </div>
          </Screen>
        )}

        {step === "stage" && (
          <Screen footer={<Primary onClick={next} disabled={!stage}>Continuar</Primary>}>
            <Title sub="No hay respuesta mala: así sé por dónde empezar.">¿En qué <Hl>punto</Hl> estás?</Title>
            <div className="mt-6 flex flex-col gap-2.5">
              {STAGES.map((s) => <Option key={s.id} label={s.label} hint={s.hint} checked={stage === s.id} onClick={() => setStage(s.id)} />)}
            </div>
          </Screen>
        )}

        {step === "statements" && (
          <Statements value={statements} onChange={setStatements} onDone={next} />
        )}

        {step === "pause" && (
          <Screen footer={<Primary onClick={next}>Vamos</Primary>}>
            <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
              <Buru size="lg" mood="pop" />
              <h1 className="font-display text-4xl">Ahora, tu <Hl>primer perfil</Hl></h1>
              <p className="text-base text-muted">Un perfil es tu negocio, tu marca o tu canal. Luego puedes crear todos los que quieras, cada uno a su medida.</p>
            </div>
          </Screen>
        )}

        {step === "business" && (
          <Screen footer={<Primary onClick={next} disabled={!bizName.trim()}>Continuar</Primary>}>
            <Title sub="El nombre de tu negocio, marca o canal.">¿Cómo se <Hl>llama</Hl>?</Title>
            <input autoFocus value={bizName} onChange={(e) => setBizName(e.target.value.slice(0, 60))} onKeyDown={(e) => e.key === "Enter" && bizName.trim() && next()}
              placeholder="Ej.: Akerra, Taller Norte, @tucanal" aria-label="Nombre del perfil"
              className="mt-8 min-h-14 w-full rounded-2xl border border-border bg-surface px-5 text-xl" />
            <p className="mt-6 text-sm text-muted">Su color</p>
            <div className="mt-2 flex flex-wrap gap-3" role="radiogroup" aria-label="Color del perfil">
              {PROFILE_COLORS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={`Color ${c}`} onClick={() => setColor(c)}
                  className={cn("flex size-11 items-center justify-center rounded-full ring-offset-2 ring-offset-transparent transition-transform active:scale-95", color === c && "ring-2 ring-accent")}
                  style={{ backgroundColor: c }}>
                  {color === c && <Check className="size-5 text-white" aria-hidden />}
                </button>
              ))}
            </div>
          </Screen>
        )}

        {step === "kind" && (
          <Screen footer={<Primary onClick={next} disabled={!kind}>Continuar</Primary>}>
            <Title sub="Según el tipo, preparo lo que necesitas (lo puedes cambiar luego).">¿Qué <Hl>es</Hl> {bizName.trim() || "tu perfil"}?</Title>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              {KINDS.map((k) => {
                const Icon = KIND_ICONS[k.id];
                const on = kind === k.id;
                return (
                  <button key={k.id} type="button" aria-pressed={on} onClick={() => { setKind(k.id); setModules(modulesFor(k.id, { allowProduction })); }}
                    className={cn("flex min-h-28 flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-transform active:scale-[0.98]",
                      on ? "key-primary border-transparent bg-accent text-accent-foreground" : "border-border bg-surface")}>
                    <Icon className="size-6" aria-hidden />
                    <span className="font-semibold leading-tight">{k.label}</span>
                    <span className={cn("text-xs leading-snug", on ? "text-accent-foreground/85" : "text-muted")}>{k.hint}</span>
                  </button>
                );
              })}
            </div>
          </Screen>
        )}

        {step === "modules" && (
          <Screen footer={<Primary onClick={next} disabled={!modules.length}>Continuar</Primary>}>
            <Title sub="Enciendo lo que suele usar alguien como tú. Toca para cambiarlo.">Esto es lo que <Hl>vas a usar</Hl></Title>
            <div className="mt-6 flex flex-col gap-2.5">
              {(allowProduction ? [...OFFERED_MODULES, { id: "production" as const, label: "Producción", hint: "Diseños, bolsa de impresión y reglas" }] : OFFERED_MODULES).map((m) => (
                <Option key={m.id} icon={MODULE_ICONS[m.id]} label={m.label} hint={m.hint} toggle checked={modules.includes(m.id)}
                  onClick={() => setModules((c) => (c.includes(m.id) ? c.filter((x) => x !== m.id) : [...c, m.id]))} />
              ))}
            </div>
            <p className="mt-4 text-sm text-muted">Tareas, notas, calendario y búsqueda van siempre incluidos.</p>
          </Screen>
        )}

        {step === "goal" && goalSpec && (
          <Screen footer={<><Primary onClick={next}>Continuar</Primary><Ghost onClick={() => { setGoal(null); next(); }}>Saltar este paso</Ghost></>}>
            <Title sub="Sé ambicioso. Con un objetivo claro, Buru te dice cuánto te falta.">¿A qué <Hl>aspiras</Hl>?</Title>
            <div className="mt-10 flex flex-col items-center text-center">
              <p className="font-display text-6xl tabular-nums tracking-[-0.04em]">{(goal ?? goalSpec.initial).toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions)}{goalSpec.type === "revenue" ? " €" : ""}</p>
              <p className="mt-1 text-base text-muted">{goalSpec.type === "revenue" ? "al mes" : "seguidores"}</p>
            </div>
            <input type="range" min={0} max={1000} step={1} aria-label="Tu objetivo"
              value={Math.round(valueToSlider(goalSpec, goal ?? goalSpec.initial) * 1000)}
              onChange={(e) => setGoal(sliderToValue(goalSpec, Number(e.target.value) / 1000))}
              className="ob-range mt-10 w-full" />
            <div className="mt-2 flex justify-between text-xs text-muted">
              <span>{goalSpec.min.toLocaleString("es-ES")}</span>
              <span>{goalSpec.max.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions)}</span>
            </div>
          </Screen>
        )}

        {step === "notify" && (
          <Notify vapidPublicKey={vapidPublicKey} digestTime={digestTime} setDigestTime={setDigestTime} nick={nick} onDone={next} />
        )}

        {step === "build" && (
          <Build
            labels={[
              needsBusiness(useCases) && bizName ? `Creando «${bizName.trim()}»` : "Preparando tu espacio",
              "Encendiendo lo que vas a usar",
              goal ? "Poniendo tu objetivo" : "Ordenando tu Inicio",
              "Escribiendo tus primeros pasos",
              "Programando tu resumen diario",
            ]}
            run={() => finishOnboarding({
              name: name.trim(), useCases, stage, statements, digestTime,
              business: needsBusiness(useCases) ? { name: bizName.trim() || name.trim() || "Mi negocio", kind, color, modules } : null,
              goal: goalSpec ? goal : null,
            })}
            onDone={(items) => { setCreated(items); go("promise"); }}
          />
        )}

        {step === "promise" && <Pledge nick={nick || name.trim()} onDone={() => go("done")} />}

        {step === "done" && (
          <Screen footer={<Primary onClick={() => { router.replace("/"); router.refresh(); }}>Entrar en BiBuru</Primary>}>
            <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
              <Buru size="lg" mood="pop" />
              <h1 className="font-display text-4xl">Todo listo{nick ? `, ${nick}` : ""}</h1>
              <p className="text-base text-muted">Esto es lo que te he preparado:</p>
              <ul className="flex w-full flex-col gap-2 text-left">
                {created.map((c) => (
                  <li key={c} className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-good text-white"><Check className="size-3.5" aria-hidden /></span>{c}
                  </li>
                ))}
              </ul>
            </div>
          </Screen>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- piezas

function Screen({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <>
      <div className="flex flex-1 flex-col pt-6">{children}</div>
      <div className="ob-footer sticky bottom-0 -mx-5 flex flex-col gap-2 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{footer}</div>
    </>
  );
}

function Title({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="flex flex-col gap-2 text-center">
      <h1 className="font-display text-[2rem] leading-[1.05]">{children}</h1>
      {sub && <p className="text-base text-muted">{sub}</p>}
    </div>
  );
}

function Primary({ children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...p}
      className="key-primary min-h-14 w-full rounded-full bg-accent px-6 text-base font-semibold text-accent-foreground transition-[transform,opacity] active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100">
      {children}
    </button>
  );
}

function Ghost({ children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className="min-h-11 w-full text-sm font-medium text-muted">{children}</button>;
}

function Dots({ n, i }: { n: number; i: number }) {
  return (
    <div className="mb-2 flex justify-center gap-1.5" aria-hidden>
      {Array.from({ length: n }, (_, k) => <span key={k} className={cn("h-1.5 rounded-full transition-[background-color]", k === i ? "w-6 bg-accent" : "w-1.5 bg-fill-strong")} />)}
    </div>
  );
}

function Buru({ size, mood }: { size: "lg" | "xl"; mood: "float" | "pop" }) {
  const px = size === "xl" ? 208 : 160;
  return (
    <Image src="/brand/buru.webp" alt="Buru" width={px} height={px} priority
      className={cn("drop-shadow-[0_24px_40px_rgb(25_81_252_/_0.35)]", mood === "float" ? "ob-float" : "ob-pop")} style={{ width: px, height: px }} />
  );
}

function Option({ label, hint, icon: Icon, checked, multi, toggle, onClick }: {
  label: string; hint?: string; icon?: LucideIcon; checked: boolean; multi?: boolean; toggle?: boolean; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} role={toggle ? "switch" : multi ? "checkbox" : "radio"} aria-checked={checked}
      className={cn("flex min-h-16 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-transform active:scale-[0.99]",
        checked && !toggle ? "key-primary border-transparent bg-accent text-accent-foreground" : "border-border bg-surface")}>
      {Icon && <Icon className="size-5 shrink-0" aria-hidden />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{label}</span>
        {hint && <span className={cn("text-sm", checked && !toggle ? "text-accent-foreground/85" : "text-muted")}>{hint}</span>}
      </span>
      {toggle ? (
        <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition-[background-color]", checked ? "bg-accent" : "bg-fill-strong")} aria-hidden>
          <span className={cn("absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform", checked && "translate-x-5")} />
        </span>
      ) : (
        <span className={cn("flex size-6 shrink-0 items-center justify-center border-2", multi ? "rounded-md" : "rounded-full", checked ? "border-white bg-white text-accent" : "border-border")} aria-hidden>
          {checked && <Check className="size-4" />}
        </span>
      )}
    </button>
  );
}

/** «¿Te identificas con esto?»: una frase por tarjeta, ✕ / ✓ (o deslizar). */
function Statements({ value, onChange, onDone }: { value: Partial<Record<StatementId, boolean>>; onChange: (v: Partial<Record<StatementId, boolean>>) => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<number | null>(null);
  const s = STATEMENTS[i];

  function answer(yes: boolean) {
    if (leaving) return;
    setLeaving(yes ? 1 : -1);
    window.setTimeout(() => {
      onChange({ ...value, [s.id]: yes });
      setLeaving(0); setDx(0);
      if (i < STATEMENTS.length - 1) setI(i + 1); else onDone();
    }, 220);
  }

  const shift = leaving ? leaving * 480 : dx;
  return (
    <Screen footer={
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => answer(false)} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border border-border bg-surface font-semibold active:scale-[0.98]">
          <X className="size-5 text-bad" aria-hidden />No
        </button>
        <button type="button" onClick={() => answer(true)} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border border-border bg-surface font-semibold active:scale-[0.98]">
          <Check className="size-5 text-good" aria-hidden />Sí
        </button>
      </div>
    }>
      <Title sub="Contesta de verdad: así Buru sabe en qué ayudarte primero.">¿Te <Hl>identificas</Hl> con esto?</Title>
      <div className="relative mt-8 flex flex-1 items-start justify-center">
        {i < STATEMENTS.length - 1 && <div className="absolute inset-x-6 top-3 h-64 rounded-[28px] border border-border bg-surface opacity-60" aria-hidden />}
        <div
          className="relative flex h-64 w-full touch-pan-y flex-col justify-between rounded-[28px] border border-border bg-surface p-6 select-none"
          style={{ transform: `translateX(${shift}px) rotate(${shift / 24}deg)`, transition: dragging ? "none" : "transform 220ms var(--ease-out)" }}
          onPointerDown={(e) => { start.current = e.clientX; setDragging(true); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
          onPointerMove={(e) => { if (start.current !== null) setDx(e.clientX - start.current); }}
          onPointerUp={() => { const d = dx; start.current = null; setDragging(false); if (Math.abs(d) > 90) answer(d > 0); else setDx(0); }}
          onPointerCancel={() => { start.current = null; setDragging(false); setDx(0); }}
        >
          <span className="text-sm text-muted">{i + 1}/{STATEMENTS.length}</span>
          <p className="font-display text-2xl leading-tight">{s.text}</p>
          <Image src="/brand/buru-128.webp" alt="" width={36} height={36} className="size-9 self-end" />
        </div>
      </div>
    </Screen>
  );
}

const noSubscribe = () => () => {};
/** iPhone/iPad en Safari (sin instalar): ahí los avisos no existen hasta añadir BiBuru a la pantalla de inicio. */
function needsIosInstall(): boolean {
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && !standalone;
}

/** Avisos: muestra cómo llega el resumen y pide el permiso al pulsar (iOS exige un gesto y la app instalada). */
function Notify({ vapidPublicKey, digestTime, setDigestTime, nick, onDone }: { vapidPublicKey: string | null; digestTime: string; setDigestTime: (t: string) => void; nick: string; onDone: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const iosInstall = useSyncExternalStore(noSubscribe, needsIosInstall, () => false);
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

  return (
    <Screen footer={<>
      {msg && <p className="text-center text-sm text-bad" role="alert">{msg}</p>}
      {iosInstall ? <Primary onClick={onDone}>Continuar</Primary> : <Primary onClick={enable} disabled={pending}><Bell className="mr-2 inline size-5" aria-hidden />{pending ? "Activando…" : "Activar avisos"}</Primary>}
      {!iosInstall && <Ghost onClick={onDone}>Ahora no</Ghost>}
    </>}>
      <div className="mx-auto w-full max-w-[18rem] rounded-[36px] border border-border bg-surface p-4 pt-8 text-center">
        <p className="text-xs text-muted">{new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</p>
        <p className="font-display text-6xl tabular-nums">{digestTime}</p>
        <div className="ob-pop mt-5 flex items-start gap-3 rounded-2xl border border-border bg-surface p-3 text-left">
          <Image src="/brand/buru-128.webp" alt="" width={32} height={32} className="size-8 shrink-0" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">Buru · Tu día{nick ? `, ${nick}` : ""}</p>
            <p className="text-muted">3 tareas para hoy, 2 pedidos sin hacer y 1 persona te debe 40 €.</p>
          </div>
        </div>
      </div>
      <div className="mt-8"><Title sub="Un resumen cada mañana y avisos de lo importante. Nada de spam.">Te aviso <Hl>a tu hora</Hl></Title></div>
      <div className="mt-5 flex flex-wrap justify-center gap-2" role="radiogroup" aria-label="Hora del resumen diario">
        {DIGEST_TIMES.map((t) => (
          <button key={t} type="button" role="radio" aria-checked={digestTime === t} onClick={() => setDigestTime(t)}
            className={cn("min-h-11 rounded-full border px-4 text-sm tabular-nums", digestTime === t ? "border-accent bg-accent font-semibold text-accent-foreground" : "border-border bg-surface")}>{t}</button>
        ))}
      </div>
      {iosInstall && <p className="mt-5 text-center text-sm text-muted">En iPhone los avisos llegan con BiBuru en la pantalla de inicio: Compartir → «Añadir a pantalla de inicio». Luego los activas en Ajustes.</p>}
    </Screen>
  );
}

/** «Preparando tu BiBuru»: lista que se va tachando mientras se crea todo de verdad (mín. ~4 s para que se lea). */
function Build({ labels, run, onDone }: { labels: string[]; run: () => Promise<{ ok: true; created: string[] } | { ok: false; error: string }>; onDone: (created: string[]) => void }) {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<{ ok: true; created: string[] } | { ok: false; error: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const runRef = useRef(run);
  const doneRef = useRef(onDone);
  useEffect(() => { runRef.current = run; doneRef.current = onDone; });

  useEffect(() => {
    let alive = true;
    runRef.current().then((r) => alive && setResult(r), () => alive && setResult({ ok: false, error: "Sin conexión. Inténtalo otra vez." }));
    const t = window.setInterval(() => setTick((k) => k + 1), 850);
    return () => { alive = false; window.clearInterval(t); };
  }, [attempt]);

  const done = Math.min(labels.length, tick);
  const finished = done >= labels.length && result?.ok;
  useEffect(() => { if (finished && result?.ok) { const t = window.setTimeout(() => doneRef.current(result.created), 500); return () => window.clearTimeout(t); } }, [finished, result]);
  const pct = Math.round((Math.min(done, result ? labels.length : labels.length - 1) / labels.length) * 100);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
      <Image src="/brand/buru.webp" alt="Buru" width={150} height={150} className="ob-float size-[150px]" priority />
      <div>
        <h1 className="font-display text-3xl">Preparando tu <Hl>BiBuru</Hl></h1>
        <p className="mt-2 font-display text-5xl tabular-nums">{pct} %</p>
      </div>
      <ul className="flex w-full flex-col gap-2 text-left" aria-live="polite">
        {labels.map((l, k) => {
          const ok = k < done && (k < labels.length - 1 || result?.ok);
          const now = k === done || (k === labels.length - 1 && done >= labels.length && !result);
          return (
            <li key={l} className={cn("flex items-center gap-3 rounded-2xl border border-border px-4 py-3 text-sm transition-opacity", ok || now ? "bg-surface opacity-100" : "bg-surface opacity-50")}>
              <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full", ok ? "bg-good text-white" : "border-2 border-border")}>
                {ok ? <Check className="size-3.5" aria-hidden /> : now ? <span className="ob-spin size-3.5 rounded-full border-2 border-accent border-t-transparent" aria-hidden /> : null}
              </span>{l}
            </li>
          );
        })}
      </ul>
      {result && !result.ok && (
        <div className="flex w-full flex-col gap-2" role="alert">
          <p className="text-sm text-bad">{result.error}</p>
          <Primary onClick={() => { setResult(null); setTick(0); setAttempt((a) => a + 1); }}>Reintentar</Primary>
        </div>
      )}
      <p className="text-xs text-muted">Esto tarda unos segundos.</p>
    </div>
  );
}

/** El compromiso: firma con el dedo. Solo se guarda que se firmó, nunca el dibujo. */
function Pledge({ nick, onDone }: { nick: string; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [signed, setSigned] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const r = c.getBoundingClientRect();
    c.width = r.width * dpr; c.height = r.height * dpr;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim() || "#0a1a4a";
  }, []);

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  }
  function clear() {
    const c = canvas.current; const ctx = c?.getContext("2d");
    if (c && ctx) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.restore(); }
    setSigned(false);
  }

  return (
    <Screen footer={<Primary onClick={onDone} disabled={!signed}>{signed ? "Prometido" : "Firma para continuar"}</Primary>}>
      <div className="flex flex-col items-center gap-2 text-center">
        <Image src="/brand/buru-128.webp" alt="" width={48} height={48} className="size-12" />
        <h1 className="font-display text-[2rem] leading-[1.05]">Vamos a <Hl>comprometernos</Hl></h1>
        <p className="text-base text-muted">Repite conmigo:</p>
      </div>
      <p className="mt-6 text-center font-display text-2xl leading-snug">
        Yo{nick ? `, ${nick},` : ""} me comprometo a apuntarlo todo en BiBuru y a mirar mis números cada semana.
      </p>
      <div className="mt-6 rounded-3xl border border-border bg-surface p-3">
        <div className="flex items-center justify-between px-1 text-xs text-muted">
          <span>Tu firma</span>
          {signed && <button type="button" onClick={clear} className="min-h-8 px-2 font-medium">Borrar</button>}
        </div>
        <canvas ref={canvas} aria-label="Dibuja tu firma aquí" className="mt-1 h-36 w-full touch-none rounded-2xl"
          onPointerDown={(e) => { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); const ctx = e.currentTarget.getContext("2d"); const [x, y] = pos(e); ctx?.beginPath(); ctx?.moveTo(x, y); }}
          onPointerMove={(e) => { if (!drawing.current) return; const ctx = e.currentTarget.getContext("2d"); const [x, y] = pos(e); ctx?.lineTo(x, y); ctx?.stroke(); setSigned(true); }}
          onPointerUp={() => { drawing.current = false; }}
          onPointerCancel={() => { drawing.current = false; }} />
        {!signed && <p className="pointer-events-none -mt-20 mb-14 text-center text-sm text-muted">Dibuja tu firma aquí</p>}
      </div>
      {signed && <p className="ob-enter mt-3 text-center text-sm font-semibold">Tu promesa, firmada.</p>}
    </Screen>
  );
}
