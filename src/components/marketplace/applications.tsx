"use client";

import { Check, CreditCard, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { decideApplication, payMarketFee, type DecideResult } from "@/app/(app)/ofertas/actions";
import { euros } from "@/lib/billing/pricing";
import { StatusPill } from "@/components/marketplace/offer-card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { NETWORK_LABEL, NETWORKS, type AppStatus, type Network } from "@/lib/marketplace/catalog";
import { formatFollowers } from "@/lib/marketplace/requirements";

/** Perfil que ve la marca (foto hecha al apuntarse; ver `parseApplicantProfile`). */
export type Applicant = {
  id: string; status: AppStatus; message: string; createdAt: string; feeCents?: number | null;
  profile: { name: string; followers: Partial<Record<Network, number>>; synced: Network[]; country: string | null; city: string | null; niches: string[]; age: string | null; about: string | null; bio: string | null; kit: string | null };
};

/**
 * Solicitudes de una oferta (lado marca): aceptar o rechazar. Al aceptar, el creador recibe un aviso.
 * Con `fee` (facturación encendida): la comisión de biburu se enseña ANTES de aceptar; aceptar abre el pago en Stripe y,
 * hasta que se paga, la solicitud queda «Falta tu pago» (sin aviso al creador ni sus enlaces).
 */
export function Applications({ items, fee = null }: { items: Applicant[]; fee?: { cents: number; line: string } | null }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const after = (r: DecideResult, ok: string) => {
    if (!r.ok) { setBusy(null); toast({ message: r.error }); return; }
    if ("payUrl" in r) { window.location.assign(r.payUrl); return; }
    setBusy(null);
    toast({ message: ok });
    router.refresh();
  };
  const decide = (id: string, accept: boolean) => {
    setBusy(id);
    start(async () => after(await decideApplication({ appId: id, accept }), accept ? "Aceptada: le avisamos" : "Rechazada"));
  };
  const pay = (id: string) => {
    setBusy(id);
    start(async () => after(await payMarketFee(id), "Pago abierto"));
  };
  return (
    <ul className="flex flex-col gap-3">
      {items.map((a) => {
        const p = a.profile;
        const where = [p.city, p.country].filter(Boolean).join(", ");
        return (
          <li key={a.id} className="rounded-[20px] border border-border bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{p.name}</p>
                <p className="text-sm text-muted">{[where, p.age && `${p.age} años`].filter(Boolean).join(" · ") || "Sin zona ni edad"}</p>
              </div>
              {a.status === "awaiting_payment" ? <span className="inline-flex min-h-7 shrink-0 items-center rounded-full border border-accent px-2.5 text-xs font-semibold text-accent">Falta tu pago</span> : <StatusPill status={a.status} />}
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {NETWORKS.filter((n) => p.followers[n] !== undefined).map((n) => (
                <li key={n} className="rounded-xl bg-fill px-3 py-1.5 text-sm"><span className="text-muted">{NETWORK_LABEL[n]}</span> <span className="num font-semibold">{formatFollowers(p.followers[n]!)}</span>{!p.synced.includes(n) && <span className="text-xs text-muted"> (indicado)</span>}</li>
              ))}
            </ul>
            {p.niches.length > 0 && <p className="mt-2 text-sm text-muted">{p.niches.join(" · ")}</p>}
            <p className="mt-3 whitespace-pre-line text-[15px]">{a.message}</p>
            {(p.bio || p.kit) && (
              <p className="mt-2 flex gap-4 text-sm">
                {p.bio && <a href={p.bio} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-semibold text-accent">Link in bio</a>}
                {p.kit && <a href={p.kit} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-semibold text-accent">Media kit</a>}
              </p>
            )}
            {fee && a.status !== "accepted" && !p.bio && !p.kit && <p className="mt-2 text-sm text-muted">Su link in bio y su media kit se ven al aceptar.</p>}
            {(a.status === "pending" || a.status === "rejected") && (
              <>
                {fee && <p className="mt-3 text-sm"><span className="font-semibold">{fee.line}</span><span className="text-muted">. La pagas al aceptar; el creador cobra lo pactado de tu parte, íntegro.</span></p>}
                <div className="mt-3 flex gap-2">
                  {a.status === "pending" && <Button type="button" variant="secondary" disabled={busy === a.id} onClick={() => decide(a.id, false)} className="flex-1"><X className="size-4" aria-hidden />Rechazar</Button>}
                  <Button type="button" disabled={busy === a.id} onClick={() => decide(a.id, true)} className="flex-1"><Check className="size-4" aria-hidden />{fee ? `Aceptar y pagar ${euros(fee.cents)}` : "Aceptar"}</Button>
                </div>
              </>
            )}
            {a.status === "awaiting_payment" && (
              <>
                <p className="mt-3 text-sm text-muted">Falta pagar la comisión de biburu{a.feeCents ? ` (${euros(a.feeCents)})` : ""}. Hasta entonces no le avisamos ni ves su contacto.</p>
                <div className="mt-3 flex gap-2">
                  <Button type="button" variant="secondary" disabled={busy === a.id} onClick={() => decide(a.id, false)} className="flex-1"><X className="size-4" aria-hidden />Rechazar</Button>
                  <Button type="button" disabled={busy === a.id} onClick={() => pay(a.id)} className="flex-1"><CreditCard className="size-4" aria-hidden />Pagar{a.feeCents ? ` ${euros(a.feeCents)}` : ""}</Button>
                </div>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
