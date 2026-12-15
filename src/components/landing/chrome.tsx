/* eslint-disable @next/next/no-img-element -- marca estática */
import Link from "next/link";
import { ArrowRight, Megaphone, Route, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";
import { Container, CtaRow, ctaPrimary, SIGNUP_HREF } from "./ui";

/** Las tres piezas del enfoque «Gana dinero en redes, aunque empieces hoy». */
export const PIECES = [
  { id: "empieza", name: "Empieza", href: "/empieza", line: "Una ruta de misiones paso a paso, aunque partas de cero.", icon: Route },
  { id: "vende", name: "Vende", href: "/vende", line: "Pedidos de todos tus chats en un sitio, cobros y stock.", icon: ShoppingBag },
  { id: "crea", name: "Crea", href: "/crea", line: "Calendario de contenido, programar y ver qué funcionó.", icon: Megaphone },
] as const;
export type PieceId = (typeof PIECES)[number]["id"];

export function SiteHeader({ current }: { current?: PieceId | "test" }) {
  const link = "hidden min-h-11 items-center rounded-full px-3 text-muted hover:text-foreground md:inline-flex";
  return (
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
          <Link href="/login" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 text-muted hover:text-foreground">Entrar</Link>
          <Link href={SIGNUP_HREF} className={cn(ctaPrimary, "min-h-11 whitespace-nowrap px-4 text-sm md:min-h-11 md:text-sm")}>Crear cuenta</Link>
        </nav>
      </div>
    </header>
  );
}

/** Tarjetas de las piezas. En la landing de una pieza, solo las otras dos («También…»). */
export function PieceCards({ current }: { current?: PieceId }) {
  const list = PIECES.filter((p) => p.id !== current);
  return (
    <ul className={cn("grid gap-4", list.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2")}>
      {list.map((p) => (
        <li key={p.id}>
          <Link href={p.href} className="group flex h-full flex-col rounded-2xl border border-border bg-surface p-5 transition-transform duration-[var(--dur-short)] hover:-translate-y-0.5">
            <span className="flex size-11 items-center justify-center rounded-full bg-fill text-accent" aria-hidden><p.icon className="size-5" strokeWidth={1.75} /></span>
            <span className="mt-4 font-display text-2xl">{p.name}</span>
            <span className="mt-1 text-muted">{p.line}</span>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-accent">Más sobre {p.name} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Cierre común: una frase grande, la acción y los enlaces. */
export function SiteFooter({ line, secondary }: { line: string; secondary?: { href: string; label: string } }) {
  const small = "inline-flex min-h-11 items-center rounded-full px-2 hover:text-foreground";
  return (
    <footer className="pb-safe">
      <Container className="pb-10 pt-16 md:pt-24">
        <p className="max-w-[18ch] font-display text-[2.5rem] leading-[1.02] md:text-[4rem]">{line}</p>
        <CtaRow secondary={secondary} />
        <p className="mt-4 text-sm text-muted">Gratis mientras está en pruebas.</p>
        <div className="mt-16 flex flex-col gap-2 border-t border-border pt-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <nav className="-ml-2 flex flex-wrap" aria-label="Secciones">
            <Link href="/conoce" className={small}>biburu</Link>
            {PIECES.map((p) => <Link key={p.id} href={p.href} className={small}>{p.name}</Link>)}
            <Link href="/test" className={small}>Haz el test</Link>
          </nav>
          <nav className="-ml-2 flex flex-wrap" aria-label="Legal">
            <Link href="/login" className={small}>Entrar</Link>
            <Link href="/privacidad" className={small}>Privacidad</Link>
            <Link href="/terminos" className={small}>Términos</Link>
          </nav>
        </div>
      </Container>
    </footer>
  );
}
