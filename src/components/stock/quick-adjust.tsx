"use client";

import { Minus, Pencil, Plus, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { stockHistory, type StockMove } from "@/app/(app)/negocios/stock-actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/dates";
import { GROUP_LABEL, type StockLine } from "@/lib/stock/shortage";
import { cn } from "@/lib/utils";

/** Estado de un artículo para colorear (072): agotada (≤ 0 disponible), bajo mínimo o hay. */
export function stockState(l: Pick<StockLine, "available" | "min">): "out" | "low" | "ok" {
  if (l.available <= 0) return "out";
  if (l.min > 0 && l.available < l.min) return "low";
  return "ok";
}
export const STATE_LABEL = { out: "Agotada", low: "Bajo mínimo", ok: "Hay" } as const;

const STEPS = [1, 5, 10, 25];
/** Motivos en cápsulas (075). «Recuento» deja «Tienes» exactamente en la cifra; los demás suman o restan la diferencia. */
const REASONS = ["Recuento", "Llegada", "Merma", "Regalo", "Otro"] as const;
type Reason = (typeof REASONS)[number];

/**
 * Ajuste rápido de un artículo (pantallas-b/075 + ficha 073): la cuenta «tienes − reservadas = libres» como ecuación,
 * un contador gigante con −/+ y saltos +1/+5/+10/+25, el motivo en cápsulas y «Guardar N». Debajo, el mínimo, el
 * enlace a la tarea «Pedir …» y los movimientos (los de un pedido llevan a él).
 */
export function QuickAdjust({ businessId, line, busy, error, taskId, onAdjust, onMin, onEdit }: {
  businessId: string; line: StockLine; busy: boolean; error: string | null; taskId?: string;
  onAdjust: (mode: "in" | "out" | "set", amount: number, reason: string) => void; onMin: (min: number) => void; onEdit?: () => void;
}) {
  const [count, setCount] = useState(line.base);
  const [reason, setReason] = useState<Reason>("Recuento");
  const [other, setOther] = useState("");
  const [min, setMin] = useState(String(line.min));
  const [history, setHistory] = useState<StockMove[] | null>(null);
  useEffect(() => { stockHistory(businessId, line.key).then(setHistory).catch(() => setHistory([])); }, [businessId, line.key]);
  const delta = count - line.base;
  const state = stockState(line);
  const set = (n: number) => setCount(Math.max(0, Math.min(1_000_000, n)));
  const label = reason === "Otro" ? other.trim() : reason;
  const save = () => {
    if (reason === "Recuento") return onAdjust("set", count, "Recuento");
    if (delta === 0) return;
    onAdjust(delta > 0 ? "in" : "out", Math.abs(delta), label);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Ficha (073): tipo arriba, nombre grande y estado. */}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">{GROUP_LABEL[line.group]}</p>
          <p className="font-display text-2xl leading-tight">{line.label}</p>
          <span className={cn("mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", state === "out" ? "stk-cell stk-out" : state === "low" ? "stk-cell stk-low" : "bg-good-soft text-good")}>{STATE_LABEL[state] === "Hay" ? "En orden" : STATE_LABEL[state]}</span>
        </div>
        {onEdit && <button type="button" onClick={onEdit} aria-label="Editar artículo" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-foreground md:size-9"><Pencil className="size-4" aria-hidden /></button>}
      </div>

      {/* La cuenta como ecuación. */}
      <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center rounded-2xl border border-border bg-surface px-3 py-3 text-center" aria-label={`Tienes ${line.base}, reservadas ${line.reserved}, libres ${line.available}`}>
        <div><p className="num text-[1.9rem] font-semibold leading-tight">{line.base}</p><p className="text-xs text-muted">tienes</p></div>
        <span className="text-muted" aria-hidden>−</span>
        <div><p className="num text-[1.9rem] font-semibold leading-tight">{line.reserved}</p><p className="text-xs text-muted">reservadas</p></div>
        <span className="text-muted" aria-hidden>=</span>
        <div><p className={cn("num text-[1.9rem] font-semibold leading-tight", state === "out" ? "text-bad" : state === "low" && "text-warn")}>{line.available}</p><p className="text-xs text-muted">libres</p></div>
      </div>
      {(line.reserved > 0 || (line.missing > 0 && !taskId)) && (
        <p className="-mt-2 text-sm text-muted">
          {line.missing > 0 && !taskId && <>Para cubrir el mínimo pide <strong className="text-foreground">{line.missing}</strong>. </>}
          {line.reserved > 0 && "Las reservadas son de pedidos anteriores sin vincular."}
        </p>
      )}

      {/* Contador (075). */}
      <section aria-label="Ajustar cantidad" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <button type="button" aria-label="Quitar 1" onClick={() => set(count - 1)} className="flex size-16 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-accent active:translate-y-px"><Minus className="size-6" aria-hidden /></button>
          <div className="min-w-0 text-center">
            <label htmlFor="qa-count" className="sr-only">Unidades que tienes</label>
            <input id="qa-count" inputMode="numeric" value={count} onChange={(e) => set(parseInt(e.target.value.replace(/\D/g, ""), 10) || 0)}
              className="w-full max-w-[9rem] bg-transparent text-center font-display text-[3.5rem] leading-none tabular-nums outline-none focus-visible:rounded-xl focus-visible:ring-2 focus-visible:ring-ring" />
            <p key={delta} className="stk-count mt-1 text-xs tabular-nums text-muted">antes {line.base}{delta !== 0 && ` · ${delta > 0 ? "+" : "−"}${Math.abs(delta)}`}</p>
          </div>
          <button type="button" aria-label="Sumar 1" onClick={() => set(count + 1)} className="key-primary flex size-16 shrink-0 items-center justify-center rounded-full active:translate-y-px"><Plus className="size-6" aria-hidden /></button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {STEPS.map((n) => <button key={n} type="button" onClick={() => set(count + n)} className="num min-h-11 rounded-full border border-border bg-surface text-sm font-semibold md:min-h-10">+{n}</button>)}
        </div>
      </section>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xs text-muted">Motivo</legend>
        <div className="flex flex-wrap gap-2">
          {REASONS.map((r) => (
            <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(r)}
              className={cn("min-h-11 rounded-full border px-4 text-sm font-medium md:min-h-9", reason === r ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface")}>{r}</button>
          ))}
        </div>
        {reason === "Otro" && <Input aria-label="Motivo" value={other} onChange={(e) => setOther(e.target.value)} maxLength={200} placeholder="Compra, rotura, devolución…" />}
        <p className="text-xs text-muted">{reason === "Recuento" ? "Recuento: «Tienes» queda exactamente en esta cifra." : "Se apunta la diferencia como entrada o salida."}</p>
      </fieldset>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className={cn("grid gap-2", taskId && line.missing > 0 ? "grid-cols-[1fr_1.4fr]" : "grid-cols-1")}>
        {taskId && line.missing > 0 && (
          <Link href={`/tareas/${taskId}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium"><ShoppingCart className="size-4" aria-hidden /> Pedir {line.missing}</Link>
        )}
        <Button className="min-h-12" disabled={busy || (reason !== "Recuento" && delta === 0)} onClick={save}>Guardar {count}</Button>
      </div>

      {/* Mínimo e historial, plegados: lo de arriba es el ajuste; esto se consulta de vez en cuando. */}
      <details className="rounded-2xl border border-border bg-surface">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-semibold">Mínimo y movimientos <span className="text-xs font-normal text-muted">{line.min > 0 ? `mín. ${line.min}` : "sin mínimo"}</span></summary>
        <div className="flex flex-col gap-4 px-4 pb-4">
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); onMin(Math.max(0, parseInt(min, 10) || 0)); }}>
            <Field label="Stock mínimo (0 = sin mínimo)" htmlFor="adj-min" className="flex-1"><Input id="adj-min" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} /></Field>
            <Button type="submit" variant="secondary" disabled={busy}>Guardar mínimo</Button>
          </form>

          <section>
            <h3 className="mb-1 text-sm font-semibold">Movimientos</h3>
            {history === null ? <p className="text-sm text-muted">Cargando…</p> : history.length === 0 ? <p className="text-sm text-muted">Sin movimientos todavía.</p> : (
              <ul className="divide-y divide-border text-sm">
                {history.map((m) => (
                  <li key={m.id} className="flex min-h-12 items-center gap-3 py-1.5">
                    <span className={cn("num w-12 shrink-0 font-semibold", m.delta > 0 ? "text-good" : "text-bad")}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span>
                    <span className="min-w-0 flex-1 truncate">{m.reason ?? (m.kind === "entrada" ? "Entrada" : m.kind === "salida" ? "Salida" : "Ajuste")}{m.order_label ? <span className="text-muted"> · {m.order_label}</span> : null}</span>
                    {m.order_id && <Link href={`/negocios/${businessId}/pedidos?abrir=${m.order_id}`} className="inline-flex min-h-11 shrink-0 items-center text-xs font-medium text-accent md:min-h-9">Ver pedido</Link>}
                    <span className="num shrink-0 text-xs text-muted">{formatDate(m.moved_on)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </details>
    </div>
  );
}
