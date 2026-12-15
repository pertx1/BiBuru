"use client";

import { useSyncExternalStore } from "react";
import { Buru } from "@/components/brand/buru";

const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
};

/** Aviso fijo cuando no hay conexión (con Buru apagado y meciéndose, animaciones-a/009): lo que se ve es lo último cargado; las capturas se guardan en el dispositivo. */
export function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-40 flex items-center justify-center gap-2 bg-accent px-3 py-1.5 pt-[calc(0.375rem+env(safe-area-inset-top))] text-center text-xs font-medium text-accent-foreground">
      <Buru size={26} mood="offline" glow={false} className="-my-1" /> Sin conexión: ves lo último cargado. Las capturas se guardan y se envían al volver.
    </div>
  );
}
