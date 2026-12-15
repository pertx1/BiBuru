"use client";

import { CalendarClock, Check, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

const THRESHOLD = 80;
const MAX = 160;

/**
 * Fila de tarea deslizable (pantallas-a/018, animaciones-a/014 y 016). Como `SwipeRow` de la interfaz común, pero con el
 * aspecto de las maquetas: tarjeta de cristal que sigue al dedo; a la derecha descubre el verde «Hecha» con un check que
 * crece al pasar el umbral; a la izquierda, el azul «Mañana» con el reloj. Al soltar pasado el umbral la tarjeta sale del
 * todo hacia ese lado (`leaving`) y quien la usa la quita o la vuelve a pintar. Solo gestos táctiles claramente horizontales.
 */
export function TaskSwipeRow({ children, onRight, onLeft, rightLabel = "Hecha", rightUndo, leaving, joined, className }: {
  children: React.ReactNode; onRight?: () => void; onLeft?: () => void; rightLabel?: string; rightUndo?: boolean;
  /** Fila dentro de una lista unida (widgets de Inicio): sin tarjeta propia. */
  joined?: boolean;
  /** La fila se va: hacia la derecha (completada), la izquierda (pospuesta o borrada) o se pliega. */
  leaving?: "right" | "left" | null; className?: string;
}) {
  const start = useRef<{ x: number; y: number; horizontal: boolean | null } | null>(null);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const last = useRef(0);
  const progress = Math.min(1, Math.abs(dx) / THRESHOLD);
  const armed = Math.abs(dx) >= THRESHOLD;
  const side = leaving ?? (dx > 0 ? "right" : dx < 0 ? "left" : null);
  const reset = () => { last.current = 0; start.current = null; setDragging(false); setDx(0); };

  return (
    <li className={cn("task-lane relative", (joined || dx !== 0 || leaving) && "overflow-hidden", !joined && (dx !== 0 || leaving) && "rounded-xl", leaving && "task-lane-out", className)}>
      <div aria-hidden className={cn("task-lane-bg absolute inset-0 flex items-center px-5", !joined && "rounded-xl", " font-semibold text-white",
        side === "right" ? (rightUndo ? "task-bg-undo justify-start" : "task-bg-done justify-start") : side === "left" ? "task-bg-later justify-end" : "opacity-0")}>
        {side === "right" && (
          <span className="flex items-center gap-2.5">
            <span className="task-ck flex" style={{ transform: `scale(${leaving ? 1 : 0.6 + progress * (armed ? 0.6 : 0.4)})` }}>
              {rightUndo ? <RotateCcw className="size-6" strokeWidth={2.5} /> : <Check className="size-7" strokeWidth={3} />}
            </span>
            <span className={cn("transition-opacity", progress < 0.4 && !leaving && "opacity-0")}>{rightLabel}</span>
          </span>
        )}
        {side === "left" && (
          <span className="flex items-center gap-2">
            <CalendarClock className="size-5" style={{ transform: `scale(${leaving ? 1 : 0.7 + progress * 0.3})` }} />
            <span className={cn("transition-opacity", progress < 0.4 && !leaving && "opacity-0")}>Mañana</span>
          </span>
        )}
      </div>
      <div
        className={cn("task-card relative flex items-stretch", joined ? "bg-surface" : "rounded-xl border border-border bg-surface", leaving === "right" && "task-out-right", leaving === "left" && "task-out-left")}
        style={!leaving ? { transform: dx ? `translateX(${dx}px)` : undefined, transition: dragging ? "none" : "transform 260ms var(--ob-spring)" } : undefined}
        onTouchStart={(e) => { if (leaving) return; const t = e.touches[0]; start.current = { x: t.clientX, y: t.clientY, horizontal: null }; }}
        onTouchMove={(e) => {
          const s = start.current; if (!s) return;
          const t = e.touches[0], mx = t.clientX - s.x, my = t.clientY - s.y;
          if (s.horizontal === null && (Math.abs(mx) > 10 || Math.abs(my) > 10)) s.horizontal = Math.abs(mx) > Math.abs(my) * 1.5;
          if (!s.horizontal) return;
          // Pasado el umbral la tarjeta se frena (resistencia) para que se note que ya vale.
          const raw = Math.max(onLeft ? -MAX : 0, Math.min(onRight ? MAX : 0, mx));
          const v = Math.abs(raw) > THRESHOLD ? Math.sign(raw) * (THRESHOLD + (Math.abs(raw) - THRESHOLD) * 0.5) : raw;
          last.current = v;
          setDragging(true);
          setDx(v);
        }}
        onTouchEnd={() => { const v = last.current; reset(); if (v >= THRESHOLD) onRight?.(); else if (v <= -THRESHOLD) onLeft?.(); }}
        onTouchCancel={reset}
      >
        {children}
      </div>
    </li>
  );
}
