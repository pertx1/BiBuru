import "./learn.css";
import Link from "next/link";
import { Heart } from "lucide-react";
import { formatWait, type HeartsInfo } from "@/lib/learn/engine";
import { cn } from "@/lib/utils";

/**
 * Vidas: corazón + número (∞ con un plan de pago, el dueño o la facturación apagada). Sin hooks: vale en servidor y cliente.
 * `lost` cambia en cada fallo y relanza la animación (late, tiembla y sale «−1»; solo transform/opacity).
 * `href`: en el camino, con 0 vidas, lleva al repaso para ganar una.
 */
export function HeartsBadge({ hearts, lost = 0, href, showWait, className }: { hearts: HeartsInfo; lost?: number; href?: string; showWait?: boolean; className?: string }) {
  const empty = !hearts.unlimited && hearts.hearts === 0;
  const label = hearts.unlimited ? "Vidas ilimitadas" : `${hearts.hearts} ${hearts.hearts === 1 ? "vida" : "vidas"} de ${hearts.max}`;
  const body = (
    <>
      <span className="relative inline-flex">
        <Heart key={lost} className={cn("size-5 fill-current text-[var(--bad)]", lost > 0 && "ln-heart-lose", empty && "opacity-40")} strokeWidth={1.75} aria-hidden />
        {lost > 0 && <span key={`m${lost}`} className="ln-heart-minus num absolute -top-3 left-1/2 text-xs font-bold text-[var(--bad)]" aria-hidden>−1</span>}
      </span>
      <span className="num" aria-hidden>{hearts.unlimited ? "∞" : hearts.hearts}</span>
      {showWait && empty && hearts.msToNext !== null && <span className="font-normal text-muted">· otra en {formatWait(hearts.msToNext)}</span>}
      <span className="sr-only">{label}</span>
    </>
  );
  const cls = cn("inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-sm font-semibold", className);
  return href ? <Link href={href} className={cls}>{body}</Link> : <span className={cls} role="status" aria-live="polite">{body}</span>;
}
