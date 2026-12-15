/* eslint-disable @next/next/no-img-element -- capturas estáticas en /public/conoce (sin optimizador de imágenes: no gasta cupo de Vercel) */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Piezas comunes de las landings públicas (/conoce, /empieza, /vende, /crea, /test). Solo servidor salvo lo que diga. */

export const SIGNUP_HREF = "/login?modo=crear";
export const ctaPrimary = cn(buttonVariants({ variant: "primary" }), "min-h-12 px-6 text-base md:min-h-12 md:text-base");
export const ctaSecondary = cn(buttonVariants({ variant: "secondary" }), "min-h-12 px-6 text-base md:min-h-12 md:text-base");

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1120px] px-4 sm:px-6", className)}>{children}</div>;
}

/** Etiqueta pequeña sobre un título (minúscula normal, nunca en mayúsculas). */
export function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 inline-flex min-h-8 items-center rounded-full border border-border bg-surface px-3 text-sm font-medium text-accent">{children}</p>;
}

/** Captura real. `phone`: marco redondeado y ancho máximo de móvil. */
export function Shot({ src, alt, w, h, phone, eager, className }: { src: string; alt: string; w: number; h: number; phone?: boolean; eager?: boolean; className?: string }) {
  return (
    <img
      src={src} alt={alt} width={w} height={h} decoding="async"
      {...(eager ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
      className={cn(
        "block h-auto w-full bg-surface shadow-[var(--shadow-lift)]",
        phone ? "mx-auto max-w-[17.5rem] rounded-[2rem] border-[5px] border-white/80 dark:border-white/15" : "rounded-2xl",
        className,
      )}
    />
  );
}

export const PHONE = { w: 780, h: 1688 } as const;
export const DESKTOP = { w: 1600, h: 1260 } as const;

/** Fila de una función: texto a un lado y captura al otro (en móvil, la captura debajo). */
export function Feature({ title, text, points, media, flip, link }: { title: string; text: string; points?: string[]; media: React.ReactNode; flip?: boolean; link?: { href: string; label: string } }) {
  return (
    <section className="grid items-center gap-8 py-12 md:grid-cols-2 md:gap-16 md:py-20">
      <div className={cn("min-w-0", flip && "md:order-2")}>
        <h2 className="font-display text-[2rem] leading-[1.05] md:text-[2.75rem]">{title}</h2>
        <p className="mt-4 max-w-[42ch] text-lg text-muted">{text}</p>
        {points && (
          <ul className="mt-6 flex flex-col gap-3">
            {points.map((p) => (
              <li key={p} className="flex gap-3 text-[17px]"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />{p}</li>
            ))}
          </ul>
        )}
        {link && <Link href={link.href} className="mt-6 inline-flex min-h-11 items-center gap-1 font-semibold text-accent">{link.label} <ArrowRight className="size-4" aria-hidden /></Link>}
      </div>
      <div className={cn("min-w-0", flip && "md:order-1")}>{media}</div>
    </section>
  );
}

/** Lo que no necesita captura: una tarjeta con icono, título y una frase. */
export function MiniCards({ items }: { items: { icon: React.ReactNode; title: string; text: string }[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {items.map((i) => (
        <li key={i.title} className="rounded-2xl border border-border bg-surface p-5">
          <span className="flex size-11 items-center justify-center rounded-full bg-fill text-accent [&_svg]:size-5" aria-hidden>{i.icon}</span>
          <h3 className="mt-4 font-display text-xl leading-tight">{i.title}</h3>
          <p className="mt-2 text-muted">{i.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function Faq({ items }: { items: readonly { q: string; a: string }[] }) {
  return (
    <div className="ruled">
      {items.map(({ q, a }) => (
        <details key={q} className="group py-2 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-md text-lg font-medium">
            {q}<span className="text-2xl leading-none text-muted transition-transform duration-[var(--dur-short)] group-open:rotate-45" aria-hidden>+</span>
          </summary>
          <p className="pb-4 pr-8 text-muted">{a}</p>
        </details>
      ))}
    </div>
  );
}

export function CtaRow({ secondary }: { secondary?: { href: string; label: string } }) {
  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <Link href={SIGNUP_HREF} className={ctaPrimary}>Crear cuenta gratis</Link>
      {secondary && <Link href={secondary.href} className={ctaSecondary}>{secondary.label}</Link>}
    </div>
  );
}
