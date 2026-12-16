import Link from "next/link";
import { ArrowRight, Calculator, HandCoins, Tag } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/landing/chrome";
import { Container, Kicker } from "@/components/landing/ui";
import { cn } from "@/lib/utils";

/** Las calculadoras públicas (índice, enlaces cruzados y pie de las landings). */
export const CALCULATORS = [
  { id: "beneficio", href: "/calculadoras/beneficio", title: "¿Cuánto ganas de verdad por cada venta?", short: "Beneficio por venta", line: "Precio menos coste, envío, comisión del canal, embalaje y anuncios. Y cuántas ventas necesitas al mes.", icon: Calculator },
  { id: "precio", href: "/calculadoras/precio", title: "¿A cuánto vendo?", short: "Precio de venta", line: "Tus costes y el margen que quieres, con la comisión de Vinted, Wallapop, Etsy o Shopify ya dentro.", icon: Tag },
  { id: "precio-colaboracion", href: "/calculadoras/precio-colaboracion", title: "¿Cuánto cobro por una publicación o un UGC?", short: "Precio de una colaboración", line: "Un rango orientativo según seguidores, interacción, red, formato y derechos de uso. Con la cuenta a la vista.", icon: HandCoins },
] as const;
export type CalcId = (typeof CALCULATORS)[number]["id"];

export function CalcCards({ except }: { except?: CalcId }) {
  const list = CALCULATORS.filter((c) => c.id !== except);
  return (
    <ul className={cn("grid gap-4", list.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2")}>
      {list.map((c, i) => (
        <li key={c.id} data-reveal="" style={{ "--i": i } as React.CSSProperties}>
          <Link href={c.href} className="group flex h-full flex-col rounded-2xl border border-border bg-surface p-5 transition-transform duration-[var(--dur-short)] hover:-translate-y-0.5">
            <span className="flex size-11 items-center justify-center rounded-full bg-fill text-accent" aria-hidden><c.icon className="size-5" /></span>
            <span className="mt-4 font-display text-2xl leading-tight">{c.title}</span>
            <span className="mt-2 text-muted">{c.line}</span>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 font-semibold text-accent">Calcular <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Página de una calculadora: título, la calculadora, cómo se calcula, las otras y el cierre. */
export function CalcPage({ id, title, lead, children, how, closing }: { id: CalcId; title: string; lead: string; children: React.ReactNode; how: React.ReactNode; closing: string }) {
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader campaign={`calc-${id}`} />
      <main>
        <Container id="lp-hero" className="pb-8 pt-8 md:pb-10 md:pt-14">
          <Kicker><Link href="/calculadoras" className="hover:underline">Calculadoras gratis</Link></Kicker>
          <h1 className="max-w-[20ch] font-display text-[2.5rem] leading-[1.02] md:text-[3.75rem]">{title}</h1>
          <p className="mt-4 max-w-[52ch] text-lg text-muted md:text-xl">{lead}</p>
        </Container>
        <Container>{children}</Container>
        <Container className="py-14 md:py-20">
          <div className="max-w-[68ch]" data-reveal="">
            <h2 className="font-display text-[2rem] leading-[1.05] md:text-[2.5rem]">Cómo se calcula</h2>
            <div className="calc-how mt-5 flex flex-col gap-4 text-lg text-muted [&_a]:font-medium [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2 [&_strong]:text-foreground">{how}</div>
          </div>
        </Container>
        <Container className="pb-10">
          <h2 className="font-display text-[2rem] leading-[1.05] md:text-[2.5rem]" data-reveal="">Otras calculadoras</h2>
          <div className="mt-6"><CalcCards except={id} /></div>
        </Container>
      </main>
      <SiteFooter line={closing} sub="En BiBuru cada pedido lleva su coste y su comisión: ves lo que ganas de verdad, mes a mes y por canal." campaign={`calc-${id}`} secondary={{ href: "/calculadoras", label: "Más calculadoras" }} />
    </div>
  );
}
