"use client";

import { cn } from "@/lib/utils";

/**
 * Interruptor tipo iOS con muelle (animaciones-a/033, -b/084): la bola cruza con `transform` y el carril se tiñe de azul
 * por debajo (opacity). Zona táctil de 44 px. `label` es el nombre accesible (si no hay texto visible asociado).
 */
export function Switch({ checked, onChange, label, disabled, className }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; className?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={cn("group flex min-h-11 shrink-0 items-center justify-center disabled:opacity-40", className)}>
      <span className="relative h-[31px] w-[51px] overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--muted)_28%,transparent)] shadow-[inset_0_0_0_1px_var(--border)]">
        <span className={cn("key-primary absolute inset-0 rounded-full transition-opacity duration-200", checked ? "opacity-100" : "opacity-0")} aria-hidden />
        <span className={cn("switch-knob absolute left-[2px] top-[2px] size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.18)]", checked && "translate-x-5")} aria-hidden />
      </span>
    </button>
  );
}
