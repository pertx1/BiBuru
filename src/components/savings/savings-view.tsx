"use client";

import { Archive, ArrowDownToLine, ArrowUpFromLine, Pause, Pencil, PiggyBank, Play, Plus, Trash2, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addPersonalMovement, deleteSavingsItem, markBought, moveToJar, saveJar, saveMonthlyReminder, saveOpening, setJarState } from "@/app/(app)/ahorro/actions";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/dates";
import { euros } from "@/lib/savings/calc";
import type { HistoryItem, JarView } from "@/lib/savings/service";
import { cn } from "@/lib/utils";

type Data = {
  totals: { caja: number; saved: number; available: number; opening: number; hasOpening: boolean; openingOn: string | null };
  jars: JarView[]; history: HistoryItem[]; monthlyReminder: boolean;
};
type Biz = { id: string; name: string };
type Month = { label: string; profit: number; suggested: number };
const dec = (cents: number) => (cents / 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });

/** Barra de progreso de una hucha (verde al llegar). */
export function JarBar({ pct, reached, className }: { pct: number; reached?: boolean; className?: string }) {
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-fill", className)} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className={cn("h-full rounded-full", reached ? "bg-[var(--good)]" : "bg-accent")} style={{ width: `${Math.max(pct > 0 ? 3 : 0, pct)}%` }} />
    </div>
  );
}

export function SavingsView({ data, today, businesses, month, openApartar }: { data: Data; today: string; businesses: Biz[]; month: Month; openApartar: number | null }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const live = data.jars.filter((j) => j.status !== "archived");
  const archived = data.jars.filter((j) => j.status === "archived");
  const firstActive = live.find((j) => j.status === "active") ?? live[0];
  const [move, setMove] = useState<{ jar: JarView | null; kind: "apartar" | "sacar"; amount: string } | null>(openApartar && live.length ? { jar: firstActive ?? null, kind: "apartar", amount: dec(openApartar) } : null);
  const [editJar, setEditJar] = useState<JarView | "new" | null>(null);
  const [movement, setMovement] = useState(false);
  const [opening, setOpening] = useState(!data.totals.hasOpening);

  const done = (r: { ok: true; message?: string } | { ok: false; error: string }, ok: string, close: () => void) => {
    if (!r.ok) { toast({ message: r.error }); return; }
    toast({ message: r.message ?? ok });
    close();
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Saldo inicial: se pone una vez. */}
      {(!data.totals.hasOpening || opening) && (
        <form className="flex flex-col gap-3 rounded-xl bg-accent/10 p-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); start(async () => done(await saveOpening({ amount: String(f.get("amount")), date: String(f.get("date")) }), "Saldo inicial guardado", () => setOpening(false))); }}>
          <p className="text-sm font-medium">{data.totals.hasOpening ? "Cambiar el saldo inicial" : "Empieza poniendo tu saldo inicial: el dinero personal que tienes hoy (cuentas y efectivo, sin contar lo de los negocios)."}</p>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Saldo inicial (€)" htmlFor="sv-open"><Input id="sv-open" name="amount" inputMode="decimal" placeholder="0,00" defaultValue={data.totals.hasOpening ? dec(data.totals.opening) : ""} required /></Field>
            <Field label="A fecha de" htmlFor="sv-open-date"><Input id="sv-open-date" name="date" type="date" defaultValue={data.totals.openingOn ?? today} required /></Field>
          </div>
          <div className="flex gap-2"><Button type="submit" disabled={pending}>Guardar saldo inicial</Button>{data.totals.hasOpening && <Button type="button" variant="secondary" onClick={() => setOpening(false)}>Cancelar</Button>}</div>
        </form>
      )}

      {/* Las tres cifras. */}
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <div className="col-span-2 rounded-xl bg-surface p-4 md:col-span-1 md:order-3">
          <p className="flex items-center gap-1.5 text-sm text-muted"><Wallet className="size-4" aria-hidden /> Disponible para gastar</p>
          <p className={cn("mt-1 text-[1.9rem] font-bold tabular-nums tracking-tight", data.totals.available < 0 && "text-bad")}>{euros(data.totals.available)}</p>
          <p className="text-xs text-muted">Caja personal − ahorro</p>
        </div>
        <div className="rounded-xl bg-surface p-4 md:order-1">
          <p className="text-sm text-muted">Caja personal</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{euros(data.totals.caja)}</p>
          <button type="button" className="mt-1 min-h-11 text-xs text-accent md:min-h-0" onClick={() => setOpening(true)}>Saldo inicial: {euros(data.totals.opening)}</button>
        </div>
        <div className="rounded-xl bg-surface p-4 md:order-2">
          <p className="flex items-center gap-1.5 text-sm text-muted"><PiggyBank className="size-4" aria-hidden /> Ahorro</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{euros(data.totals.saved)}</p>
          <p className="text-xs text-muted">en {live.length} {live.length === 1 ? "hucha" : "huchas"}</p>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setMovement(true)}><Plus className="size-4" aria-hidden /> Apuntar movimiento</Button>
        <Button variant="secondary" onClick={() => setEditJar("new")}><PiggyBank className="size-4" aria-hidden /> Nueva hucha</Button>
      </div>

      {/* Sugerencia del mes: la mitad del beneficio de los negocios. */}
      {month.suggested > 0 && live.length > 0 && (
        <section className="flex flex-wrap items-center gap-3 rounded-xl bg-surface p-4 text-sm">
          <p className="min-w-0 flex-1">Beneficio de {month.label} (todos los negocios): <strong className="tabular-nums">{euros(month.profit)}</strong>. Aparta la mitad: <strong className="tabular-nums">{euros(month.suggested)}</strong>.</p>
          <Button variant="secondary" onClick={() => setMove({ jar: firstActive ?? null, kind: "apartar", amount: dec(Math.min(month.suggested, Math.max(0, data.totals.available))) })}>Apartar {euros(month.suggested)}</Button>
        </section>
      )}

      <section aria-label="Huchas" className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Huchas</h2>
        {live.length === 0 && <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted">Aún no hay huchas. Crea una para ir apartando dinero para algo.</p>}
        {live.map((j) => (
          <article key={j.id} className={cn("rounded-xl bg-surface p-4", j.status === "paused" && "opacity-75")}>
            <div className="flex items-start gap-3">
              <span className="text-3xl leading-none" aria-hidden>{j.emoji || "🐷"}</span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold">{j.name}
                  {j.status === "paused" && <span className="rounded-full bg-fill px-2 py-0.5 text-xs font-medium text-muted">En pausa</span>}
                  {j.status === "achieved" && <span className="rounded-full bg-[var(--good)]/15 px-2 py-0.5 text-xs font-medium text-good">Conseguida 🎉</span>}
                </p>
                <p className="text-sm tabular-nums"><strong>{euros(j.balance)}</strong> <span className="text-muted">{j.target_cents == null ? "apartados (sin meta)" : `de ${euros(j.target_cents)}`}</span></p>
              </div>
              <button type="button" aria-label={`Editar ${j.name}`} onClick={() => setEditJar(j)} className="flex size-11 items-center justify-center rounded-full text-muted hover:bg-fill md:size-9"><Pencil className="size-4" aria-hidden /></button>
            </div>
            {j.target_cents != null && <JarBar pct={j.pct} reached={j.reached} className="mt-3" />}
            {j.target_cents != null && <p className="mt-2 text-xs text-muted">
              {j.reached ? "¡Objetivo conseguido!" : `Faltan ${euros(j.remaining)}`}
              {j.target_date && !j.reached && (j.late ? ` · la fecha (${formatDate(j.target_date)}) ya pasó` : ` · ~${euros(j.perMonth ?? 0)}/mes hasta el ${formatDate(j.target_date)}`)}
              {!j.target_date && !j.reached && " · sin fecha"}
            </p>}
            {j.notes && <p className="mt-1 whitespace-pre-line text-xs text-muted">{j.notes}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setMove({ jar: j, kind: "apartar", amount: j.perMonth ? dec(Math.min(j.perMonth, j.remaining)) : "" })}><ArrowDownToLine className="size-4" aria-hidden /> Apartar</Button>
              <Button variant="secondary" disabled={j.balance <= 0} onClick={() => setMove({ jar: j, kind: "sacar", amount: "" })}><ArrowUpFromLine className="size-4" aria-hidden /> Sacar</Button>
              {j.status === "achieved"
                ? <Button variant="ghost" disabled={pending} onClick={() => { if (confirm(`¿Ya lo has comprado? Lo de la hucha (${euros(j.balance)}) se apunta como gasto personal y la hucha se archiva.`)) start(async () => done(await markBought(j.id), "Archivada", () => {})); }}><Archive className="size-4" aria-hidden /> Comprado</Button>
                : <Button variant="ghost" disabled={pending} onClick={() => start(async () => done(await setJarState(j.id, j.status === "paused" ? "active" : "paused"), j.status === "paused" ? "Reanudada" : "En pausa", () => {}))}>
                    {j.status === "paused" ? <><Play className="size-4" aria-hidden /> Reanudar</> : <><Pause className="size-4" aria-hidden /> Pausar</>}
                  </Button>}
            </div>
          </article>
        ))}
        {archived.length > 0 && (
          <details className="rounded-xl bg-surface p-4 text-sm">
            <summary className="min-h-11 cursor-pointer content-center font-medium md:min-h-0">Compradas ({archived.length})</summary>
            <ul className="mt-2 flex flex-col gap-1 text-muted">{archived.map((j) => <li key={j.id}>{j.emoji} {j.name}{j.target_cents != null ? ` · ${euros(j.target_cents)}` : ""}</li>)}</ul>
          </details>
        )}
      </section>

      <section aria-label="Movimientos" className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">Movimientos</h2>
        {data.history.length === 0 ? <p className="text-sm text-muted">Aún no hay movimientos.</p> : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl bg-surface">
            {data.history.slice(0, 40).map((h) => {
              const plus = h.kind === "income" || h.kind === "owner_pay";
              const minus = h.kind === "expense";
              return (
                <li key={`${h.type}-${h.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{h.label}</span>
                    <span className="block truncate text-xs text-muted">{formatDate(h.moved_on)}{h.note ? ` · ${h.note}` : ""}</span>
                  </span>
                  <span className={cn("shrink-0 font-semibold tabular-nums", plus && "text-good", minus && "text-bad")}>{plus ? "+" : minus ? "−" : ""}{euros(h.amount_cents)}</span>
                  <button type="button" aria-label="Borrar movimiento" onClick={() => { if (confirm("¿Borrar este movimiento?")) start(async () => done(await deleteSavingsItem(h.type, h.id), "Borrado", () => {})); }} className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-bad md:size-9"><Trash2 className="size-4" aria-hidden /></button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5" defaultChecked={data.monthlyReminder} onChange={(e) => { const on = e.target.checked; start(async () => done(await saveMonthlyReminder(on), on ? "Aviso de fin de mes activado" : "Aviso de fin de mes desactivado", () => {})); }} />
        Avisarme el último día de cada mes a las 19:30 para apartar la mitad del beneficio
      </label>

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
        {movement && <MovementForm businesses={businesses} today={today} pending={pending} onSave={(m) => start(async () => done(await addPersonalMovement(m), "Apuntado", () => setMovement(false)))} />}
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

function MovementForm({ businesses, today, pending, onSave }: { businesses: Biz[]; today: string; pending: boolean; onSave: (m: { kind: string; amount: string; date: string; note?: string; businessId?: string | null }) => void }) {
  const [kind, setKind] = useState<"income" | "expense" | "owner_pay">("owner_pay");
  const label = { owner_pay: "Me pago", income: "Ingreso", expense: "Gasto" } as const;
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); onSave({ kind, amount: String(f.get("amount")), date: String(f.get("date")), note: String(f.get("note") ?? ""), businessId: kind === "owner_pay" ? String(f.get("business") || "") || null : null }); }}>
      <div role="radiogroup" aria-label="Tipo de movimiento" className="grid grid-cols-3 gap-1 rounded-full bg-fill p-1">
        {(["owner_pay", "income", "expense"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={cn("min-h-11 rounded-full text-sm font-medium md:min-h-9", kind === k ? "bg-accent text-accent-foreground" : "text-muted")}>{label[k]}</button>
        ))}
      </div>
      <p className="text-xs text-muted">{kind === "owner_pay" ? "Dinero que pasas de un negocio a tu caja personal (no cambia las cifras del negocio)." : kind === "income" ? "Paga, regalos… dinero personal que entra." : "Algo que pagas con tu dinero personal."}</p>
      {kind === "owner_pay" && (
        <Field label="De qué negocio" htmlFor="mv-biz"><Select id="mv-biz" name="business" required defaultValue={businesses[0]?.id}>{businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
      )}
      <Field label="Importe (€)" htmlFor="mv-amount"><Input id="mv-amount" name="amount" inputMode="decimal" placeholder="0,00" required autoFocus /></Field>
      <Field label="Fecha" htmlFor="mv-date"><Input id="mv-date" name="date" type="date" defaultValue={today} required /></Field>
      <Field label="Nota (opcional)" htmlFor="mv-note"><Input id="mv-note" name="note" maxLength={300} /></Field>
      <Button type="submit" disabled={pending}>Apuntar {label[kind].toLowerCase()}</Button>
    </form>
  );
}
