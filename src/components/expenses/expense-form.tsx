"use client";

import { CircleCheck, Paperclip, Plus, Split as SplitIcon, Trash2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { deleteExpense, saveExpense } from "@/app/(app)/negocios/actions";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { Category, Expense } from "@/lib/data";
import { formatDecimal, formatEUR, toCents } from "@/lib/money";
import { equalSplit, formatPercent, parsePercent, splitError, splitShares, type Split } from "@/lib/expenses/split";
import { receiptUrl, uploadReceipt } from "@/lib/receipts";

export function expenseToPayload(e: Expense): Record<string, string | undefined> {
  return {
    id: e.id, business_id: e.business_id, expense_date: e.expense_date, concept: e.concept ?? undefined,
    category_id: e.category_id ?? undefined, amount: formatDecimal(e.amount_cents), supplier: e.supplier ?? undefined,
    payment_method: e.payment_method ?? undefined, recurrence: e.recurrence ?? undefined,
    recurrence_end: e.recurrence_end ?? undefined, attachment_path: e.attachment_path ?? undefined,
  };
}

export type SplitBusiness = { id: string; name: string; is_general: boolean };
/** Colores del reparto (rellenos con texto blanco; ≥ 4,5:1 los dos primeros, el resto con la cifra fuera). */
const SPLIT_TONES = ["#1951fc", "#0f7a8a", "#6d4fd8", "#b4405e", "#2f6fe0"];
type Row = { key: string; business_id: string; pct: string };
const pctText = (bp: number) => (bp / 100).toLocaleString("es-ES", { maximumFractionDigits: 2, useGrouping: false });

export function ExpenseForm({
  businessId, workspaceId, expense, categories, today, onDone, businesses = [],
}: { businessId: string; workspaceId: string; expense: Expense | null; categories: Category[]; today: string; onDone: () => void; businesses?: SplitBusiness[] }) {
  const current = businesses.find((b) => b.id === (expense?.business_id ?? businessId));
  const others = businesses.filter((b) => !b.is_general);
  const equalRows = (ids: string[]): Row[] => { const pcts = equalSplit(ids.length); return ids.map((id, i) => ({ key: crypto.randomUUID(), business_id: id, pct: pctText(pcts[i]) })); };
  // Un gasto nuevo de «Gastos generales» sale ya repartido a partes iguales entre los demás negocios.
  const [splitOn, setSplitOn] = useState(!!expense?.expense_splits?.length || (!expense && !!current?.is_general && others.length > 1));
  const [rows, setRows] = useState<Row[]>(() =>
    expense?.expense_splits?.length ? expense.expense_splits.map((x) => ({ key: x.business_id, business_id: x.business_id, pct: pctText(x.percent_bp) }))
      : current?.is_general ? equalRows(others.map((b) => b.id))
        : equalRows([businessId, ...others.filter((b) => b.id !== businessId).slice(0, 1).map((b) => b.id)]));
  const [amount, setAmount] = useState(expense ? formatDecimal(expense.amount_cents) : "");
  const parsedSplits: Split[] = rows.map((r) => ({ business_id: r.business_id, percent_bp: parsePercent(r.pct) ?? 0 }));
  const splitProblem = splitOn ? (rows.some((r) => parsePercent(r.pct) === null) ? "Revisa los porcentajes (entre 0,01 y 100)." : splitError(parsedSplits)) : null;
  const shares = splitOn && !splitProblem ? splitShares(toCents(amount) ?? 0, parsedSplits) : [];
  const sumBp = parsedSplits.reduce((t, x) => t + x.percent_bp, 0);
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<string | undefined>(expense?.attachment_path ?? undefined);
  const [uploading, setUploading] = useState(false);
  const [recurrence, setRecurrence] = useState<string>(expense?.recurrence ?? "");
  const isGenerated = !!expense?.recurring_parent_id;

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      setAttachment(await uploadReceipt(file, workspaceId, businessId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir el ticket");
    } finally {
      setUploading(false);
    }
  }

  function submit(fd: FormData) {
    const payload: Record<string, string | undefined> = {
      id: expense?.id, business_id: expense?.business_id ?? businessId, expense_date: String(fd.get("expense_date")),
      concept: String(fd.get("concept") ?? ""), category_id: String(fd.get("category_id") ?? ""),
      amount: String(fd.get("amount") ?? ""), supplier: String(fd.get("supplier") ?? ""),
      payment_method: String(fd.get("payment_method") ?? ""), recurrence: isGenerated ? "" : recurrence,
      recurrence_end: String(fd.get("recurrence_end") ?? ""), attachment_path: attachment,
    };
    if (splitProblem) { setError(splitProblem); return; }
    start(async () => {
      const r = await saveExpense(payload, splitOn ? parsedSplits : null);
      if (r.ok) onDone();
      else setError(r.error);
    });
  }

  function remove() {
    if (!expense) return;
    const snapshot = expenseToPayload(expense);
    start(async () => {
      const r = await deleteExpense(expense.id);
      if (!r.ok) return setError(r.error);
      onDone();
      toast({ message: "Gasto eliminado", actionLabel: "Deshacer", onAction: () => void saveExpense(snapshot, expense.expense_splits?.length ? expense.expense_splits : null) });
    });
  }

  return (
    <form action={submit} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Importe (€)" htmlFor="e-amount"><Input id="e-amount" name="amount" inputMode="decimal" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} required autoFocus={!expense} /></Field>
        <Field label="Fecha" htmlFor="e-date"><Input id="e-date" name="expense_date" type="date" defaultValue={expense?.expense_date ?? today} required /></Field>
        <Field label="Concepto" htmlFor="e-concept" className="col-span-2"><Input id="e-concept" name="concept" defaultValue={expense?.concept ?? ""} maxLength={120} autoComplete="off" /></Field>
        <Field label="Categoría" htmlFor="e-cat">
          <Select id="e-cat" name="category_id" defaultValue={expense?.category_id ?? ""}>
            <option value="">Sin categoría</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Método de pago" htmlFor="e-pay"><Input id="e-pay" name="payment_method" defaultValue={expense?.payment_method ?? ""} maxLength={40} placeholder="Tarjeta, Bizum…" /></Field>
        <Field label="Proveedor" htmlFor="e-sup" className="col-span-2"><Input id="e-sup" name="supplier" defaultValue={expense?.supplier ?? ""} maxLength={120} /></Field>
      </div>

      {others.length > 1 && (
        <fieldset className="flex flex-col gap-3 rounded-2xl bg-fill p-3">
          <label className="flex min-h-11 items-center gap-2 text-sm font-medium md:min-h-9">
            <input type="checkbox" className="size-5" checked={splitOn} onChange={(e) => setSplitOn(e.target.checked)} />
            <SplitIcon className="size-4" aria-hidden /> Repartir entre negocios
          </label>
          {splitOn && (
            <>
              {/* Maqueta pantallas-a/041: la barra de partes arriba y una tarjeta por negocio con su parte en euros. */}
              <div className="flex h-11 w-full gap-1" aria-hidden>
                {parsedSplits.map((x, i) => x.percent_bp > 0 && (
                  <span key={rows[i].key} className="ped-split-seg flex h-full min-w-9 items-center justify-center overflow-hidden rounded-xl text-xs font-semibold text-white"
                    style={{ flexGrow: x.percent_bp, backgroundColor: SPLIT_TONES[i % SPLIT_TONES.length], ["--i" as string]: i }}>{formatPercent(x.percent_bp)}</span>
                ))}
              </div>
              <ul className="flex flex-col gap-2">
                {rows.map((r, i) => {
                  const share = shares.find((x) => x.business_id === r.business_id);
                  const bp = parsePercent(r.pct) ?? 0;
                  const setPct = (pct: string) => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, pct } : x)));
                  return (
                    <li key={r.key} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3">
                      <div className="flex items-center gap-2">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: SPLIT_TONES[i % SPLIT_TONES.length] }} aria-hidden />
                        <Select aria-label={`Negocio ${i + 1} del reparto`} value={r.business_id} onChange={(e) => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, business_id: e.target.value } : x)))} className="min-w-0 flex-1">
                          {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </Select>
                        <span className="num shrink-0 text-right text-base font-semibold">{share ? formatEUR(share.amount_cents) : "—"}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <input type="range" min={0} max={100} step={1} value={Math.round(bp / 100)} onChange={(e) => setPct(e.target.value)} aria-label={`Deslizador del porcentaje de ${businesses.find((b) => b.id === r.business_id)?.name ?? "negocio"}`}
                          className="h-11 min-w-0 flex-1 md:h-9" style={{ accentColor: SPLIT_TONES[i % SPLIT_TONES.length] }} />
                        <span className="relative w-20 shrink-0">
                          <Input aria-label={`Porcentaje de ${businesses.find((b) => b.id === r.business_id)?.name ?? "negocio"}`} inputMode="decimal" value={r.pct} onChange={(e) => setPct(e.target.value)} className="pr-7 text-right" />
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-muted">%</span>
                        </span>
                        <button type="button" aria-label="Quitar del reparto" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-danger md:size-9"><X className="size-4" aria-hidden /></button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="secondary" onClick={() => { const used = new Set(rows.map((r) => r.business_id)); const next = businesses.find((b) => !used.has(b.id)); if (next) setRows((rs) => [...rs, { key: crypto.randomUUID(), business_id: next.id, pct: "0" }]); }}><Plus className="size-4" aria-hidden /> Añadir negocio</Button>
                <Button type="button" variant="secondary" onClick={() => setRows((rs) => equalRows(rs.map((r) => r.business_id)))}>A partes iguales</Button>
                <span className={`ml-auto flex items-center gap-1.5 text-sm tabular-nums ${sumBp === 10000 ? "text-good" : "text-bad"}`}>{sumBp === 10000 && <CircleCheck className="size-4 shrink-0" aria-hidden />}Total {formatPercent(sumBp)}</span>
              </div>
              {/* Con el reparto correcto basta «Total 100 %» (en verde); la frase repetía la nota de abajo. */}
              {splitProblem && <p className="text-sm text-bad">{splitProblem}</p>}
              <p className="text-xs text-muted">Cada negocio cuenta solo su parte en sus cifras; el gasto se apunta una vez{current ? ` en ${current.name}` : ""}.</p>
            </>
          )}
        </fieldset>
      )}

      {!isGenerated && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="¿Se repite?" htmlFor="e-rec" hint={recurrence ? "Se generará solo en cada fecha." : undefined}>
            <Select id="e-rec" value={recurrence} onChange={(e) => setRecurrence(e.target.value)}>
              <option value="">No</option><option value="weekly">Cada semana</option><option value="monthly">Cada mes</option><option value="yearly">Cada año</option>
            </Select>
          </Field>
          {recurrence && <Field label="Hasta (opcional)" htmlFor="e-end"><Input id="e-end" name="recurrence_end" type="date" defaultValue={expense?.recurrence_end ?? ""} /></Field>}
        </div>
      )}
      {isGenerated && <p className="text-xs text-muted">Este gasto se generó automáticamente a partir de uno recurrente.</p>}

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2 md:min-h-9">
          <Paperclip className="size-4" aria-hidden />
          {uploading ? "Subiendo…" : attachment ? "Cambiar ticket" : "Foto del ticket"}
          <input type="file" accept="image/*,application/pdf" capture="environment" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
        </label>
        {attachment && (
          <>
            <button type="button" className="min-h-11 text-sm font-medium text-[var(--accent-text)] md:min-h-9" onClick={async () => { const u = await receiptUrl(attachment); if (u) window.open(u, "_blank", "noopener"); }}>Ver ticket</button>
            <button type="button" className="text-sm text-muted hover:text-danger" onClick={() => setAttachment(undefined)}>Quitar</button>
          </>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending || uploading} className="flex-1">{pending ? "Guardando…" : "Guardar gasto"}</Button>
        {expense && <Button type="button" variant="secondary" onClick={remove} disabled={pending}><Trash2 className="size-4" aria-hidden /> Eliminar</Button>}
      </div>
    </form>
  );
}
