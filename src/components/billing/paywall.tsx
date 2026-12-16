import { Lock } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty/empty-state";
import { planNeededFor, type PaidFeature } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

/**
 * Muro de pago común (versión MÍNIMA de las ramas CREAR-1, CREAR-2 e IA; la rama de facturación hace el definitivo en este mismo
 * archivo y con la misma API: `<Paywall feature="…" />`). Sin Zod ni datos: vale en servidor y en cliente.
 * - Por defecto: estado vacío con Buru y un botón a /planes.
 * - `compact`: una línea con candado dentro de una tarjeta o lista.
 * - `back`: botón secundario para volver (p. ej. «Volver al camino» en Aprender).
 */
const COPY: Partial<Record<PaidFeature, { title: string; highlight: string; text: string }>> = {
  collabs: { title: "Más colaboraciones", highlight: "a la vez", text: "Con tu plan puedes llevar una colaboración activa. Sube de plan para seguir todas tus marcas y cobrarlas a tiempo." },
  ideas: { title: "Todas tus", highlight: "ideas", text: "El plan gratis guarda tus 10 ideas más recientes y deja las plantillas de guion bloqueadas. Con Básico, sin límite y con todas las plantillas." },
  attribution: { title: "Qué publicación te", highlight: "vende", text: "Enlaces con código para cada publicación, cuántos clics tienen y cuántos pedidos y euros trajo cada una." },
  aiConnector: { title: "Conecta BiBuru a tu", highlight: "IA", text: "Pídele a Claude o ChatGPT que apunte pedidos, programe publicaciones o te diga quién te debe." },
  aiPasteOrder: { title: "Pega el chat y Buru", highlight: "apunta el pedido", text: "Copia la conversación de WhatsApp o Instagram y el pedido sale relleno para que lo revises." },
  marketplace: { title: "Apúntate a ofertas de", highlight: "marcas", text: "Ver el tablón es gratis. Para apuntarte a una oferta y que la marca vea tu ficha, sube de plan." },
  linkInBio: { title: "Activa tu", highlight: "link in bio", text: "Puedes prepararla y verla aquí. Para que se vea en internet, sube de plan." },
  mediaKit: { title: "Comparte tu", highlight: "media kit", text: "La versión para enviar a marcas o guardar en PDF va con un plan de pago." },
  learn: { title: "Todas las lecciones, con el plan", highlight: "Básico", text: "La primera lección de cada curso es gratis. Con Básico desbloqueas todos los cursos, el repaso y la liga semanal." },
  aiScripts: { title: "Guiones y textos", highlight: "con IA", text: "Buru te escribe el guion o el texto de la publicación a partir de tu idea." },
};

export function Paywall({ feature, compact, text, size = "inline", className, back }: { feature: PaidFeature; compact?: boolean; text?: string; size?: "page" | "inline"; className?: string; back?: { label: string; href: string } }) {
  const plan = planNeededFor(feature);
  const c = COPY[feature] ?? { title: "Función de", highlight: plan.name, text: "Disponible en planes de pago." };
  if (compact) {
    return (
      <Link href="/planes" className={cn("flex min-h-11 items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 text-sm", className)}>
        <Lock className="size-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden />
        <span className="min-w-0 flex-1">{text ?? c.text}</span>
        <span className="shrink-0 font-semibold text-accent">Plan {plan.name}</span>
      </Link>
    );
  }
  return (
    <EmptyState size={size} buru="think" title={c.title} highlight={c.highlight} className={className}
      text={text ?? (feature.startsWith("ai") ? <>{c.text} <span className="font-semibold text-foreground">Incluido en {plan.name}.</span></> : c.text)}
      primary={{ label: `Ver plan ${plan.name}`, href: "/planes" }} secondary={back} />
  );
}
