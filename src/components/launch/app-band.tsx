"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Rocket, X } from "lucide-react";
import { FOUNDER } from "@/lib/billing/plans";
import { LaunchCountdown } from "./countdown";
import { JoinWaitlist } from "./upgrade-cta";
import { useLaunch } from "./launch-context";
import "./launch.css";

const keyFor = (launchAt: string | null) => `bb_launch_band:${launchAt ?? "pronto"}`;
const listeners = new Set<() => void>();
function subscribe(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }
function closed(key: string): boolean {
  try { return window.localStorage.getItem(key) === "1"; } catch { return false; }
}

/**
 * Banda discreta dentro de la app (cuentas que no son del dueño, solo en prelanzamiento): cuenta atrás y tu puesto en la
 * lista, o «Apúntate» con un toque. Se puede cerrar (se recuerda en este navegador hasta que cambie la fecha de lanzamiento).
 * Hasta saber si estaba cerrada no se pinta (sin parpadeo).
 */
export function LaunchAppBand() {
  const { phase, launchAt, owner, wait } = useLaunch();
  const key = keyFor(launchAt);
  const hidden = useSyncExternalStore(subscribe, () => closed(key), () => true);
  if (phase !== "prelaunch" || owner || hidden) return null;
  const close = () => {
    try { window.localStorage.setItem(key, "1"); } catch { /* sin almacenamiento: se cierra solo esta vez */ }
    listeners.forEach((l) => l());
  };
  return (
    <aside aria-label="Lanzamiento" className="lch-band mb-5 flex items-start gap-3 rounded-2xl border border-border bg-surface px-4 py-3">
      <Rocket className="mt-0.5 size-5 shrink-0 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden />
      <div className="min-w-0 flex-1 text-[15px]">
        <p className="font-semibold"><LaunchCountdown launchAt={launchAt} /></p>
        {wait ? (
          <p className="text-muted">
            Estás en la lista: nº <span className="font-semibold tabular-nums text-foreground">{wait.rank.toLocaleString("es-ES")}</span>.{" "}
            <Link href={`/lista?yo=${wait.code}`} className="inline-flex min-h-11 items-center font-semibold text-[var(--accent-text)] md:min-h-0">Invita y sube</Link>
          </p>
        ) : (
          <>
            <p className="text-muted">Apúntate a la lista y tendrás prioridad para el precio fundador (−{FOUNDER.percentOff}&nbsp;% el primer año).</p>
            <JoinWaitlist launchAt={launchAt} wait={null} compact className="mt-2" />
          </>
        )}
      </div>
      <button type="button" onClick={close} aria-label="Ocultar el aviso del lanzamiento" className="press -mr-2 -mt-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-foreground">
        <X className="size-5" strokeWidth={1.75} aria-hidden />
      </button>
    </aside>
  );
}
