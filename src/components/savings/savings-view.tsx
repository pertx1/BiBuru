"use client";

import { ArrowUpFromLine, Check, ChevronRight, Lock, Minus, Pause, Pencil, PiggyBank, Play, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addPersonalMovement, deleteSavingsItem, markBought, moveToJar, saveJar, saveMonthlyReminder, setJarState } from "@/app/(app)/ahorro/actions";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/dates";
import { Buru } from "@/components/onboarding/buru";
import { euros, GENERAL_JAR } from "@/lib/savings/calc";
import type { HistoryItem, JarView } from "@/lib/savings/service";
import { cn } from "@/lib/utils";

type Data = {
  totals: { caja: number; saved: number; available: number; profit: number; income: number; expense: number };
  jars: JarView[]; history: HistoryItem[]; monthlyReminder: boolean;
};
type Month = { label: string; profit: number; suggested: number; byBusiness: { id: string; name: string; general: boolean; profit: number }[] };
/** «960 €» si no hay céntimos, «960,50 €» si los hay: cabe en filas y anillos estrechos. */
const shortEuros = (cents: number) => euros(cents).replace(/,00(?=\s*€)/, "");
const dec = (cents: number) => (cents / 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });

/** Barra de progreso de una hucha (verde al llegar). */
export function JarBar({ pct, reached, className }: { pct: number; reached?: boolean; className?: string }) {
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-fill", className)} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className={cn("h-full rounded-full", reached ? "bg-[var(--good)]" : "bg-accent-strong")} style={{ width: `${Math.max(pct > 0 ? 3 : 0, pct)}%` }} />
    </div>
  );
}

export function SavingsView({ data, today, month, openApartar }: { data: Data; today: string; month: Month; openApartar: number | null }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const live = data.jars.filter((j) => j.status !== "archived");
  const archived = data.jars.filter((j) => j.status === "archived");
  const firstActive = live.find((j) => j.status === "active") ?? live[0];
  const general = live.find((j) => j.target_cents == null && j.name === GENERAL_JAR) ?? firstActive;
  const withMoney = live.find((j) => j.balance > 0);
  const [move, setMove] = useState<{ jar: JarView | null; kind: "apartar" | "sacar"; amount: string } | null>(openApartar && live.length ? { jar: firstActive ?? null, kind: "apartar", amount: dec(openApartar) } : null);
  const [editJar, setEditJar] = useState<JarView | "new" | null>(null);
  const [movement, setMovement] = useState(false);
  const [openJarId, setOpenJarId] = useState<string | null>(null);
  const openJar = live.find((j) => j.id === openJarId) ?? null;

  const done = (r: { ok: true; message?: string } | { ok: false; error: string }, ok: string, close: () => void) => {
    if (!r.ok) { toast({ message: r.error }); return; }
    toast({ message: r.message ?? ok });
    close();
    router.refresh();
  };
  const t = data.totals;
  const bought = (j: JarView) => { if (confirm(`¿Ya lo has comprado? Lo de la hucha (${euros(j.balance)}) se apunta como gasto personal y la hucha se archiva.`)) start(async () => done(await markBought(j.id), "Archivada", () => setOpenJarId(null))); };

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {/* Disponible (077): la cifra grande y su cuenta explicada debajo. */}
      <section aria-labelledby="sv-available" className="flex flex-col items-center gap-4 text-center">
        <p className="flex items-center gap-1.5 text-xs text-muted"><Lock className="size-3.5" aria-hidden /> Ahorro personal · solo lo ves tú</p>
        <div>
          <p id="sv-available" className="text-sm font-medium text-muted">Puedes apartar</p>
          <BigEuros cents={t.available} className={cn("mt-1", t.available < 0 && "text-bad")} />
        </div>
        <dl className="grid grid-cols-[auto_auto] justify-center gap-x-3 gap-y-0.5 text-sm text-muted">
          <dt className="text-right">Beneficio de tus negocios</dt><dd className={cn("num text-left font-semibold text-foreground", t.profit < 0 && "text-bad")}>{euros(t.profit)}</dd>
          {t.income > 0 && <><dt className="text-right">+ Ingresos personales</dt><dd className="num text-left font-semibold text-foreground">{euros(t.income)}</dd></>}
          {t.expense > 0 && <><dt className="text-right">− Gastos personales</dt><dd className="num text-left font-semibold text-foreground">{euros(t.expense)}</dd></>}
          <dt className="text-right">− Ya ahorrado</dt><dd className="num text-left font-semibold text-foreground">{euros(t.saved)}</dd>
        </dl>
        <div className="grid w-full max-w-md grid-cols-2 gap-3">
          <Button className="min-h-12" disabled={live.length === 0} onClick={() => setMove({ jar: firstActive ?? null, kind: "apartar", amount: "" })}><Plus className="size-4" aria-hidden /> Apartar</Button>
          <Button className="min-h-12" variant="secondary" disabled={!withMoney} onClick={() => setMove({ jar: withMoney ?? null, kind: "sacar", amount: "" })}><Minus className="size-4" aria-hidden /> Sacar</Button>
        </div>
        <p className="text-xs text-muted">Apartar no cuenta como gasto de ningún negocio.</p>
      </section>

      {/* Huchas (077): una fila por hucha con su barra; al tocarla, el detalle (079) o la celebración (081). */}
      <section aria-labelledby="sv-jars" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="sv-jars" className="font-display text-xl">Huchas</h2>
          <Button variant="ghost" className="px-3" onClick={() => setEditJar("new")}><PiggyBank className="size-4" aria-hidden /> Nueva hucha</Button>
        </div>
        {live.length === 0 && <p className="rounded-2xl border border-border bg-surface p-5 text-center text-sm text-muted">Aún no hay huchas. Crea una para ir apartando dinero para algo.</p>}
        {live.map((j) => (
          <button key={j.id} type="button" onClick={() => setOpenJarId(j.id)} aria-label={`${j.name}: ${euros(j.balance)}${j.target_cents != null ? ` de ${euros(j.target_cents)}` : ""}${j.status === "achieved" ? ", conseguida" : j.status === "paused" ? ", en pausa" : ""}`}
            className={cn("flex w-full flex-col gap-3 rounded-2xl border border-border bg-surface p-4 text-left transition-transform active:scale-[0.99]", j.status === "paused" && "opacity-75")}>
            <span className="flex w-full items-center gap-3">
              <span className="text-2xl leading-none" aria-hidden>{j.emoji || "🐷"}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{j.name}</span>
                {(j.status !== "active" || (j.target_date && !j.reached)) && (
                  <span className="block truncate text-xs text-muted">
                    {j.status === "achieved" ? "¡Conseguida! 🎉" : j.status === "paused" ? "En pausa" : j.late ? `La fecha (${formatDate(j.target_date!)}) ya pasó` : `~${euros(j.perMonth ?? 0)}/mes hasta el ${formatDate(j.target_date!)}`}
                  </span>
                )}
              </span>
              {j.target_cents == null && <span className="num shrink-0 text-[15px]">{euros(j.balance)}</span>}
              <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
            </span>
            {j.target_cents != null && (
              <span className="flex w-full flex-col gap-1.5">
                <JarBar pct={j.pct} reached={j.reached} className="h-2.5 w-full" />
                <span className="flex items-baseline justify-between gap-2 text-xs text-muted">
                  <span className="tabular-nums"><span className="font-semibold text-foreground">{shortEuros(j.balance)}</span> de {shortEuros(j.target_cents)}</span>
                  <span className="tabular-nums">{Math.round(j.pct)} %</span>
                </span>
              </span>
            )}
          </button>
        ))}
        {archived.length > 0 && (
          <details className="rounded-2xl border border-border bg-surface p-4 text-sm">
            <summary className="min-h-11 cursor-pointer content-center font-medium md:min-h-0">Compradas ({archived.length})</summary>
            <ul className="mt-2 flex flex-col gap-1 text-muted">{archived.map((j) => <li key={j.id}>{j.emoji} {j.name}{j.target_cents != null ? ` · ${euros(j.target_cents)}` : ""}</li>)}</ul>
          </details>
        )}
      </section>

      {/* Cierre de mes (082): el mes en cascada por negocio y la propuesta del 50 % ajustable. */}
      {month.byBusiness.length > 0 && (
        <MonthClose month={month} available={t.available} canSave={live.length > 0}
          onSave={(cents) => setMove({ jar: general ?? null, kind: "apartar", amount: cents > 0 ? dec(Math.min(cents, Math.max(0, t.available))) : "" })} />
      )}

      <section aria-label="Movimientos" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl">Movimientos</h2>
          <Button variant="ghost" className="px-3" onClick={() => setMovement(true)}><Plus className="size-4" aria-hidden /> Apuntar movimiento</Button>
        </div>
        {data.history.length === 0 ? <p className="text-sm text-muted">Aún no hay movimientos.</p> : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {data.history.slice(0, 40).map((h) => <HistoryRow key={`${h.type}-${h.id}`} h={h} onDelete={() => { if (confirm("¿Borrar este movimiento?")) start(async () => done(await deleteSavingsItem(h.type, h.id), "Borrado", () => {})); }} />)}
          </ul>
        )}
      </section>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5" defaultChecked={data.monthlyReminder} onChange={(e) => { const on = e.target.checked; start(async () => done(await saveMonthlyReminder(on), on ? "Aviso de fin de mes activado" : "Aviso de fin de mes desactivado", () => {})); }} />
        Avisarme el último día de cada mes a las 19:30 para apartar la mitad del beneficio
      </label>

      {/* Detalle de una hucha (079) o celebración si está conseguida (081). */}
      <Sheet open={!!openJar} onClose={() => setOpenJarId(null)} title={openJar?.status === "achieved" ? "Conseguida" : openJar ? `${openJar.emoji ? `${openJar.emoji} ` : ""}${openJar.name}` : "Hucha"}>
        {openJar && (openJar.status === "achieved"
          ? <JarAchieved jar={openJar} pending={pending} onBought={() => bought(openJar)} onKeep={() => setOpenJarId(null)} />
          : <JarDetail jar={openJar} history={data.history.filter((h) => h.jarId === openJar.id)} pending={pending}
              onMove={(kind, amount) => { setOpenJarId(null); setMove({ jar: openJar, kind, amount }); }}
              onEdit={() => { setOpenJarId(null); setEditJar(openJar); }}
              onPause={() => start(async () => done(await setJarState(openJar.id, openJar.status === "paused" ? "active" : "paused"), openJar.status === "paused" ? "Reanudada" : "En pausa", () => {}))} />)}
      </Sheet>

      {/* Apartar / Sacar */}
      <Sheet open={!!move} onClose={() => setMove(null)} title={move?.kind === "sacar" ? "Sacar de la hucha" : "Apartar a una hucha"}>
        {move && (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); start(async () => done(await moveToJar({ jarId: String(f.get("jar")), kind: move.kind, amount: String(f.get("amount")), date: String(f.get("date")), note: String(f.get("note") ?? "") }), move.kind === "apartar" ? "Apartado" : "Sacado", () => setMove(null))); }}>
            <Field label="Hucha" htmlFor="sv-jar">
              <Select id="sv-jar" name="jar" defaultValue={move.jar?.id ?? firstActive?.id}>
                {live.map((j) => <option key={j.id} value={j.id}>{j.emoji} {j.name} ({euros(j.balance)})</option>)}
              </Select>
            </Field>
            <Field label="Importe (€)" htmlFor="sv-amount"><Input id="sv-amount" name="amount" inputMode="decimal" placeholder="0,00" defaultValue={move.amount} required autoFocus /></Field>
            <p className="text-xs text-muted">{move.kind === "apartar" ? `Disponible para apartar: ${euros(Math.max(0, data.totals.available))}` : "Vuelve a «Disponible para gastar»."}</p>
            <Field label="Fecha" htmlFor="sv-date"><Input id="sv-date" name="date" type="date" defaultValue={today} required /></Field>
            <Field label="Nota (opcional)" htmlFor="sv-note"><Input id="sv-note" name="note" maxLength={300} /></Field>
            <Button type="submit" disabled={pending}>{move.kind === "apartar" ? "Apartar" : "Sacar"}</Button>
          </form>
        )}
      </Sheet>

      {/* Movimiento personal */}
      <Sheet open={movement} onClose={() => setMovement(false)} title="Apuntar movimiento">
        {movement && <MovementForm today={today} pending={pending} onSave={(m) => start(async () => done(await addPersonalMovement(m), "Apuntado", () => setMovement(false)))} />}
      </Sheet>

      {/* Hucha nueva / editar */}
      <Sheet open={!!editJar} onClose={() => setEditJar(null)} title={editJar === "new" ? "Nueva hucha" : "Editar hucha"}>
        {editJar && (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); start(async () => done(await saveJar({ id: editJar === "new" ? undefined : editJar.id, name: String(f.get("name")), emoji: String(f.get("emoji") ?? ""), target: String(f.get("target")), date: String(f.get("date") ?? ""), notes: String(f.get("notes") ?? ""), paused: f.get("paused") === "on" }), editJar === "new" ? "Hucha creada" : "Hucha guardada", () => setEditJar(null))); }}>
            <div className="grid grid-cols-[5rem_1fr] gap-2">
              <Field label="Emoji" htmlFor="jar-emoji"><Input id="jar-emoji" name="emoji" maxLength={16} defaultValue={editJar === "new" ? "🐷" : editJar.emoji ?? ""} className="text-center" /></Field>
              <Field label="Nombre" htmlFor="jar-name"><Input id="jar-name" name="name" maxLength={60} defaultValue={editJar === "new" ? "" : editJar.name} required /></Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Objetivo (€)" htmlFor="jar-target"><Input id="jar-target" name="target" inputMode="decimal" placeholder="0,00" defaultValue={editJar === "new" || editJar.target_cents == null ? "" : dec(editJar.target_cents)} required={editJar === "new" || editJar.target_cents != null} /></Field>
              <Field label="Fecha objetivo" htmlFor="jar-date"><Input id="jar-date" name="date" type="date" defaultValue={editJar === "new" ? "" : editJar.target_date ?? ""} /></Field>
            </div>
            <Field label="Notas" htmlFor="jar-notes"><Textarea id="jar-notes" name="notes" maxLength={1000} rows={2} defaultValue={editJar === "new" ? "" : editJar.notes ?? ""} /></Field>
            {editJar === "new" && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="paused" className="size-5" /> Empezar en pausa</label>}
            <Button type="submit" disabled={pending}>{editJar === "new" ? "Crear hucha" : "Guardar"}</Button>
          </form>
        )}
      </Sheet>
    </div>
  );
}

/** Cifra grande con los céntimos en pequeño (077): «3.412,80 €». */
function BigEuros({ cents, className }: { cents: number; className?: string }) {
  const text = euros(cents);
  const i = text.lastIndexOf(",");
  return (
    <p className={cn("font-display leading-none tracking-[-0.04em] tabular-nums", className)}>
      <span className="text-[3.6rem] sm:text-[4.25rem]">{i > 0 ? text.slice(0, i) : text}</span>
      {i > 0 && <span className="text-[1.9rem] text-muted sm:text-[2.2rem]">{text.slice(i).replace(/\s/g, " ")}</span>}
    </p>
  );
}

function HistoryRow({ h, onDelete }: { h: HistoryItem; onDelete?: () => void }) {
  const plus = h.kind === "income" || h.kind === "apartar";
  const minus = h.kind === "expense" || h.kind === "sacar";
  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-2 text-sm">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{h.label}</span>
        <span className="block truncate text-xs text-muted"><span className="num">{formatDate(h.moved_on)}</span>{h.note ? ` · ${h.note}` : ""}</span>
      </span>
      <span className={cn("num shrink-0 font-semibold", plus && "text-good", minus && "text-bad")}>{plus ? "+" : minus ? "−" : ""}{euros(h.amount_cents)}</span>
      {onDelete && <button type="button" aria-label="Borrar movimiento" onClick={onDelete} className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-bad md:size-9"><Trash2 className="size-4" aria-hidden /></button>}
    </li>
  );
}

/** Anillo de progreso con el porcentaje dentro (079). Solo cambia el trazo; respeta reduced-motion vía la regla global. */
function Ring({ pct, label }: { pct: number; label: string }) {
  const r = 84, c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto size-56">
      <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden>
        <defs><linearGradient id="sav-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--color-accent)" /><stop offset="1" stopColor="var(--color-glow-2)" /></linearGradient></defs>
        <circle cx="100" cy="100" r={r} fill="none" strokeWidth="14" className="sav-ring-track" />
        <circle cx="100" cy="100" r={r} fill="none" strokeWidth="14" stroke="url(#sav-ring)" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, pct) / 100)} className="sav-ring-bar" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <p className="font-display text-5xl leading-none tabular-nums">{Math.round(pct)} %</p>
        <p className="mt-2 max-w-[9.5rem] text-sm tabular-nums text-muted">{label}</p>
      </div>
    </div>
  );
}

function JarDetail({ jar, history, pending, onMove, onEdit, onPause }: {
  jar: JarView; history: HistoryItem[]; pending: boolean;
  onMove: (kind: "apartar" | "sacar", amount: string) => void; onEdit: () => void; onPause: () => void;
}) {
  const suggest = jar.perMonth ? Math.min(jar.perMonth, jar.remaining) : 0;
  return (
    <div className="flex flex-col gap-5">
      {jar.target_cents != null
        ? <Ring pct={jar.pct} label={`${shortEuros(jar.balance)} de ${shortEuros(jar.target_cents)}`} />
        : <div className="py-4 text-center"><p className="text-sm text-muted">Apartado (sin meta)</p><BigEuros cents={jar.balance} className="mt-1" /></div>}
      <div className="text-center">
        {jar.target_cents != null && (
          <p className="text-sm text-muted">
            {jar.reached ? "¡Objetivo conseguido!" : <>Faltan <strong className="num text-foreground">{euros(jar.remaining)}</strong></>}
            {jar.target_date && !jar.reached && jar.late && ` · la fecha (${formatDate(jar.target_date)}) ya pasó`}
            {!jar.target_date && !jar.reached && " · sin fecha"}
          </p>
        )}
        {jar.target_cents != null && jar.target_date && !jar.reached && !jar.late && (
          <p className="mt-0.5 text-sm text-muted">Meta el <span className="tabular-nums">{formatDate(jar.target_date)}</span> · <span className="tabular-nums">{euros(jar.perMonth ?? 0)}</span> al mes</p>
        )}
        {jar.status === "paused" && <p className="mt-1 text-xs font-medium text-muted">En pausa</p>}
        {jar.notes && <p className="mt-2 whitespace-pre-line text-xs text-muted">{jar.notes}</p>}
      </div>
      <div className="grid grid-cols-[1fr_1.4fr] gap-3">
        <Button variant="secondary" className="min-h-12" disabled={jar.balance <= 0} onClick={() => onMove("sacar", "")}><ArrowUpFromLine className="size-4" aria-hidden /> Sacar</Button>
        <Button className="min-h-12" onClick={() => onMove("apartar", suggest ? dec(suggest) : "")}><Plus className="size-4" aria-hidden /> {suggest ? `Apartar ${euros(suggest)}` : "Apartar"}</Button>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="ghost" onClick={onEdit}><Pencil className="size-4" aria-hidden /> Editar</Button>
        <Button variant="ghost" disabled={pending} onClick={onPause}>{jar.status === "paused" ? <><Play className="size-4" aria-hidden /> Reanudar</> : <><Pause className="size-4" aria-hidden /> Pausar</>}</Button>
      </div>
      <section>
        <h3 className="mb-1 font-display text-lg">Movimientos</h3>
        {history.length === 0 ? <p className="text-sm text-muted">Aún no hay movimientos en esta hucha.</p>
          : <ul className="-mx-4 divide-y divide-border">{history.slice(0, 30).map((h) => <HistoryRow key={h.id} h={{ ...h, label: h.kind === "apartar" ? "Apartado" : "Sacado" }} />)}</ul>}
      </section>
    </div>
  );
}

const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 53) % 100}%`, d: `${((i * 37) % 30) / 10}s`, x: `${((i * 29) % 60) - 30}px`, r: `${(i * 47) % 180}deg`, y: `${60 + ((i * 41) % 220)}px`,
  c: ["var(--color-accent)", "var(--color-glow-2)", "var(--color-accent-2)", "#ffffff"][i % 4],
}));

/** Hucha conseguida (081): Buru, confeti azul, la cifra y la decisión siguiente explicada en letra pequeña. */
function JarAchieved({ jar, pending, onBought, onKeep }: { jar: JarView; pending: boolean; onBought: () => void; onKeep: () => void }) {
  return (
    <div className="relative flex flex-col items-center gap-4 overflow-hidden text-center">
      <div className="sav-confetti" aria-hidden>{CONFETTI.map((c, i) => <i key={i} style={{ left: c.left, "--d": c.d, "--x": c.x, "--r": c.r, "--y": c.y, "--c": c.c } as React.CSSProperties} />)}</div>
      <Buru size={150} mood="surprise" />
      {jar.achieved_at && <span className="inline-flex items-center gap-1 rounded-full bg-good-soft px-3 py-1 text-xs font-semibold text-good"><Check className="size-3.5" aria-hidden /> Conseguida el <span className="num">{formatDate(jar.achieved_at.slice(0, 10))}</span></span>}
      <h3 className="font-display text-[2rem] leading-tight">¡Ya tienes {jar.target_cents != null ? <>los <span className="text-accent">{euros(jar.target_cents)}</span></> : "tu meta"}!</h3>
      <p className="text-sm text-muted">{jar.emoji ? `${jar.emoji} ` : ""}{jar.name} · <span className="tabular-nums">{euros(jar.balance)}</span> apartados.</p>
      <div className="flex w-full flex-col gap-2">
        <Button className="min-h-12" disabled={pending} onClick={onBought}><ShoppingCart className="size-4" aria-hidden /> Lo he comprado</Button>
        <Button className="min-h-12" variant="secondary" onClick={onKeep}>Dejarlo ahorrado</Button>
      </div>
      <p className="text-xs text-muted">«Lo he comprado» lo apunta como gasto personal y archiva la hucha. «Dejarlo ahorrado» no cambia nada.</p>
    </div>
  );
}

const PCTS = [25, 50, 75] as const;

/**
 * Cierre de mes (082): el beneficio de cada negocio en cascada y cuánto apartar (25/50/75 % u otra cifra). La cifra a apartar
 * sale una sola vez, en el botón (16/12: sin el vaso que se llenaba ni la tarjeta «Propuesta», que la repetían).
 */
function MonthClose({ month, available, canSave, onSave }: { month: Month; available: number; canSave: boolean; onSave: (cents: number) => void }) {
  const [pct, setPct] = useState<number>(50);
  const amount = month.profit > 0 ? Math.round((month.profit * pct) / 100) : 0;
  const title = month.label.charAt(0).toUpperCase() + month.label.slice(1);
  return (
    <section aria-labelledby="sv-month" className="flex flex-col gap-3">
      <h2 id="sv-month" className="font-display text-2xl leading-tight">{title} en <span className="text-accent">limpio</span></h2>
      <dl className="divide-y divide-border rounded-2xl border border-border bg-surface px-4">
        {month.byBusiness.map((b) => (
          <div key={b.id} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm">
            <dt className="min-w-0 truncate">{b.name}</dt>
            <dd className={cn("num shrink-0 font-semibold", b.profit > 0 ? "text-good" : "text-bad")}>{b.profit > 0 ? "+" : "−"}{euros(Math.abs(b.profit))}</dd>
          </div>
        ))}
        <div className="flex min-h-14 items-center justify-between gap-3 py-2">
          <dt className="text-sm font-semibold">Beneficio del mes</dt>
          <dd className={cn("num shrink-0 text-xl font-semibold", month.profit < 0 && "text-bad")}>{euros(month.profit)}</dd>
        </div>
      </dl>
      {month.profit > 0 && canSave ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
          <p className="text-sm font-medium">¿Cuánto apartas del mes? <span className="font-normal text-muted">Te propongo la mitad.</span></p>
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="Porcentaje a apartar">
            {PCTS.map((p) => <button key={p} type="button" aria-pressed={pct === p} onClick={() => setPct(p)} className={cn("num min-h-11 rounded-full border text-sm font-semibold md:min-h-10", pct === p ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface")}>{p} %</button>)}
            <button type="button" onClick={() => onSave(0)} className="min-h-11 rounded-full border border-border bg-surface text-sm font-semibold md:min-h-10">Otra</button>
          </div>
          <Button className="min-h-12" disabled={available <= 0} onClick={() => onSave(amount)}>Apartar {euros(Math.min(amount, Math.max(0, available)))}</Button>
          {amount > available && <p className="text-xs text-muted">Ahora puedes apartar como mucho {euros(Math.max(0, available))}.</p>}
        </div>
      ) : month.profit <= 0 ? <p className="text-sm text-muted">Este mes aún no hay beneficio que apartar.</p> : null}
    </section>
  );
}

function MovementForm({ today, pending, onSave }: { today: string; pending: boolean; onSave: (m: { kind: string; amount: string; date: string; note?: string; businessId?: string | null }) => void }) {
  const [kind, setKind] = useState<"income" | "expense">("income");
  const label = { income: "Ingreso", expense: "Gasto" } as const;
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); onSave({ kind, amount: String(f.get("amount")), date: String(f.get("date")), note: String(f.get("note") ?? ""), businessId: null }); }}>
      <div role="radiogroup" aria-label="Tipo de movimiento" className="grid grid-cols-2 gap-1 rounded-full bg-fill p-1">
        {(["income", "expense"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={cn("min-h-11 rounded-full text-sm font-medium md:min-h-9", kind === k ? "bg-accent text-accent-foreground" : "text-muted")}>{label[k]}</button>
        ))}
      </div>
      <p className="text-xs text-muted">{kind === "income" ? "Dinero personal que entra y no viene de los negocios (paga, regalos…). Lo de los negocios ya cuenta en el beneficio." : "Algo que pagas con ese dinero (sale de lo disponible)."}</p>
      <Field label="Importe (€)" htmlFor="mv-amount"><Input id="mv-amount" name="amount" inputMode="decimal" placeholder="0,00" required autoFocus /></Field>
      <Field label="Fecha" htmlFor="mv-date"><Input id="mv-date" name="date" type="date" defaultValue={today} required /></Field>
      <Field label="Nota (opcional)" htmlFor="mv-note"><Input id="mv-note" name="note" maxLength={300} /></Field>
      <Button type="submit" disabled={pending}>Apuntar {label[kind].toLowerCase()}</Button>
    </form>
  );
}
