import { EmptyState } from "@/components/empty/empty-state";
import { planNeededFor, type PaidFeature } from "@/lib/billing/plans";
import { formatEUR } from "@/lib/money";

/**
 * Muro de pago común (versión mínima de esta rama). CONTRATO: `<Paywall feature="…" />` en src/components/billing/paywall.tsx.
 * La rama de facturación pone el definitivo con la misma API; al juntar ramas se queda el suyo.
 */
const COPY: Partial<Record<PaidFeature, { title: string; highlight: string; text: string }>> = {
  marketplace: { title: "Apúntate a ofertas de", highlight: "marcas", text: "Ver el tablón es gratis. Para apuntarte a una oferta necesitas el plan" },
  linkInBio: { title: "Activa tu", highlight: "link in bio", text: "Puedes prepararla y verla aquí. Para que se vea en internet necesitas el plan" },
  mediaKit: { title: "Comparte tu", highlight: "media kit", text: "La versión para enviar a marcas o descargar va con el plan" },
};

export function Paywall({ feature, size = "inline", className }: { feature: PaidFeature; size?: "page" | "inline"; className?: string }) {
  const plan = planNeededFor(feature);
  const c = COPY[feature] ?? { title: "Función del plan", highlight: plan.name, text: "Disponible con el plan" };
  return (
    <EmptyState size={size} className={className} buru="surprise" title={c.title} highlight={c.highlight}
      text={<>{c.text} <strong className="text-foreground">{plan.name}</strong> ({formatEUR(plan.monthCents)}/mes) o superior.</>}
      primary={{ label: "Ver planes", href: "/planes" }} />
  );
}
