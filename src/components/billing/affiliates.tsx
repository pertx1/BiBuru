"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Landmark, Share2, Wallet } from "lucide-react";
import { applyAffiliate, setPayoutMethod, startConnectOnboarding, updateAffiliate } from "@/app/(app)/afiliados/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { formatBp } from "@/lib/billing/commission";
import { euros } from "@/lib/billing/pricing";
import { cn } from "@/lib/utils";

/** «Hazte afiliado»: elige tu código y tu enlace funciona al momento. */
export function AffiliateApply({ suggested }: { suggested: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      start(async () => {
        const r = await applyAffiliate({ code: String(fd.get("code") ?? "") });
        if (!r.ok) return setError(r.error);
        setError(null);
        toast({ message: "¡Listo! Tu enlace ya funciona." });
        router.refresh();
      });
    }}>
      <Field label="Tu código" htmlFor="af-code" hint="Sale en tu enlace: /r/tu-codigo. Letras sin acentos, números y guiones. No se puede cambiar después.">
        <Input id="af-code" name="code" required minLength={3} maxLength={24} defaultValue={suggested} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      </Field>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={pending} className="self-start">Activar mi enlace</Button>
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

/** Cómo cobras: saldo a favor en tu suscripción (por defecto) o, si está activado, dinero con Stripe Connect. */
export function PayoutChoice({ method, connectEnabled, connectAccount, connectReady }: { method: string; connectEnabled: boolean; connectAccount: boolean; connectReady: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const choose = (m: "credit" | "connect") => start(async () => {
    const r = await setPayoutMethod(m);
    if (!r.ok) return setError(r.error);
    setError(null);
    router.refresh();
  });
  const connect = () => start(async () => {
    const r = await startConnectOnboarding();
    if (!r.ok) return setError(r.error);
    window.location.assign(r.url);
  });
  const opt = (active: boolean) => cn("flex w-full items-start gap-3 rounded-2xl border p-4 text-left", active ? "border-accent" : "border-border");
  return (
    <div className="flex flex-col gap-3">
      <button type="button" className={opt(method === "credit")} aria-pressed={method === "credit"} disabled={pending} onClick={() => method !== "credit" && choose("credit")}>
        <Wallet className="mt-0.5 size-5 shrink-0 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden />
        <span><span className="block font-semibold">Saldo en tu suscripción de biburu</span>
          <span className="block text-sm text-muted">Automático y sin papeleo: lo disponible se descuenta solo de tus facturas. Si aún no pagas un plan, se guarda hasta que lo tengas.</span></span>
      </button>
      {connectEnabled && (
        <div className={opt(method === "connect")}>
          <Landmark className="mt-0.5 size-5 shrink-0 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden />
          <span className="flex min-w-0 flex-col gap-2">
            <span><span className="block font-semibold">Dinero en tu banco (Stripe)</span>
              <span className="block text-sm text-muted">Una transferencia al mes desde 20 €. Necesitas una cuenta de Stripe a tu nombre (mayor de edad).</span></span>
            <span className="text-sm">{connectReady ? "Cuenta lista para recibir pagos." : connectAccount ? "Te faltan datos en Stripe." : "Aún sin cuenta de Stripe."}</span>
            <span className="flex flex-wrap gap-2">
              {!connectReady && <Button type="button" disabled={pending} onClick={connect}>{connectAccount ? "Completar en Stripe" : "Crear cuenta en Stripe"}</Button>}
              {connectReady && method !== "connect" && <Button type="button" variant="secondary" disabled={pending} onClick={() => choose("connect")}>Cobrar así</Button>}
            </span>
          </span>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

export type AdminAffiliate = {
  id: string; code: string; status: string; percent_bp: number; payout_method: string; created_at: string;
  referrals: number; paying: number; pendingCents: number; availableCents: number; paidCents: number;
};
const STATUS: Record<string, string> = { pending: "Pendiente", approved: "Activo", rejected: "Rechazado", paused: "En pausa" };

/** Panel del dueño: pausar/reactivar y cambiar el % (opcional: altas, comisiones y abonos van solos). */
export function AffiliateAdminRow({ a }: { a: AdminAffiliate }) {
  const [pending, start] = useTransition();
  const [pct, setPct] = useState(String(a.percent_bp / 100).replace(".", ","));
  const router = useRouter();
  const toast = useToast();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) => start(async () => {
    const r = await fn();
    toast({ message: r.ok ? msg : r.error ?? "Error" });
    if (r.ok) router.refresh();
  });
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold"><span className="num">/r/{a.code}</span> · <span className="text-muted">{STATUS[a.status] ?? a.status}</span></p>
        <p className="text-sm text-muted">{a.referrals} registros · {a.paying} de pago · {formatBp(a.percent_bp)} · {a.payout_method === "connect" ? "Stripe" : "saldo"}</p>
      </div>
      <p className="text-sm">Pendiente: <span className="font-semibold tabular-nums">{euros(a.pendingCents)}</span> · Disponible: <span className="tabular-nums">{euros(a.availableCents)}</span> · Abonado: <span className="tabular-nums">{euros(a.paidCents)}</span></p>
      <div className="flex flex-wrap items-end gap-2">
        {a.status === "approved"
          ? <Button type="button" variant="secondary" disabled={pending} onClick={() => run(() => updateAffiliate({ id: a.id, status: "paused" }), "Afiliado en pausa")}>Pausar</Button>
          : <Button type="button" disabled={pending} onClick={() => run(() => updateAffiliate({ id: a.id, status: "approved" }), "Afiliado activo")}>Reactivar</Button>}
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); const n = Number(pct.replace(",", ".")); if (Number.isFinite(n)) run(() => updateAffiliate({ id: a.id, percent: n }), "Porcentaje guardado"); }}>
          <Field label="%" htmlFor={`pct-${a.id}`}><Input id={`pct-${a.id}`} inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} className="w-20" /></Field>
          <Button type="submit" variant="secondary" disabled={pending}>Cambiar %</Button>
        </form>
      </div>
    </li>
  );
}
