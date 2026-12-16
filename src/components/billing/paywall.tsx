import Link from "next/link";
import { Lock } from "lucide-react";
import { EmptyState } from "@/components/empty/empty-state";
import { UpgradeCta, UpgradeLabel } from "@/components/launch/upgrade-cta";
import { FEATURE_LABELS, FEATURE_PITCH, euros } from "@/lib/billing/pricing";
import { planNeededFor, type PaidFeature } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

/**
 * Muro de pago común: Buru, qué desbloquea, el plan mínimo con su precio y un botón a /planes.
 * - `variant="inline"` (por defecto): tarjeta dentro de una pantalla o una hoja (Buru al lado, compacta).
 * - `variant="page"`: la pantalla entera (sección de pago sin plan).
 * - `size="page" | "inline"`: lo mismo que `variant` (API de las ramas CREAR-1 e IA).
 * - `back`: botón secundario para volver (p. ej. «Volver al camino» en Aprender); sin él, la pantalla entera vuelve a Inicio.
 * - `variant="compact"` (o `compact`): una línea con candado dentro de una tarjeta o lista.
 * `reason` (o `text`): el mensaje amable que devolvió la acción («Has llegado a los 15 pedidos…»). Sin Zod ni datos: vale en servidor y cliente.
 * En modo «Todo incluido» (fase `off`) nadie llega a verlo: las comprobaciones del servidor dejan pasar. En prelanzamiento el botón
 * (`UpgradeCta`) no lleva a pagar: enseña la fecha de lanzamiento y apunta a la lista de espera con precio fundador.
 */
export function Paywall({ feature, variant: variantProp, size, compact, reason, text: textProp, title, className, back }: {
  feature: PaidFeature; variant?: "inline" | "page" | "compact"; size?: "page" | "inline"; compact?: boolean; reason?: string; text?: string; title?: string; className?: string;
  back?: { label: string; href: string };
}) {
  const variant = variantProp ?? size ?? "inline";
  const plan = planNeededFor(feature);
  const href = `/planes?f=${feature}`;
  const price = `Desde ${euros(plan.monthCents)} al mes`;
  const text = reason ?? textProp ?? FEATURE_PITCH[feature] ?? `${FEATURE_LABELS[feature]} viene con el plan ${plan.name}.`;
  if (compact || variant === "compact") {
    return (
      <Link href={href} className={cn("flex min-h-11 items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 text-sm", className)}>
        <Lock className="size-4 shrink-0 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden />
        <span className="min-w-0 flex-1">{text}</span>
        <span className="shrink-0 font-semibold text-[var(--accent-text)]"><UpgradeLabel planName={plan.name} /></span>
      </Link>
    );
  }
  if (variant === "page") {
    return (
      <EmptyState
        className={className} buru="surprise" titleAs="h1"
        title={title ?? FEATURE_LABELS[feature]} highlight={`con ${plan.name}`}
        text={<>{text} <span className="mt-2 block font-semibold text-foreground">{price}</span></>}
      >
        <div className="flex justify-center"><UpgradeCta page href={href} back={back ?? { label: "Volver a Inicio", href: "/" }} /></div>
      </EmptyState>
    );
  }
  return (
    <div className={cn("rounded-[22px] border border-border bg-surface p-4", className)} role="note">
      <EmptyState size="inline" side buru="surprise" titleAs="h3" title={title ?? FEATURE_LABELS[feature]} highlight={`con ${plan.name}`} text={text} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pl-0 sm:pl-20">
        <span className="text-sm font-semibold">{price}</span>
        <UpgradeCta href={href} back={back} />
      </div>
    </div>
  );
}
