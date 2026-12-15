import { cn } from "@/lib/utils";

/**
 * Anillo de Pedidos y dinero (cobrado/debe, antigüedad de la deuda, estados): segmentos con su color y la cifra en el
 * centro. Sin datos, un anillo gris (o el color de `empty`). Entra girando un poco (`.ped-ring`, solo transform/opacity).
 */
export function Ring({ segments, size = 176, stroke = 16, empty, className, children, label }: {
  segments: { value: number; color: string }[]; size?: number; stroke?: number; empty?: string; className?: string; children?: React.ReactNode; label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + Math.max(x.value, 0), 0);
  const gap = segments.filter((s) => s.value > 0).length > 1 ? Math.min(6, c * 0.015) : 0;
  let at = 0;
  return (
    <div className={cn("relative grid shrink-0 place-items-center", className)} style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ped-ring absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={empty ?? "var(--fill-strong)"} strokeWidth={stroke} opacity={empty ? 1 : 0.7} />
        {total > 0 && segments.map((s, i) => {
          if (s.value <= 0) return null;
          const len = (s.value / total) * c;
          const seg = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke} strokeLinecap={gap ? "round" : "butt"}
            strokeDasharray={`${Math.max(len - gap - (gap ? stroke * 0.6 : 0), 0.01)} ${c}`} strokeDashoffset={-(at + gap / 2 + (gap ? stroke * 0.3 : 0))} />;
          at += len;
          return seg;
        })}
      </svg>
      <div className="relative flex flex-col items-center text-center">{children}</div>
    </div>
  );
}
