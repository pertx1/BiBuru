"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Heart, RotateCcw } from "lucide-react";
import { Paywall } from "@/components/billing/paywall";
import { EmptyState } from "@/components/empty/empty-state";
import { formatWait, HEARTS_MAX } from "@/lib/learn/engine";

/**
 * «Te has quedado sin vidas»: Buru, cuenta atrás hasta la siguiente vida (desde lo que dijo el servidor al pintar: no se mira
 * el reloj del móvil), «Repasar para ganar una vida», volver al camino y el muro de pago «Vidas ilimitadas».
 * Al llegar a 0: dentro de una lección, `onRefilled` deja seguir; en la página, se recarga del servidor.
 */
export function OutOfHearts({ msToNext, onRefilled, backHref = "/aprender" }: { msToNext: number | null; onRefilled?: () => void; backHref?: string }) {
  const router = useRouter();
  const [left, setLeft] = useState(msToNext);
  useEffect(() => {
    if (msToNext === null) return;
    const end = performance.now() + msToNext;
    const t = setInterval(() => {
      const ms = Math.max(0, end - performance.now());
      setLeft(ms);
      if (ms <= 0) clearInterval(t);
    }, 1000);
    return () => clearInterval(t);
  }, [msToNext]);
  const refilled = left !== null && left <= 0;
  useEffect(() => { if (refilled && !onRefilled) router.refresh(); }, [refilled, onRefilled, router]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <EmptyState
        titleAs="h1" buru={refilled ? "surprise" : "sleep"}
        title={refilled ? "Ya tienes" : "Te has quedado sin"} highlight={refilled ? "una vida" : "vidas"}
        text={refilled ? "Se ha recargado una. Puedes seguir." : (
          <>La próxima llega en <span className="font-semibold text-foreground" aria-live="polite">{left === null ? "unas horas" : formatWait(left)}</span>. Una cada 5 horas, hasta {HEARTS_MAX}.</>
        )}
        primary={refilled && onRefilled
          ? { label: "Seguir con la lección", onClick: onRefilled, icon: <Heart className="size-4 fill-current" aria-hidden /> }
          : { label: "Repasar para ganar una vida", href: "/aprender/repaso", icon: <RotateCcw className="size-4" aria-hidden /> }}
        secondary={{ label: "Volver al camino", href: backHref }}
      >
        <div className="flex justify-center gap-1.5" aria-hidden>
          {Array.from({ length: HEARTS_MAX }, (_, i) => <Heart key={i} className="size-7 text-[var(--color-contour)]" strokeWidth={1.75} />)}
        </div>
      </EmptyState>
      <Paywall feature="unlimitedHearts" variant="compact" text="Vidas ilimitadas: equivócate todo lo que quieras." />
    </div>
  );
}
