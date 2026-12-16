/* eslint-disable @next/next/no-img-element -- capturas estáticas en /public/conoce (sin optimizador de imágenes: no gasta cupo de Vercel) */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { signupHref } from "@/lib/funnel/events";
import { cn } from "@/lib/utils";
import { FOUNDER, PAID_TRIAL_DAYS } from "@/lib/billing/plans";
import type { Phase } from "@/lib/launch/phase";
import { getLaunch } from "@/lib/launch/server";
import "./landing.css";

/** Piezas comunes de las landings públicas (/conoce, /empieza, /vende, /crea, /test). Solo servidor salvo lo que diga. */

export const SIGNUP_HREF = "/login?modo=crear";
export { signupHref };
/** Lo que quita fricción bajo el botón. Verdad hoy: gratis mientras está en pruebas, sin datos de pago, correo + contraseña. */
export const MICROLINE = "Gratis mientras está en pruebas · sin\u00a0tarjeta · en\u00a01\u00a0minuto";
/** Con pagos (Stripe encendido): el plan Gratis sigue sin tarjeta; los de pago, con prueba. Ver `microline()`. */
export const MICROLINE_LIVE = `Plan Gratis sin\u00a0tarjeta · planes de pago con ${PAID_TRIAL_DAYS}\u00a0días\u00a0gratis`;
/** En prelanzamiento: los planes ya existen (Gratis para siempre), los de pago llegan con el lanzamiento. */
export const MICROLINE_PRELAUNCH = "Plan Gratis para siempre · sin\u00a0tarjeta · en\u00a01\u00a0minuto";
/** Microlínea según la fase de la facturación (`getLaunch().phase`, la elige el dueño en /lanzamiento). */
export function microline(phase: Phase): string {
  return phase === "live" ? MICROLINE_LIVE : phase === "prelaunch" ? MICROLINE_PRELAUNCH : MICROLINE;
}
export const ctaPrimary = cn(buttonVariants({ variant: "primary" }), "min-h-12 px-6 text-base md:min-h-12 md:text-base");
export const ctaSecondary = cn(buttonVariants({ variant: "secondary" }), "min-h-12 px-6 text-base md:min-h-12 md:text-base");

export function Container({ className, children, id }: { className?: string; children: React.ReactNode; id?: string }) {
  return <div id={id} className={cn("mx-auto w-full max-w-[1120px] px-4 sm:px-6", className)}>{children}</div>;
}

/** Etiqueta pequeña sobre un título (minúscula normal, nunca en mayúsculas). */
export function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 inline-flex min-h-8 items-center gap-2 rounded-full border border-border bg-surface px-3 text-sm font-medium text-accent">{children}</p>;
}

/** Captura real (webp con ancho y alto). Perezosa salvo en el hero. */
export function Shot({ src, alt, w, h, eager, className }: { src: string; alt: string; w: number; h: number; eager?: boolean; className?: string }) {
  return (
    <img src={src} alt={alt} width={w} height={h} decoding="async"
      {...(eager ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
      className={cn("block h-auto w-full", className)} />
  );
}

/** Marco de móvil hecho con CSS: borde redondeado y sombra, sin barra de estado ni botones dibujados. */
export function Phone({ children, className, label }: { children: React.ReactNode; className?: string; label?: string }) {
  return (
    <div className={cn("lp-phone w-full max-w-[18.5rem]", className)} role={label ? "img" : undefined} aria-label={label}>
      <div className="lp-phone-screen">{children}</div>
    </div>
  );
}

/** Capturas de móvil recortadas (390 × 760 a 2x). */
export const SHOTS = {
  pedidos: { src: "/conoce/movil-pedidos.webp", w: 780, h: 1520, alt: "Pedidos en el móvil: cuántos hay, lo que te deben y la lista de hoy con su estado" },
  deudas: { src: "/conoce/movil-deudas.webp", w: 780, h: 1520, alt: "«¿Quién me debe?»: lo pendiente por antigüedad y por persona, con «Recordar pago»" },
  stock: { src: "/conoce/movil-stock.webp", w: 780, h: 1520, alt: "Stock con «Pedir ya»: lo que se ha acabado o está bajo mínimo" },
  redes: { src: "/conoce/movil-redes.webp", w: 780, h: 1520, alt: "Calendario de contenido con un punto por red y el colchón de los próximos días" },
  ruta: { src: "/conoce/movil-ruta.webp", w: 780, h: 1520, alt: "Tu ruta: progreso, siguiente misión y etapas hechas" },
  mision: { src: "/conoce/movil-mision.webp", w: 780, h: 1520, alt: "Una misión con su explicación y sus pasos" },
  stats: { src: "/conoce/movil-redes-stats.webp", w: 780, h: 900, alt: "Seguidores de todas tus redes en una cifra y su evolución" },
} as const;
/** Tarjetas recortadas de la app (sin marco de móvil). */
export const CARDS = {
  racha: { src: "/conoce/tarjeta-racha.webp", w: 772, h: 842, alt: "La racha: días seguidos, la semana marcada y el congelador" },
  colchon: { src: "/conoce/tarjeta-colchon.webp", w: 772, h: 780, alt: "Colchón de contenido: días cubiertos, huecos y «Crear para el…»" },
  canales: { src: "/conoce/tarjeta-canales.webp", w: 772, h: 1242, alt: "«¿Dónde ganas más?»: ventas, coste y comisión de cada canal" },
  numeros: { src: "/conoce/tarjeta-mis-numeros.webp", w: 1080, h: 1350, alt: "Ejemplo de la tarjeta «Mis números» con datos inventados" },
} as const;
type ShotData = { src: string; w: number; h: number; alt: string };

export function PhoneShot({ shot, eager, className }: { shot: ShotData; eager?: boolean; className?: string }) {
  return <Phone className={className}><Shot src={shot.src} alt={shot.alt} w={shot.w} h={shot.h} eager={eager} /></Phone>;
}

export function CardShot({ shot, className }: { shot: ShotData; className?: string }) {
  return <Shot src={shot.src} alt={shot.alt} w={shot.w} h={shot.h} className={cn("lp-card-shot", className)} />;
}

/** Dos capturas que se solapan en profundidad: una delante, otra detrás girada (la de detrás solo en pantallas anchas). */
export function Duo({ front, back, side = "left" }: { front: React.ReactNode; back: React.ReactNode; side?: "left" | "right" }) {
  return (
    <div className="lp-stack mx-auto flex w-full max-w-[26rem] justify-center">
      <div className={cn("absolute top-6 hidden w-[62%] opacity-95 sm:block", side === "left" ? "left-0 lp-back" : "right-0 lp-back-r")} aria-hidden>{back}</div>
      <div className={cn("relative z-10 w-[76%] sm:w-[68%]", side === "left" ? "sm:ml-auto" : "sm:mr-auto")}>{front}</div>
    </div>
  );
}

/** Bloque de beneficio (no de función): titular con lo que ganas, una frase, puntos y su prueba visual. */
export function Benefit({ eyebrow, title, text, points, media, flip, link }: {
  eyebrow?: string; title: string; text: string; points?: readonly string[]; media: React.ReactNode; flip?: boolean; link?: { href: string; label: string };
}) {
  return (
    <section className="grid items-center gap-10 py-14 md:grid-cols-2 md:gap-16 md:py-24">
      <div className={cn("min-w-0", flip && "md:order-2")} data-reveal="">
        {eyebrow && <p className="mb-3 text-base font-medium text-accent">{eyebrow}</p>}
        <h2 className="font-display text-[2.125rem] leading-[1.04] md:text-[3rem]">{title}</h2>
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
      <div className={cn("min-w-0", flip && "md:order-1")} data-reveal={flip ? "left" : "right"}>{media}</div>
    </section>
  );
}

/** Lo que no necesita captura: una tarjeta con icono, título y una frase. */
export function MiniCards({ items }: { items: { icon: React.ReactNode; title: string; text: string }[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {items.map((i, n) => (
        <li key={i.title} className="rounded-2xl border border-border bg-surface p-5" data-reveal="" style={{ "--i": n } as React.CSSProperties}>
          <span className="flex size-11 items-center justify-center rounded-full bg-fill text-accent [&_svg]:size-5" aria-hidden>{i.icon}</span>
          <h3 className="mt-4 font-display text-xl leading-tight">{i.title}</h3>
          <p className="mt-2 text-muted">{i.text}</p>
        </li>
      ))}
    </ul>
  );
}

/**
 * Objeciones de siempre. Cada respuesta sale de lo que hay: gratis en pruebas y sin datos de pago, exportar y borrar la cuenta en Ajustes
 * (/api/export, deleteAccount), sin venta de datos (privacidad), PWA con avisos, ruta desde cero, edad opcional en la bienvenida.
 * Menores: las condiciones de uso no fijan edad; no se promete nada más.
 */
export const FAQ_BASE = [
  { q: "¿Cuánto cuesta?", a: "Nada: es gratis mientras está en pruebas y no te pide tarjeta ni datos de pago para crear la cuenta." },
  { q: "¿Mis datos son míos?", a: "Sí. Cada cuenta solo ve lo suyo (lo comprueba la propia base de datos), no se venden ni se usan para publicidad, y desde Ajustes puedes exportarlos o borrar tu cuenta." },
  { q: "¿Sirve si aún no tengo negocio?", a: "Sí, está pensada también para eso. Haz el test, elige qué montar y la ruta empieza desde cero, con misiones pequeñas." },
  { q: "¿Hay que instalar algo?", a: "No hace falta: se abre en el navegador. Si quieres, la añades a la pantalla de inicio del móvil como una app y te llegan avisos." },
  { q: "¿Puedo usarla si soy menor?", a: "Las condiciones de uso no ponen una edad mínima y al empezar la edad es opcional. Si eres menor, cuéntaselo a tu familia antes de vender o cobrar: Instagram, TikTok, Vinted o Wallapop tienen sus propias normas de edad." },
] as const;

/** «¿Cuánto cuesta?» cuando ya se cobra: plan Gratis sin tarjeta y la prueba con tarjeta de los de pago, sin letra pequeña. */
const COST_LIVE = {
  q: "¿Cuánto cuesta?",
  a: `El plan Gratis no cuesta nada ni pide tarjeta. Si eliges Básico, Pro o Max, empiezas con ${PAID_TRIAL_DAYS} días gratis: pones la tarjeta, no se cobra nada hasta que acaban y, si cancelas antes, no pagas nada. Te avisamos 2 días antes del primer cobro. Los precios están en /precios.`,
};

/** «¿Cuánto cuesta?» en prelanzamiento: Gratis para siempre; los de pago llegan con el lanzamiento (lista = precio fundador). */
const COST_PRELAUNCH = {
  q: "¿Cuánto cuesta?",
  a: `El plan Gratis no cuesta nada, no pide tarjeta y es para siempre. Los planes de pago (Básico, Pro y Max) llegan con el lanzamiento: si te apuntas a la lista de espera, tienes prioridad para el precio fundador (−${FOUNDER.percentOff} % el primer año con pago anual). Los precios están en /precios.`,
};

/** Preguntas comunes según la fase: lanzado (prueba con tarjeta), prelanzamiento (lista de espera) o «Todo incluido» (gratis en pruebas). */
export function faqBase(phase: Phase = "prelaunch"): readonly { q: string; a: string }[] {
  if (phase === "live") return [COST_LIVE, ...FAQ_BASE.slice(1)];
  if (phase === "prelaunch") return [COST_PRELAUNCH, ...FAQ_BASE.slice(1)];
  return FAQ_BASE;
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

/** Preguntas: título a un lado y la lista al otro. */
export function FaqSection({ items }: { items: readonly { q: string; a: string }[] }) {
  return (
    <Container className="grid gap-10 py-16 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 md:py-24">
      <div data-reveal="">
        <h2 id="preguntas" className="scroll-mt-24 font-display text-[2.5rem] leading-[1.02] md:text-[3.25rem]">Lo que te estarás preguntando.</h2>
        <p className="mt-4 max-w-[32ch] text-lg text-muted">Respuestas cortas y sin letra pequeña.</p>
      </div>
      <Faq items={items} />
    </Container>
  );
}

/** Acción principal + secundaria y, debajo, la microlínea que quita fricción. */
export async function CtaRow({ secondary, micro = true, className, campaign = "conoce", place = "hero", label = "Crear cuenta gratis" }: {
  secondary?: { href: string; label: string }; micro?: boolean; className?: string;
  /** UTM: de qué landing (utm_campaign) y de qué botón (utm_content). */
  campaign?: string; place?: string; label?: string;
}) {
  const { phase } = await getLaunch();
  return (
    <div className={cn("mt-8", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Link href={signupHref(campaign, place)} className={cn(ctaPrimary, "group")}>{label} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></Link>
        {secondary && <Link href={secondary.href} className={ctaSecondary}>{secondary.label}</Link>}
      </div>
      {micro && <p className="mt-3 text-base text-muted">{microline(phase)}</p>}
    </div>
  );
}
