"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Sparkles, Ticket } from "lucide-react";
import { joinWaitlistMe } from "@/app/lista/actions";
import { FOUNDER } from "@/lib/billing/plans";
import { savedRef, saveMyCode } from "@/lib/launch/browser";
import { launchStatic } from "@/lib/launch/phase";
import { cn } from "@/lib/utils";
import { useLaunch, type WaitInfo } from "./launch-context";

const primary = "key-primary press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold disabled:opacity-60";
const secondary = "press inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-surface px-4 text-[15px] font-semibold";

/** Texto del botón de la lista: «Apúntate y consigue precio fundador (−40 %)». */
export const JOIN_LABEL = `Apúntate y consigue precio fundador (−${FOUNDER.percentOff} %)`;

/**
 * Botón de mejora común (muro de pago, Ajustes › Tu plan, /planes). Lanzado: «Ver planes» → /planes. En prelanzamiento no se
 * puede pagar: enseña la fecha y apunta a la lista de espera con un toque (usa el correo de la cuenta) o, si ya está, su puesto.
 */
export function UpgradeCta({ href = "/planes", label = "Ver planes", back, page, className }: {
  href?: string; label?: string; back?: { label: string; href: string }; page?: boolean; className?: string;
}) {
  const { phase, launchAt, owner, wait } = useLaunch();
  if (phase !== "prelaunch" || owner) {
    return (
      <div className={cn("flex flex-wrap items-center gap-2", page && "w-full max-w-sm flex-col [&>*]:w-full", className)}>
        <Link href={href} className={primary}><Sparkles className="size-4" aria-hidden />{label}</Link>
        {back && <Link href={back.href} className={secondary}>{back.label}</Link>}
      </div>
    );
  }
  return <JoinWaitlist launchAt={launchAt} wait={wait} back={back} page={page} className={className} />;
}

/** Apuntarse desde la app (con sesión). También lo usan /planes y la banda de la cuenta atrás. */
export function JoinWaitlist({ launchAt, wait: initial, back, page, compact, className }: {
  launchAt: string | null; wait: WaitInfo | null; back?: { label: string; href: string }; page?: boolean; compact?: boolean; className?: string;
}) {
  const router = useRouter();
  const [wait, setWait] = useState<WaitInfo | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const join = () => {
    setError(null);
    start(async () => {
      const r = await joinWaitlistMe({ ref: savedRef(), src: "app" });
      if (!r.ok) { setError(r.error); return; }
      saveMyCode(r.status.code);
      setWait(r.status);
      router.refresh();
    });
  };
  return (
    <div className={cn("flex flex-col gap-2", page && "w-full max-w-sm items-stretch text-center", className)}>
      {!compact && <p className="text-sm font-semibold text-foreground">{launchStatic(launchAt)}. Hasta entonces no se puede pagar.</p>}
      {wait ? (
        <div className={cn("flex flex-wrap items-center gap-2", page && "justify-center")} role="status">
          <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-[15px] font-semibold">
            <Ticket className="size-4 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden />En la lista: nº {wait.rank.toLocaleString("es-ES")}
          </span>
          <Link href={`/lista?yo=${wait.code}`} className={secondary}>Invita y sube</Link>
        </div>
      ) : (
        <div className={cn("flex flex-wrap items-center gap-2", page && "flex-col [&>*]:w-full")}>
          <button type="button" onClick={join} disabled={pending} className={cn(primary, "text-balance py-2")}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Ticket className="size-4" strokeWidth={1.75} aria-hidden />}{JOIN_LABEL}
          </button>
          {back && <Link href={back.href} className={secondary}>{back.label}</Link>}
        </div>
      )}
      {wait && back && <Link href={back.href} className={cn(secondary, page ? "self-center" : "self-start")}>{back.label}</Link>}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </div>
  );
}

/** Final de la línea del muro compacto: «Plan Básico» o, en prelanzamiento, la fecha. */
export function UpgradeLabel({ planName }: { planName: string }) {
  const { phase, launchAt, owner } = useLaunch();
  return <>{phase === "prelaunch" && !owner ? launchStatic(launchAt).replace("Lanzamos", "Llega") : `Plan ${planName}`}</>;
}
