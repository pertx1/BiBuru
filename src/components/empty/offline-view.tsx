"use client";

import { Clock, RefreshCw, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { listQueue, type QueuedCapture } from "@/lib/capture/queue";
import { EmptyChecks, EmptyState } from "./empty-state";

/**
 * Sin conexión (pantallas-b/097): aviso arriba, Buru al lado con «No pasa nada», lo que espera en el móvil para enviarse
 * (la cola de capturas, que nunca se pierde), lo que ahora no se puede y «Probar otra vez».
 */
export function OfflineView() {
  const [queue, setQueue] = useState<QueuedCapture[]>([]);
  useEffect(() => { void listQueue().then(setQueue).catch(() => setQueue([])); }, []);
  return (
    <div className="flex min-h-dvh flex-col px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5">
        <p className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold">
          <WifiOff className="size-4" aria-hidden /> Sin conexión · lo guardo en el móvil
        </p>
        <EmptyState side size="inline" buru="breathe" titleAs="h1" title="No pasa nada" text="Sigue apuntando. Lo envío en cuanto vuelva la red." />
        {queue.length > 0 && (
          <section aria-label="Esperando para enviarse">
            <h2 className="mb-2 px-1 text-[13px] font-semibold text-muted">Esperando para enviarse · {queue.length}</h2>
            <ul className="ruled-soft rounded-xl border border-border bg-surface px-4">
              {queue.slice(0, 8).map((c) => (
                <li key={c.clientId} className="flex min-h-12 items-center gap-3 py-2 text-[15px]"><Clock className="size-4 shrink-0 text-muted" aria-hidden /><span className="line-clamp-2">{c.text}</span></li>
              ))}
            </ul>
          </section>
        )}
        <EmptyChecks tone="muted" title="Ahora no se puede" items={["Publicar en redes", "Ver cifras nuevas", "Usar la IA"]} />
        <button type="button" onClick={() => location.reload()}
          className="mt-auto inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-surface px-5 text-[15px] font-semibold">
          <RefreshCw className="size-4" aria-hidden /> Probar otra vez
        </button>
      </div>
    </div>
  );
}
