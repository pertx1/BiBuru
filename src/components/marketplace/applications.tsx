"use client";

import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { decideApplication } from "@/app/(app)/ofertas/actions";
import { StatusPill } from "@/components/marketplace/offer-card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { NETWORK_LABEL, NETWORKS, type AppStatus, type Network } from "@/lib/marketplace/catalog";
import { formatFollowers } from "@/lib/marketplace/requirements";

/** Perfil que ve la marca (foto hecha al apuntarse; ver `parseApplicantProfile`). */
export type Applicant = {
  id: string; status: AppStatus; message: string; createdAt: string;
  profile: { name: string; followers: Partial<Record<Network, number>>; synced: Network[]; country: string | null; city: string | null; niches: string[]; age: string | null; about: string | null; bio: string | null; kit: string | null };
};

/** Solicitudes de una oferta (lado marca): aceptar o rechazar. Al aceptar, el creador recibe un aviso. */
export function Applications({ items }: { items: Applicant[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const decide = (id: string, accept: boolean) => {
    setBusy(id);
    start(async () => {
      const r = await decideApplication({ appId: id, accept });
      setBusy(null);
      if (!r.ok) toast({ message: r.error }); else { toast({ message: accept ? "Aceptada: le avisamos" : "Rechazada" }); router.refresh(); }
    });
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
              <StatusPill status={a.status} />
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
            {(a.status === "pending" || a.status === "rejected") && (
              <div className="mt-3 flex gap-2">
                {a.status === "pending" && <Button type="button" variant="secondary" disabled={busy === a.id} onClick={() => decide(a.id, false)} className="flex-1"><X className="size-4" aria-hidden />Rechazar</Button>}
                <Button type="button" disabled={busy === a.id} onClick={() => decide(a.id, true)} className="flex-1"><Check className="size-4" aria-hidden />Aceptar</Button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
