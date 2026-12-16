import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FOUNDER } from "@/lib/billing/plans";
import { getLaunch } from "@/lib/launch/server";
import { LaunchCountdown } from "./countdown";
import { RefCapture } from "./ref-capture";
import "./launch.css";

/**
 * Franja de prelanzamiento de las páginas públicas (va en `SiteHeader`): cuenta atrás (o «muy pronto» sin fecha) y «Apúntate»
 * a la lista con precio fundador. El nº de apuntadas solo sale si es real y llega a 50. Fuera del prelanzamiento no pinta nada.
 * Guarda el `?ref=` de quien invita (para cuando se apunte desde /lista).
 */
export async function LaunchStrip() {
  const { phase, launchAt, signups } = await getLaunch();
  if (phase !== "prelaunch") return null;
  return (
    <div className="px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <RefCapture />
      <Link href="/lista" className="lch-band press mx-auto flex min-h-11 max-w-[1120px] items-center justify-center gap-x-2 gap-y-0.5 rounded-full border border-accent bg-surface px-4 py-1.5 text-center text-sm font-medium">
        <span className="lch-dot size-2 shrink-0 rounded-full bg-accent" aria-hidden />
        <span className="flex min-w-0 flex-wrap items-center justify-center gap-x-1.5">
          <LaunchCountdown launchAt={launchAt} className="font-semibold tabular-nums" />
          <span className="text-muted">·</span>
          <span className="text-[var(--accent-text)]">Apúntate: −{FOUNDER.percentOff}&nbsp;% fundador</span>
          {signups !== null && <span className="text-muted">· {signups.toLocaleString("es-ES")} ya dentro</span>}
        </span>
        <ArrowRight className="size-4 shrink-0 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden />
      </Link>
    </div>
  );
}
