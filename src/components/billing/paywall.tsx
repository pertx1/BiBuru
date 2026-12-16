import { Lock } from "lucide-react";
import { EmptyState } from "@/components/empty/empty-state";
import { planNeededFor, type PaidFeature } from "@/lib/billing/plans";

/**
 * Muro de pago común (versión mínima de la rama Aprender). La rama de facturación lo sustituye por el definitivo con la
 * misma API: `<Paywall feature="learn" />`. Sin Zod ni datos: vale en servidor y en cliente.
 */
const COPY: Partial<Record<PaidFeature, { title: string; highlight: string; text: string }>> = {
  learn: { title: "Todas las lecciones, con el plan", highlight: "Básico", text: "La primera lección de cada curso es gratis. Con Básico desbloqueas todos los cursos, el repaso y la liga semanal." },
};

export function Paywall({ feature, back }: { feature: PaidFeature; back?: { label: string; href: string } }) {
  const plan = planNeededFor(feature);
  const copy = COPY[feature] ?? { title: "Esto va con el plan", highlight: plan.name, text: `Desbloquéalo con el plan ${plan.name}.` };
  return (
    <EmptyState title={copy.title} highlight={copy.highlight} text={copy.text} buru="think"
      primary={{ label: `Ver el plan ${plan.name}`, href: "/planes", icon: <Lock className="size-4" aria-hidden /> }}
      secondary={back} />
  );
}
