"use client";

import { ArrowLeft, Bell, House, Layers, ListChecks, Mail, Store, Target } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { finishOnboarding, saveOnboardingProgress } from "@/app/bienvenida/actions";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  KINDS, MODULES, PROFILE_COLORS, STAGES, STARTS, USE_CASES,
  type AgeRange, type StartPoint, type AlertId, type ApparelMode, type GoalNetwork, type HeardFrom, type Kind, type ModuleId, type StatementId, type UseCase,
} from "@/lib/onboarding/catalog";
import {
  applyStart, chapterOf, chaptersFor, firstName, firstSteps, goalFor, letterDate, modulesFor, needsBusiness, progressOf, stepsFor, suggestKind, understood, type Step,
} from "@/lib/onboarding/plan";
import { AgeStep, HeardStep, NameStep, StageStep, StartStep, UseStep } from "./about";
import { BuildStep, type Layer } from "./build";
import { BusinessStep, KindStep, ModulesStep } from "./business";
import { DoneStep } from "./done";
import { GoalStep } from "./goal";
import { INTRO_SCENES, Intro } from "./intro";
import { NotifyStep, type NotifyState } from "./notify";
import { PromiseStep } from "./promise";
import { ChapterStep, StatementsStep, UnderstandStep } from "./statements";
import { Scene, thousands } from "./ui";

export type Initial = {
  step: Step;
  name: string;
  start: StartPoint | null;
  useCases: UseCase[];
  stage: string | null;
  statements: Partial<Record<StatementId, boolean>>;
  ageRange: AgeRange | null;
  heardFrom: HeardFrom | null;
  heardFromOther: string;
  digestTime: string;
  quiet: { start: string; end: string };
  quietDays: number[];
  today: string; // ISO, Europe/Madrid
};

const NIGHT_STEPS: readonly Step[] = ["pause", "pause2", "build"];

/**
 * Bienvenida de las cuentas nuevas (rediseño 15/12 con las maquetas elegidas en docs/ideas/elegir/ELECCIONES.md).
 * Este archivo solo lleva el estado y el orden; cada pantalla vive en su archivo de esta carpeta.
 */
export function Onboarding({ initial, allowProduction, vapidPublicKey }: { initial: Initial; allowProduction: boolean; vapidPublicKey: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initial.step);
  const [back, setBack] = useState(false);
  const [intro, setIntro] = useState(0);
  const [name, setName] = useState(initial.name);
  const [start, setStart] = useState<StartPoint | null>(initial.start);
  const [useCases, setUseCases] = useState<UseCase[]>(initial.useCases);
  const [stage, setStage] = useState<string | null>(initial.stage);
  const [statements, setStatements] = useState(initial.statements);
  const [ageRange, setAgeRange] = useState<AgeRange | null>(initial.ageRange);
  const [heardFrom, setHeardFrom] = useState<HeardFrom | null>(initial.heardFrom);
  const [heardOther, setHeardOther] = useState(initial.heardFromOther);
  const [apparelMode, setApparelMode] = useState<ApparelMode | null>(null);
  const [bizName, setBizName] = useState("");
  const [color, setColor] = useState<string>(PROFILE_COLORS[0]);
  const [kind, setKind] = useState<Kind | null>(null);
  const [modules, setModules] = useState<ModuleId[]>([]);
  const [goal, setGoal] = useState<number | null>(null);
  const [network, setNetwork] = useState<GoalNetwork>("tiktok");
  const [notify, setNotify] = useState<NotifyState>({
    digestTime: initial.digestTime,
    alerts: { digest: true, tasks: true, overdue: true, social: false },
    quiet: initial.quiet,
    quietDays: initial.quietDays,
  });
  const [letter, setLetter] = useState("");
  const [pledged, setPledged] = useState(false);
  const [streakOn, setStreakOn] = useState(true);
  const [created, setCreated] = useState<string[]>([]);

  const goalSpec = useMemo(() => goalFor(modules), [modules]);
  const steps = useMemo(() => stepsFor(useCases, goalSpec), [useCases, goalSpec]);
  const chapters = useMemo(() => chaptersFor(useCases), [useCases]);
  const withBiz = needsBusiness(useCases);
  const nick = firstName(name);
  const biz = withBiz ? bizName.trim() || nick || "Mi negocio" : null;
  const goalTitle = goalSpec && goal ? goalSpec.title(goal, goalSpec.type === "followers" ? network : null) : null;
  const goalShort = goalSpec && goal ? (goalSpec.type === "revenue" ? `${thousands(goal)} €/mes` : `${thousands(goal)} seguidores`) : null;
  const steps1 = firstSteps({ useCases, statements, business: withBiz ? { name: biz ?? "", kind, color, modules, apparelMode } : null });

  type Saved = { ageRange?: AgeRange | null; heardFrom?: HeardFrom | null };
  function answersNow(patch: Saved = {}) {
    const a = { ageRange, heardFrom, ...patch };
    return { name: name.trim(), start, useCases, stage, statements, ...a, heardFromOther: a.heardFrom === "other" ? heardOther.trim() || null : null };
  }
  function go(to: Step, opts: { back?: boolean; patch?: Saved } = {}) {
    setBack(opts.back === true);
    setStep(to);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
    if (!["build", "done"].includes(to)) void saveOnboardingProgress({ step: to, answers: answersNow(opts.patch) }).catch(() => {});
  }
  /** Siguiente paso. Sin argumentos: se pasa tal cual como manejador de clic (nunca recibe el evento). */
  function next() {
    advance();
  }
  /** `patch`: lo que se acaba de cambiar en el mismo toque (el estado aún no se ha actualizado), p. ej. al saltar. */
  function advance(patch?: Saved) {
    const i = steps.indexOf(step);
    let to = steps[i + 1] ?? "done";
    // Al entrar en el perfil, se proponen tipo y módulos según lo que ha contado.
    if (to === "kind" && kind === null) { const k = suggestKind(useCases); setKind(k); setModules(modulesFor(k, { allowProduction })); }
    if (to === "goal" && goal === null && goalSpec) setGoal(goalSpec.initial);
    if (to === "goal" && !goalSpec) to = steps[i + 2] ?? "pause2";
    if (to === "notify") setNotify((n) => ({ ...n, alerts: { ...n.alerts, social: modules.includes("social") || modules.includes("content") } }));
    go(to, { patch });
  }
  function prev() {
    const i = steps.indexOf(step);
    if (i > 0) go(steps[i - 1], { back: true });
  }

  const night = NIGHT_STEPS.includes(step) || (step === "intro" && INTRO_SCENES[intro] !== null);
  const scene = step === "intro" ? INTRO_SCENES[intro] : night ? "night" : null;
  const showTop = step !== "intro" && step !== "build" && step !== "done";
  const canBack = showTop && steps.indexOf(step) > 1;
  const progress = progressOf(steps, step);
  const counted: Step[] = steps.filter((s) => s !== "intro" && s !== "build" && s !== "done");
  const pos = counted.indexOf(step) + 1;
  const saved = [nick, STARTS.find((s) => s.id === start)?.label, ...USE_CASES.filter((u) => useCases.includes(u.id)).map((u) => u.label), STAGES.find((s) => s.id === stage)?.label].filter(Boolean) as string[];
  const showSaved = ["use", "stage", "statements"].includes(step) && saved.length > 0;

  const layers: Layer[] = [
    ...(biz ? [{ icon: Store, title: biz, sub: KINDS.find((k) => k.id === kind)?.label ?? "Tu perfil", doing: `creando ${biz}` }] : [{ icon: House, title: "Tu espacio", sub: "Tareas, notas, calendario y tu dinero", doing: "preparando tu espacio" }]),
    ...(biz ? [{ icon: Layers, title: "Secciones", sub: MODULES.filter((m) => modules.includes(m.id)).map((m) => m.label).join(" · "), doing: "encendiendo secciones" }] : []),
    ...(goalTitle ? [{ icon: Target, title: "Objetivo", sub: goalTitle, doing: "colocando tu objetivo" }] : []),
    { icon: ListChecks, title: "Primeros pasos", sub: `${steps1.length} tareas para empezar`, doing: "escribiendo tus primeros pasos" },
    { icon: Bell, title: "Avisos", sub: notify.alerts.digest ? `Resumen a las ${notify.digestTime}` : "Sin resumen diario", doing: "programando tus avisos" },
    ...(letter.trim() ? [{ icon: Mail, title: "Tu carta", sub: `Vuelve el ${formatDate(letterDate(initial.today))}`, doing: "guardando tu carta" }] : []),
  ];

  return (
    <div className={cn("relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-5", night && "dark ob-night")}>
      {scene && <Scene kind={scene} stars={step === "intro" && intro === 3} />}
      {(step === "pause" || step === "pause2") && <><span key={`w${step}`} className="ob-night-wave" aria-hidden /><span key={`c${step}`} className="ob-curtain" aria-hidden /></>}

      {showTop && (
        <div className="relative z-10 pt-4">
          <div className="flex items-center gap-2">
            <button type="button" onClick={prev} disabled={!canBack} aria-label="Atrás"
              className={cn("-ml-2 flex size-11 items-center justify-center rounded-full", canBack ? "text-foreground" : "invisible")}>
              <ArrowLeft className="size-5" aria-hidden />
            </button>
            <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-fill" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Avance">
              <div className="ob-bar absolute inset-0 origin-left rounded-full" style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
              <span key={step} className="ob-shine" aria-hidden />
            </div>
            {pos > 0 ? <span className="num min-w-10 text-right text-xs text-muted">{pos}/{counted.length}</span> : null}
            <Image src="/brand/buru-128.webp" alt="" width={28} height={28} className="size-7" />
          </div>
          {showSaved && (
            <p className="mt-1 truncate pl-10 text-xs text-muted" aria-label="Lo que me has contado">
              {saved.map((s, k) => <span key={s} className={cn(k === saved.length - 1 && "ob-saved")}>{k > 0 ? " · " : ""}{s}</span>)}
            </p>
          )}
        </div>
      )}

      <div key={step === "intro" ? "intro" : step} className={cn("relative z-[1] flex flex-1 flex-col", step !== "intro" && (back ? "ob-step-back" : "ob-step"))}>
        {step === "intro" && <Intro i={intro} setI={setIntro} onDone={next} nowTime={notify.digestTime} />}

        {step === "name" && <NameStep name={name} setName={setName} onNext={next} />}

        {step === "age" && (
          <AgeStep nick={nick} value={ageRange} onChange={setAgeRange} onNext={next} onSkip={() => { setAgeRange(null); advance({ ageRange: null }); }} />
        )}

        {step === "start" && (
          <StartStep nick={nick} value={start} onNext={next}
            onChange={(v) => { const r = applyStart({ useCases, stage }, start, v); setUseCases(r.useCases); setStage(r.stage); setStart(v); }} />
        )}

        {step === "use" && <UseStep nick={nick} value={useCases} onChange={setUseCases} onNext={next} fresh={start === "zero"} />}

        {step === "stage" && <StageStep value={stage} onChange={setStage} onNext={next} />}

        {step === "heard" && (
          <HeardStep value={heardFrom} other={heardOther} onChange={setHeardFrom} onOther={setHeardOther} onNext={next}
            onSkip={() => { setHeardFrom(null); advance({ heardFrom: null }); }} />
        )}

        {step === "statements" && <StatementsStep value={statements} onChange={setStatements} onDone={next} />}

        {step === "understand" && <UnderstandStep nick={nick} rows={understood(statements, useCases)} onNext={next} />}

        {(step === "pause" || step === "pause2") && <ChapterStep chapters={chapters} current={chapterOf(useCases, step)} onNext={next} />}

        {step === "business" && <BusinessStep name={bizName} setName={setBizName} color={color} setColor={setColor} onNext={next} />}

        {step === "kind" && (
          <KindStep name={biz ?? ""} color={color} kind={kind} modules={modules} apparelMode={apparelMode} onNext={next}
            onPick={(k) => { setKind(k); setModules(modulesFor(k, { allowProduction, apparelMode })); }}
            onApparel={(m) => { setApparelMode(m); setModules(modulesFor(kind, { allowProduction, apparelMode: m })); }} />
        )}

        {step === "modules" && (
          <ModulesStep name={biz ?? ""} kind={kind} modules={modules} allowProduction={allowProduction} onNext={next}
            onToggle={(m) => setModules((c) => (c.includes(m) ? c.filter((x) => x !== m) : [...c, m]))} />
        )}

        {step === "goal" && goalSpec && (
          <GoalStep spec={goalSpec} value={goal ?? goalSpec.initial} setValue={setGoal} network={network} setNetwork={setNetwork}
            bizName={biz ?? ""} today={initial.today} onNext={next} onSkip={() => { setGoal(null); next(); }} />
        )}

        {step === "notify" && (
          <NotifyStep state={notify} set={setNotify} nick={nick} bizName={biz && modules.includes("sales") ? biz : null}
            goalLabel={goalSpec?.type === "revenue" && goal ? `objetivo ${thousands(goal)} €` : null}
            showSocial={modules.includes("social") || modules.includes("content")} vapidPublicKey={vapidPublicKey} today={initial.today} onDone={next} />
        )}

        {step === "promise" && (
          <PromiseStep nick={nick} start={start} bizName={biz} hasSales={modules.includes("sales")} goalText={goalTitle} today={initial.today}
            letter={letter} setLetter={setLetter} onSigned={() => setPledged(true)} onStreak={setStreakOn} onDone={next} />
        )}

        {step === "build" && (
          <BuildStep layers={layers}
            run={() => finishOnboarding({
              name: name.trim(), start, useCases, stage, statements, digestTime: notify.digestTime,
              business: withBiz ? { name: biz ?? "Mi negocio", kind, color, modules, apparelMode: kind === "custom_apparel" ? apparelMode : null } : null,
              goal: goalSpec ? goal : null, goalNetwork: goalSpec?.type === "followers" ? network : null,
              alerts: notify.alerts as Record<AlertId, boolean>, quiet: notify.quiet, quietDays: notify.quietDays, letter: letter.trim() || null, pledged, streak: streakOn,
              ageRange, heardFrom, heardFromOther: heardFrom === "other" ? heardOther.trim() || null : null,
            })}
            onDone={(items) => { setCreated(items); go("done"); }} />
        )}

        {step === "done" && (
          <DoneStep nick={nick} bizName={biz} created={created} firstStep={steps1[0] ?? null} goalText={goalShort} today={initial.today}
            path={[
              { label: biz ? `Crear ${biz}` : "Preparar tu espacio", done: true },
              ...(goalTitle ? [{ label: "Fijar tu objetivo", done: true }] : []),
              ...steps1.slice(0, goalTitle ? 3 : 4).map((s) => ({ label: s, done: false })),
            ]}
            onEnter={() => { router.replace("/"); router.refresh(); }} />
        )}
      </div>
    </div>
  );
}
