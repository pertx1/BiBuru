import { CircleCheck, CircleDashed } from "lucide-react";
import Link from "next/link";
import { APP_STATUS_LABEL, NETWORK_LABEL, OFFER_KIND_LABEL, type AppStatus, type Network, type OfferKind } from "@/lib/marketplace/catalog";
import { deadlineText, payText, slotsText } from "@/lib/marketplace/format";
import { missingText, type RequirementCheck } from "@/lib/marketplace/requirements";
import { cn } from "@/lib/utils";

/** Tarjeta de una oferta del tablón: marca, título, lo que paga y si cumples (o qué te falta). */
export type OfferCardData = {
  id: string; title: string; kind: string; networks: string[]; pay_type: string; pay_cents: number | null; slots: number; deadline: string | null;
  accepted: number; brandName: string; check: RequirementCheck; mine: { status: AppStatus } | null;
};

export function OfferCard({ o }: { o: OfferCardData }) {
  const due = deadlineText(o.deadline);
  return (
    <li>
      <Link href={`/ofertas/${o.id}`} className="press block rounded-[20px] border border-border bg-surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm text-muted">{o.brandName}</p>
            <h3 className="mt-0.5 text-pretty font-display text-[1.25rem] leading-tight">{o.title}</h3>
          </div>
          <p className="num shrink-0 text-right text-[15px] font-semibold">{payText(o)}</p>
        </div>
        <p className="mt-2 text-sm text-muted">
          {OFFER_KIND_LABEL[o.kind as OfferKind] ?? o.kind} · {o.networks.map((n) => NETWORK_LABEL[n as Network] ?? n).join(", ")} · {slotsText(o.slots, o.accepted)}{due ? ` · ${due}` : ""}
        </p>
        <div className="mt-3 flex items-center justify-between gap-3">
          {o.check.ok
            ? <span className="inline-flex items-center gap-1.5 text-sm font-medium text-good"><CircleCheck className="size-4" strokeWidth={1.75} aria-hidden />Cumples los requisitos</span>
            : <span className="inline-flex min-w-0 items-start gap-1.5 text-sm text-muted"><CircleDashed className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden /><span className="line-clamp-2">{missingText(o.check.missing)}</span></span>}
          {o.mine && <StatusPill status={o.mine.status} />}
        </div>
      </Link>
    </li>
  );
}

export function StatusPill({ status, className }: { status: AppStatus; className?: string }) {
  return (
    <span className={cn("inline-flex min-h-7 shrink-0 items-center rounded-full border px-2.5 text-xs font-semibold",
      status === "accepted" ? "border-transparent bg-[var(--color-green-soft)] text-good" : status === "pending" || status === "awaiting_payment" ? "border-accent text-accent" : "border-border text-muted", className)}>
      {APP_STATUS_LABEL[status]}
    </span>
  );
}
