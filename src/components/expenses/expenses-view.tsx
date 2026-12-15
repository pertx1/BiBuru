"use client";

import { Paperclip, Plus, Receipt, Repeat, Split } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import type { Category, Expense } from "@/lib/data";
import { diffDays, formatDate } from "@/lib/dates";
import { dayLabel } from "@/components/orders/tone";
import { formatEUR } from "@/lib/money";
import { CategoriesManager } from "./categories-manager";
import { ExpenseForm, type SplitBusiness } from "./expense-form";
import { formatPercent, shareFor } from "@/lib/expenses/split";

/** Gastos por día (pantallas-a/036): cabecera con la fecha y lo gastado ese día (la parte de este negocio). */
function groupByDay(expenses: Expense[], businessId: string) {
  const days: { day: string; items: Expense[]; total: number }[] = [];
  for (const e of expenses) {
    const last = days[days.length - 1];
    if (last && last.day === e.expense_date) last.items.push(e);
    else days.push({ day: e.expense_date, items: [e], total: 0 });
    days[days.length - 1].total += shareFor(e, businessId).amount_cents;
  }
  return days;
}

export function ExpensesView({ businessId, workspaceId, expenses, categories, today, openExpense, businesses = [] }: { businessId: string; workspaceId: string; expenses: Expense[]; categories: Category[]; today: string; openExpense?: Expense | null; businesses?: SplitBusiness[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Expense | "new" | null>(openExpense ?? null);
  const close = () => { setEditing(null); router.refresh(); };

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden /> Nuevo gasto</Button>
        <CategoriesManager categories={categories} />
      </div>
      {expenses.length === 0 ? <p className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-muted">No hay gastos con estos filtros. Pulsa «Nuevo gasto» para apuntar el primero.</p> : (
        <div className="flex flex-col gap-4">
          {groupByDay(expenses, businessId).map((d) => (
            <section key={d.day} aria-label={formatDate(d.day)}>
              <h3 className="mb-1.5 flex items-baseline justify-between px-1 text-sm">
                <span className="font-semibold">{dayLabel(d.day, today, diffDays, formatDate)}</span>
                <span className="num text-xs text-muted">−{formatEUR(d.total)}</span>
              </h3>
              <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
                {d.items.map((e, i) => { const share = shareFor(e, businessId); const split = !!e.expense_splits?.length; const from = e.business_id !== businessId ? businesses.find((b) => b.id === e.business_id)?.name : null; const Icon = split ? Split : e.recurrence || e.recurring_parent_id ? Repeat : Receipt; return (
                  <li key={e.id} className="ped-row" style={{ ["--i" as string]: i }}>
                    <button type="button" onClick={() => setEditing(e)} className="flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-surface-2">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-fill text-[var(--accent-text)]" aria-hidden><Icon className="size-5" /></span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate font-medium">{e.concept ?? e.supplier ?? "Gasto"}</span>
                        <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                          {e.expense_categories && <Badge color={e.expense_categories.color}>{e.expense_categories.name}</Badge>}
                          {e.supplier && e.concept && <span className="truncate">{e.supplier}</span>}
                          {(e.recurrence || e.recurring_parent_id) && <Repeat className="size-3.5" aria-label="Recurrente" />}
                          {e.attachment_path && <Paperclip className="size-3.5" aria-label="Con ticket" />}
                          {split && <span className="inline-flex items-center gap-1"><Split className="size-3.5" aria-hidden />{share.percent_bp ? `${formatPercent(share.percent_bp)} de ${formatEUR(e.amount_cents)}` : `repartido (${formatEUR(e.amount_cents)})`}{from ? ` · de ${from}` : ""}</span>}
                        </span>
                      </span>
                      <span className={`num shrink-0 text-base font-semibold ${split && !share.amount_cents ? "text-muted" : ""}`}>−{formatEUR(share.amount_cents)}</span>
                    </button>
                  </li>
                ); })}
              </ul>
            </section>
          ))}
        </div>
      )}
      <Sheet open={editing !== null} onClose={close} title={editing === "new" ? "Nuevo gasto" : "Editar gasto"}>
        {editing !== null && (
          <ExpenseForm key={editing === "new" ? "new" : editing.id} businessId={businessId} workspaceId={workspaceId} expense={editing === "new" ? null : editing} categories={categories} today={today} onDone={close} businesses={businesses} />
        )}
      </Sheet>
    </>
  );
}
