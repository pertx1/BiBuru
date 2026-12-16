import { EmptyState } from "@/components/empty/empty-state";
import { planNeededFor, type PaidFeature } from "@/lib/billing/plans";

/**
 * Muro de pago común (MÍNIMO y provisional de la rama IA): `<Paywall feature="…" />`. La rama de facturación hace el
 * definitivo en este mismo archivo y con la misma API; al juntar ramas se queda el suyo. Sin Zod: vale en cliente y servidor.
 */
const COPY: Partial<Record<PaidFeature, { title: string; highlight: string; text: string }>> = {
  aiConnector: { title: "Conecta BiBuru a tu", highlight: "IA", text: "Pídele a Claude o ChatGPT que apunte pedidos, programe publicaciones o te diga quién te debe." },
  aiPasteOrder: { title: "Pega el chat y Buru", highlight: "apunta el pedido", text: "Copia la conversación de WhatsApp o Instagram y el pedido sale relleno para que lo revises." },
  aiScripts: { title: "Guiones y textos", highlight: "con IA", text: "Buru te escribe el guion o el texto de la publicación a partir de tu idea." },
};

export function Paywall({ feature, size = "inline", className }: { feature: PaidFeature; size?: "page" | "inline"; className?: string }) {
  const plan = planNeededFor(feature);
  const c = COPY[feature] ?? { title: "Esto es del plan", highlight: plan.name, text: "Mejora tu plan para usarlo." };
  return (
    <EmptyState size={size} buru="surprise" title={c.title} highlight={c.highlight} className={className}
      text={<>{c.text} <span className="font-semibold text-foreground">Incluido en {plan.name}.</span></>}
      primary={{ label: `Ver el plan ${plan.name}`, href: "/planes" }} />
  );
}
