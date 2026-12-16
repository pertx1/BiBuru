"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteFeeRule, saveFeeRule, type SavedFeeRule } from "@/app/(app)/negocios/fees-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { Paywall } from "@/components/billing/paywall";
import type { PaidFeature } from "@/lib/billing/plans";
import { formatDecimal, toCents } from "@/lib/money";
import { channelKey, describeFee, FEE_SUGGESTIONS, MAX_FEE_FIXED_CENTS, parseFeePercent } from "@/lib/orders/fees";

type Draft = { id?: string; channel: string; percent: string; fixed: string; note?: string };
const pctText = (bp: number) => (bp / 100).toLocaleString("es-ES", { maximumFractionDigits: 2 });
const toDraft = (r: { id?: string; channel: string; percent_bp: number; fixed_cents: number; note?: string }): Draft =>
  ({ id: r.id, channel: r.channel, percent: pctText(r.percent_bp), fixed: r.fixed_cents ? formatDecimal(r.fixed_cents) : "", note: r.note });

/**
 * «Comisiones por canal» en los ajustes del negocio: lo que se queda cada plataforma o medio de pago.
 * Se resta del beneficio de cada pedido según su canal (lo calcula la base de datos). Sin reglas no cambia nada.
 */
export function ChannelFees({ businessId, initial }: { businessId: string; initial: SavedFeeRule[] }) {
  const router = useRouter();
  const toast = useToast();
  const [rules, setRules] = useState(initial);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [upgrade, setUpgrade] = useState<PaidFeature | null>(null);
  const [busy, start] = useTransition();
  const used = new Set(rules.map((r) => channelKey(r.channel)));
  const suggestions = FEE_SUGGESTIONS.filter((s) => !used.has(channelKey(s.channel)));
  const sorted = [...rules].sort((a, b) => a.channel.localeCompare(b.channel, "es"));

  const upsertLocal = (r: SavedFeeRule) => setRules((xs) => [...xs.filter((x) => x.id !== r.id), r]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const percent_bp = parseFeePercent(draft.percent);
    const fixed = draft.fixed.trim() ? toCents(draft.fixed) : 0;
    if (percent_bp === null) return setError("Porcentaje no válido (de 0 a 50 %).");
    if (fixed === null || fixed < 0 || fixed > MAX_FEE_FIXED_CENTS) return setError("Importe fijo no válido (de 0 a 100 €).");
    setError(null);
    start(async () => {
      const r = await saveFeeRule({ id: draft.id, business_id: businessId, channel: draft.channel, percent_bp, fixed_cents: fixed });
      if (!r.ok) { setUpgrade(r.upgrade ?? null); return setError(r.error); }
      setUpgrade(null);
      if (r.rule) upsertLocal(r.rule);
      setDraft(null);
      toast({ message: draft.id ? "Comisión cambiada" : "Comisión añadida" });
      router.refresh();
    });
  }

  function remove(rule: SavedFeeRule) {
    start(async () => {
      const r = await deleteFeeRule(rule.id);
      if (!r.ok) return toast({ message: r.error });
      setRules((xs) => xs.filter((x) => x.id !== rule.id));
      router.refresh();
      const removed = r.removed ?? rule;
      toast({
        message: `Comisión de ${rule.channel} borrada`, actionLabel: "Deshacer",
        onAction: () => void saveFeeRule(removed).then((u) => { if (u.ok && u.rule) upsertLocal(u.rule); router.refresh(); }),
      });
    });
  }

  return (
    <section aria-labelledby="fees-title" className="flex flex-col gap-3 border-t border-border pt-4">
      <div>
        <h3 id="fees-title" className="text-sm font-semibold">Comisiones por canal</h3>
        <p className="text-xs text-muted">Lo que se queda cada plataforma o medio de pago. Se resta del beneficio de cada pedido según su canal (da igual mayúsculas o acentos). Sin comisiones, no se resta nada. Cada comisión se guarda al momento.</p>
      </div>

      {sorted.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {sorted.map((r) => (
            <li key={r.id} className="flex items-center gap-2 pl-3">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.channel}</span>
              <span className="shrink-0 text-sm tabular-nums text-muted">{describeFee(r)}</span>
              <button type="button" onClick={() => { setError(null); setDraft(toDraft(r)); }} disabled={busy} aria-label={`Editar comisión de ${r.channel}`}
                className="flex size-11 items-center justify-center text-muted hover:text-foreground md:size-10"><Pencil className="size-4" aria-hidden /></button>
              <button type="button" onClick={() => remove(r)} disabled={busy} aria-label={`Borrar comisión de ${r.channel}`}
                className="flex size-11 items-center justify-center text-muted hover:text-danger md:size-10"><Trash2 className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}

      {draft ? (
        <form onSubmit={submit} className="grid grid-cols-2 gap-2 rounded-lg border border-border p-3">
          <label className="col-span-2 flex flex-col gap-1 text-xs text-muted">Canal
            <Input value={draft.channel} onChange={(e) => setDraft({ ...draft, channel: e.target.value })} maxLength={60} required placeholder="Wallapop, Shopify, Tarjeta…" autoFocus />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">Porcentaje (%)
            <Input inputMode="decimal" value={draft.percent} onChange={(e) => setDraft({ ...draft, percent: e.target.value })} placeholder="0" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">Fijo por pedido (€)
            <Input inputMode="decimal" value={draft.fixed} onChange={(e) => setDraft({ ...draft, fixed: e.target.value })} placeholder="0,00" />
          </label>
          {draft.note && (
            <p className="col-span-2 rounded-md bg-fill px-2 py-1.5 text-xs" role="note">
              Valor orientativo ({draft.note}). <strong>Revísalo con las tarifas de tu cuenta</strong>: cambian según plan, país y forma de pago.
            </p>
          )}
          {error && (upgrade ? <Paywall feature={upgrade} reason={error} className="col-span-2" /> : <p role="alert" className="col-span-2 text-sm text-danger">{error}</p>)}
          <Button type="submit" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</Button>
          <Button type="button" variant="secondary" onClick={() => { setDraft(null); setError(null); }}>Cancelar</Button>
        </form>
      ) : (
        <Button type="button" variant="secondary" onClick={() => { setError(null); setDraft({ channel: "", percent: "", fixed: "" }); }}>
          <Plus className="size-4" aria-hidden /> Añadir comisión
        </Button>
      )}

      {!draft && suggestions.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs text-muted">Sugerencias (valores típicos, revísalos antes de guardar):</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button key={s.channel} type="button" onClick={() => { setError(null); setDraft(toDraft(s)); }}
                className="min-h-11 rounded-full border border-border px-3 text-sm hover:bg-surface-2 md:min-h-9">
                {s.channel} · <span className="tabular-nums text-muted">{describeFee(s)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
