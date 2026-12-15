import { cn } from "@/lib/utils";

/**
 * Anillo de progreso (pantallas-a/006 y 003; animaciones-b/099): pista tenue y arco que entra girando (solo transform).
 * `pct` de 0 a 100; el contenido va en el centro. `tone`: color del arco (por defecto, degradado cielo → BiBuru).
 */
export function ProgressRing({ pct, size = 160, stroke = 12, tone, label, className, children }: {
  pct: number; size?: number; stroke?: number; tone?: string; label: string; className?: string; children?: React.ReactNode;
}) {
  const p = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const id = `ring-${Math.round(p * 10)}-${size}`;
  return (
    <div className={cn("relative grid shrink-0 place-items-center", className)} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-accent-2)" /><stop offset="1" stopColor="var(--color-accent)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="color-mix(in oklab, var(--color-accent) 14%, transparent)" strokeWidth={stroke} />
        {p > 0 && (
          <g className="anim-ring">
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone ?? `url(#${id})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} />
          </g>
        )}
      </svg>
      <div className="relative flex flex-col items-center text-center">{children}</div>
    </div>
  );
}
