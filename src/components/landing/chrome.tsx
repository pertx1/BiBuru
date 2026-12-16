/* eslint-disable @next/next/no-img-element -- marca estática */
import Link from "next/link";
import { ArrowRight, Megaphone, Route, ShoppingBag, Sparkles } from "lucide-react";
import { Buru } from "@/components/brand/buru";
import { cn } from "@/lib/utils";
import { LandingMotion } from "./motion";
import { StickyCta } from "./sticky-cta";
import { FunnelTracker } from "./funnel";
import { LaunchStrip } from "@/components/launch/public-strip";
import { Container, CtaRow, ctaPrimary, signupHref } from "./ui";

/** Las tres piezas del enfoque «Gana dinero en redes, aunque empieces hoy». */
export const PIECES = [
  { id: "empieza", name: "Empieza", href: "/empieza", line: "Una ruta de misiones paso a paso, aunque partas de cero.", icon: Route },
  { id: "vende", name: "Vende", href: "/vende", line: "Pedidos de todos tus chats en un sitio, cobros y stock.", icon: ShoppingBag },
  { id: "crea", name: "Crea", href: "/crea", line: "Calendario de contenido, programar y ver qué funcionó.", icon: Megaphone },
] as const;
export type PieceId = (typeof PIECES)[number]["id"];

export function SiteHeader({ current, campaign, strip = true }: { current?: PieceId | "test"; campaign?: string; strip?: boolean }) {
  const link = "hidden min-h-11 items-center rounded-full px-3 text-muted hover:text-foreground md:inline-flex";
  return (
    <>
    {/* Prelanzamiento: cuenta atrás y «Apúntate» (no pinta nada fuera de esa fase). */}
    {strip && <LaunchStrip />}
    <header className="sticky top-0 z-20 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="glass mx-auto flex h-14 max-w-[1120px] items-center justify-between gap-2 rounded-full pl-4 pr-2">
        <Link href="/conoce" className="flex min-h-11 items-center gap-2" aria-label="BiBuru, portada">
          <img src="/brand/buru-128.webp" alt="" width={32} height={32} className="size-8" />
          <span className="font-display text-xl lowercase">biburu</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm font-medium" aria-label="Principal">
          {PIECES.map((p) => (
            <Link key={p.id} href={p.href} aria-current={current === p.id ? "page" : undefined} className={cn(link, current === p.id && "text-foreground")}>{p.name}</Link>
          ))}
          <Link href="/test" aria-current={current === "test" ? "page" : undefined} className={cn(link, current === "test" && "text-foreground")}>Test</Link>
          <Link href="/precios" className={link}>Precios</Link>
          <Link href="/login" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 text-muted hover:text-foreground">Entrar</Link>
          <Link href={signupHref(campaign ?? current ?? "conoce", "cabecera")} className={cn(ctaPrimary, "min-h-11 whitespace-nowrap px-4 text-sm md:min-h-11 md:text-sm")}>Crear cuenta</Link>
        </nav>
      </div>
    </header>
    </>
  );
}

/** Tarjetas de las piezas. En la landing de una pieza, solo las otras dos («También…»), más el test. */
export function PieceCards({ current, withTest }: { current?: PieceId; withTest?: boolean }) {
  const list = PIECES.filter((p) => p.id !== current);
  const card = "group flex h-full flex-col rounded-2xl border border-border bg-surface p-5 transition-transform duration-[var(--dur-short)] hover:-translate-y-0.5";
  return (
    <ul className={cn("grid gap-4", list.length + (withTest ? 1 : 0) === 3 ? "md:grid-cols-3" : "sm:grid-cols-2")}>
      {list.map((p, i) => (
        <li key={p.id} data-reveal="" style={{ "--i": i } as React.CSSProperties}>
          <Link href={p.href} className={card}>
            <span className="flex size-11 items-center justify-center rounded-full bg-fill text-accent" aria-hidden><p.icon className="size-5" /></span>
            <span className="mt-4 font-display text-2xl">{p.name}</span>
            <span className="mt-1 text-muted">{p.line}</span>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-base font-semibold text-accent">Más sobre {p.name} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
          </Link>
        </li>
      ))}
      {withTest && (
        <li data-reveal="" style={{ "--i": list.length } as React.CSSProperties}>
          <Link href="/test" className={card}>
            <span className="flex size-11 items-center justify-center rounded-full bg-fill text-accent" aria-hidden><Sparkles className="size-5" /></span>
            <span className="mt-4 font-display text-2xl">¿No sabes por dónde empezar?</span>
            <span className="mt-1 text-muted">Seis preguntas y te decimos qué negocio de redes te va.</span>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-base font-semibold text-accent">Haz el test (1 min) <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
          </Link>
        </li>
      )}
    </ul>
  );
}

/**
 * Cierre común: el CTA final grande (en una tarjeta azul con Buru), los enlaces y la vida de la página (aparición al hacer
 * scroll y el botón fijo del móvil). `pb-24` en el móvil: el botón fijo nunca tapa el pie.
 */
export function SiteFooter({ line, sub, secondary, campaign = "conoce", sticky = true }: { line: string; sub?: string; secondary?: { href: string; label: string }; campaign?: string; sticky?: boolean }) {
  const small = "inline-flex min-h-11 items-center rounded-full px-2 hover:text-foreground";
  return (
    <footer className="pb-safe">
      <Container className="pb-24 pt-10 md:pb-10 md:pt-16">
        <section id="lp-final" className="relative overflow-hidden rounded-[2rem] border border-border bg-surface px-6 py-12 md:px-14 md:py-16" data-reveal="zoom">
          <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <h2 className="max-w-[16ch] font-display text-[2.5rem] leading-[1.02] md:text-[4rem]">{line}</h2>
              {sub && <p className="mt-4 max-w-[40ch] text-lg text-muted">{sub}</p>}
              <CtaRow secondary={secondary} campaign={campaign} place="cierre" />
            </div>
            <div className="hidden justify-center md:flex"><Buru size={200} mood="breathe" /></div>
          </div>
        </section>
        <div className="mt-12 flex flex-col gap-2 border-t border-border pt-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <nav className="-ml-2 flex flex-wrap" aria-label="Secciones">
            <Link href="/conoce" className={small}>biburu</Link>
            {PIECES.map((p) => <Link key={p.id} href={p.href} className={small}>{p.name}</Link>)}
            <Link href="/test" className={small}>Haz el test</Link>
            <Link href="/precios" className={small}>Precios</Link>
            <Link href="/tiendas" className={small}>Tiendas online</Link>
            <Link href="/calculadoras" className={small}>Calculadoras</Link>
            <Link href="/centros" className={small}>Centros educativos</Link>
          </nav>
          <nav className="-ml-2 flex flex-wrap" aria-label="Legal">
            <Link href="/login" className={small}>Entrar</Link>
            <Link href="/privacidad" className={small}>Privacidad</Link>
            <Link href="/terminos" className={small}>Términos</Link>
          </nav>
        </div>
      </Container>
      {sticky && <StickyCta href={signupHref(campaign, "fijo")} label="Crear cuenta gratis" />}
      <LandingMotion />
      <FunnelTracker />
    </footer>
  );
}
