"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Share2 } from "lucide-react";
import { applyAffiliate, markCommissionsPaid, updateAffiliate } from "@/app/(app)/afiliados/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { formatBp } from "@/lib/billing/commission";
import { euros } from "@/lib/billing/pricing";

/** «Hazte afiliado» (o cambiar el código mientras está pendiente / cómo cobrar). */
export function AffiliateApply({ suggested, current }: { suggested: string; current?: { code: string; note: string | null; locked: boolean } }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      start(async () => {
        const r = await applyAffiliate({ code: String(fd.get("code") ?? current?.code ?? ""), note: String(fd.get("note") ?? "") });
        if (!r.ok) return setError(r.error);
        setError(null);
        toast({ message: current ? "Guardado" : "Solicitud enviada. Te avisamos al aprobarla." });
        router.refresh();
      });
    }}>
      {!current?.locked && (
        <Field label="Tu código" htmlFor="af-code" hint="Sale en tu enlace: /r/tu-codigo. Letras sin acentos, números y guiones.">
          <Input id="af-code" name="code" required minLength={3} maxLength={24} defaultValue={current?.code ?? suggested} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </Field>
      )}
      <Field label="Cómo quieres cobrar (opcional)" htmlFor="af-note" hint="Bizum o IBAN. Solo lo ve quien te paga.">
        <Input id="af-note" name="note" maxLength={200} defaultValue={current?.note ?? ""} placeholder="Bizum al 600 000 000" />
      </Field>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={pending} className="self-start">{current ? "Guardar" : "Hazte afiliado"}</Button>
    </form>
  );
}

/** Tu enlace con «Copiar» (y «Compartir» si el móvil lo permite). */
export function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  const canShare = useSyncExternalStore(() => () => {}, () => "share" in navigator, () => false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* sin portapapeles */ }
  };
  const share = async () => { try { await navigator.share({ title: "BiBuru", text: "Te dejo mi enlace de BiBuru: tu primer mes de Max gratis.", url }); } catch { /* cancelado */ } };
  return (
    <div className="flex flex-col gap-2">
      <p className="num break-all rounded-xl border border-border bg-surface px-3 py-2.5 text-[15px]">{url}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={copy}>{done ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{done ? "Copiado" : "Copiar enlace"}</Button>
        {canShare && <Button type="button" variant="secondary" onClick={share}><Share2 className="size-4" aria-hidden />Compartir</Button>}
      </div>
    </div>
  );
}

export type AdminAffiliate = {
  id: string; code: string; status: string; percent_bp: number; payout_note: string | null; created_at: string;
  referrals: number; paying: number; pendingCents: number; paidCents: number;
};
const STATUS: Record<string, string> = { pending: "Pendiente", approved: "Aprobado", rejected: "Rechazado", paused: "En pausa" };

/** Panel del dueño: aprobar, cambiar el % y marcar comisiones como pagadas (a mano: Bizum o transferencia). */
export function AffiliateAdminRow({ a }: { a: AdminAffiliate }) {
  const [pending, start] = useTransition();
  const [pct, setPct] = useState(String(a.percent_bp / 100).replace(".", ","));
  const router = useRouter();
  const toast = useToast();
  const run = (fn: () => Promise<{ ok: boolean; error?: string; count?: number }>, msg: string) => start(async () => {
    const r = await fn();
    toast({ message: r.ok ? msg.replace("{n}", String(r.count ?? "")) : r.error ?? "Error" });
    if (r.ok) router.refresh();
  });
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold"><span className="num">/r/{a.code}</span> · <span className="text-muted">{STATUS[a.status] ?? a.status}</span></p>
        <p className="text-sm text-muted">{a.referrals} registros · {a.paying} de pago · {formatBp(a.percent_bp)}</p>
      </div>
      <p className="text-sm">Pendiente: <span className="font-semibold tabular-nums">{euros(a.pendingCents)}</span> · Pagado: <span className="tabular-nums">{euros(a.paidCents)}</span>{a.payout_note && <> · Cobra por: <span className="text-muted">{a.payout_note}</span></>}</p>
      <div className="flex flex-wrap items-end gap-2">
        {a.status !== "approved" && <Button type="button" disabled={pending} onClick={() => run(() => updateAffiliate({ id: a.id, status: "approved" }), "Afiliado aprobado")}>Aprobar</Button>}
        {a.status === "pending" && <Button type="button" variant="secondary" disabled={pending} onClick={() => run(() => updateAffiliate({ id: a.id, status: "rejected" }), "Solicitud rechazada")}>Rechazar</Button>}
        {a.status === "approved" && <Button type="button" variant="secondary" disabled={pending} onClick={() => run(() => updateAffiliate({ id: a.id, status: "paused" }), "Afiliado en pausa")}>Pausar</Button>}
        {a.pendingCents > 0 && <Button type="button" variant="secondary" disabled={pending} onClick={() => { if (confirm(`¿Marcar ${euros(a.pendingCents)} como pagados?`)) run(() => markCommissionsPaid(a.id), "{n} comisiones marcadas como pagadas"); }}>Marcar pagado</Button>}
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); const n = Number(pct.replace(",", ".")); if (Number.isFinite(n)) run(() => updateAffiliate({ id: a.id, percent: n }), "Porcentaje guardado"); }}>
          <Field label="%" htmlFor={`pct-${a.id}`}><Input id={`pct-${a.id}`} inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} className="w-20" /></Field>
          <Button type="submit" variant="secondary" disabled={pending}>Cambiar %</Button>
        </form>
      </div>
    </li>
  );
}
