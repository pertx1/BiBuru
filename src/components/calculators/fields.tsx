"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { ShareResult } from "@/components/landing/share-result";
import { CALC_CHANNELS, describeChannel } from "@/lib/calculators/common";
import { signupHref } from "@/lib/funnel/events";
import { cn } from "@/lib/utils";

/** Piezas de las calculadoras públicas (cliente, sin Zod). */

const control = "field-control min-h-12 w-full rounded-xl border border-[var(--color-field)] bg-surface px-3 text-base focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_oklab,var(--color-focus)_30%,transparent)]";

/** Campo numérico con su unidad a la derecha (€, %, seguidores). `invalid` lo marca sin bloquear. */
export function NumField({ id, label, hint, value, onChange, unit, invalid, placeholder, integer }: {
  id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; unit?: string; invalid?: boolean; placeholder?: string; integer?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <div className="relative">
        <input id={id} inputMode={integer ? "numeric" : "decimal"} autoComplete="off" value={value} placeholder={placeholder ?? "0"} aria-invalid={invalid || undefined}
          aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value.slice(0, 14))}
          className={cn(control, "tabular-nums", unit && "pr-12", invalid && "border-[var(--bad)]")} />
        {unit && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted" aria-hidden>{unit}</span>}
      </div>
      {hint && <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

/** Elegir entre opciones en cápsulas (radio). */
export function Chips<T extends string>({ label, value, options, onChange, name }: { label: string; name: string; value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.id} className={cn("press inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[15px] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--color-focus)]",
            value === o.id ? "border-accent bg-accent text-accent-foreground key-primary" : "border-border bg-surface")}>
            <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Canal de venta con su comisión sugerida (la de la app); «Otro» deja escribirla. */
export function ChannelPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const ch = CALC_CHANNELS.find((c) => c.id === value);
  return (
    <div className="flex flex-col gap-2">
      <Chips label="¿Dónde vendes?" name="canal" value={value} options={CALC_CHANNELS.map((c) => ({ id: c.id, label: c.label }))} onChange={onChange} />
      {ch && ch.id !== "otro" && <p className="text-sm text-muted">Comisión: <span className="num">{describeChannel(ch)}</span>. {ch.note}. Orientativa: revísala, que cada plataforma la cambia.</p>}
    </div>
  );
}

/** Mantiene la URL al día con los datos (sin recargar ni ensuciar el historial) para compartir el resultado. */
export function useUrlSync(query: string) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => { history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}`); }, 300);
    return () => clearTimeout(t);
  }, [query]);
}

/** Bajo el resultado: compartir con los datos y llevarlo a BiBuru (CTA con UTM). */
export function ResultActions({ path, shareTitle, shareText, campaign }: { path: string; shareTitle: string; shareText: string; campaign: string }) {
  return (
    <div className="mt-6 flex flex-col gap-3">
      <Link href={signupHref(campaign, "resultado")} className="key-primary press group inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold">
        Llévalo en BiBuru <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </Link>
      <ShareResult path={path} title={shareTitle} text={shareText} className="w-full" />
    </div>
  );
}

/** Fila «concepto … importe» del desglose. */
export function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: "good" | "bad" }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className={cn("min-w-0", strong ? "font-medium" : "text-muted")}>{label}</dt>
      <dd className={cn("num shrink-0", strong && "font-semibold", tone === "good" && "text-good", tone === "bad" && "text-bad")}>{value}</dd>
    </div>
  );
}
