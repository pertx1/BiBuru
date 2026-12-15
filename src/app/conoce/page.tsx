import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PIECES, SiteFooter, SiteHeader } from "@/components/landing/chrome";
import { landingMetadata } from "@/components/landing/piece-page";
import { Container, CtaRow, Faq, Feature, Kicker, PHONE, Shot } from "@/components/landing/ui";

export const metadata = landingMetadata({
  title: "BiBuru · gana dinero en redes, aunque empieces hoy",
  description: "Tus pedidos, tu contenido y tu dinero en un sitio. Y si empiezas de cero, te guiamos paso a paso.",
  path: "/conoce",
  image: "/conoce/movil-pedidos.webp",
});

const PIECE_SHOTS = {
  empieza: { src: "/conoce/movil-ruta.webp", alt: "La ruta en el móvil: etapas y misiones", title: "Empieza con una ruta.", text: "Haz el test, elige qué montar y sigue misiones pequeñas con sus pasos. Con racha, Buru y tu tarjeta «Mis números» para compartir." },
  vende: { src: "/conoce/movil-deudas.webp", alt: "«Quién me debe»: lo pendiente por cliente", title: "Vende sin perder nada.", text: "Pedidos de todos tus chats en un sitio, quién te debe y recordar el pago en un toque. El stock avisa cuando toca pedir y cada canal descuenta su comisión." },
  crea: { src: "/conoce/movil-redes.webp", alt: "Calendario de contenido con un punto por red", title: "Crea con ritmo.", text: "Calendario con un punto por red, colchón de contenido, programar Instagram y TikTok y ver qué funcionó mejor. Con modo descanso." },
} as const;

const STEPS = [
  { title: "Haz el test", text: "Seis preguntas y te decimos qué negocio de redes te va y por dónde empezar." },
  { title: "Crea tu cuenta gratis", text: "Cuéntanos qué haces y BiBuru se adapta: tu menú, tu Inicio y tu ruta." },
  { title: "Apunta y avanza", text: "Pedidos, publicaciones y gastos en segundos. Cada día suma a tu racha." },
] as const;

const FAQ = [
  { q: "¿Cuánto cuesta?", a: "Es gratis mientras está en pruebas. Si algún día cambia, se avisará antes y podrás descargar todo lo tuyo." },
  { q: "¿Mis datos son míos?", a: "Sí. Cada cuenta solo ve lo suyo (lo comprueba la propia base de datos) y puedes descargarlo todo cuando quieras." },
  { q: "¿Se instala en el móvil?", a: "Sí. Se abre en el navegador y la añades a la pantalla de inicio como una app, con avisos." },
  { q: "¿Y si aún no tengo negocio?", a: "Mejor. Haz el test, elige qué montar y la ruta empieza desde cero. Si al final no montas nada, tareas, notas y calendario te sirven igual." },
  { q: "¿Tengo que conectar Instagram o TikTok?", a: "No. Puedes llevar pedidos y contenido sin conectar nada. Si las conectas, verás seguidores y podrás programar publicaciones." },
] as const;

export default function ConocePage() {
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader />
      <main>
        {/* Portada: la promesa y la acción. */}
        <Container className="grid items-center gap-10 pb-16 pt-10 md:min-h-[calc(100dvh-5rem)] md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-12 md:py-12">
          <div className="min-w-0">
            <Kicker>Para quien vende o crea en redes</Kicker>
            <h1 className="max-w-[13ch] font-display text-[2.75rem] leading-[1] sm:text-[4.25rem]">Gana dinero en redes, aunque empieces hoy.</h1>
            <p className="mt-6 max-w-[36ch] text-xl text-muted">Tus pedidos, tu contenido y tu dinero en un sitio. Y si empiezas de cero, te guiamos paso a paso.</p>
            <CtaRow secondary={{ href: "/test", label: "Haz el test (1 min)" }} />
            <p className="mt-4 text-sm text-muted">Gratis mientras está en pruebas.</p>
          </div>
          <div className="relative min-w-0 md:pb-10">
            <Shot src="/conoce/movil-pedidos.webp" alt="Pedidos en el móvil, con su estado, lo cobrado y lo que te deben" {...PHONE} phone eager className="relative z-10 md:mr-[34%] md:max-w-[18rem]" />
            <Shot src="/conoce/movil-redes-stats.webp" alt="Seguidores de todas tus redes en una cifra" {...PHONE} phone className="absolute bottom-0 right-0 hidden w-[17rem] md:block" />
          </div>
        </Container>

        {/* Tres piezas: una idea por pantalla. */}
        <Container className="pt-8">
          <h2 className="max-w-[18ch] font-display text-[2.5rem] leading-[1.02] md:text-[3.25rem]">Empieza, vende y crea. En una app.</h2>
          {PIECES.map((p, i) => {
            const s = PIECE_SHOTS[p.id];
            return (
              <div key={p.id} className="border-b border-border last:border-b-0">
                <Feature flip={i % 2 === 1} title={s.title} text={s.text} media={<Shot src={s.src} alt={s.alt} {...PHONE} phone />} link={{ href: p.href, label: `Más sobre ${p.name}` }} />
              </div>
            );
          })}
        </Container>

        {/* Cómo funciona */}
        <Container className="py-16 md:py-24">
          <h2 className="max-w-[18ch] font-display text-[2.5rem] leading-[1.02] md:text-[3.25rem]">Cómo funciona.</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-border bg-surface p-6">
                <span className="key-primary flex size-11 items-center justify-center rounded-full font-display text-xl" aria-hidden>{i + 1}</span>
                <h3 className="mt-5 font-display text-2xl leading-tight">{s.title}</h3>
                <p className="mt-2 text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8"><Link href="/test" className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent">Haz el test ahora <ArrowRight className="size-4" aria-hidden /></Link></div>
        </Container>

        {/* Preguntas */}
        <Container className="grid gap-10 py-16 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 md:py-24">
          <h2 id="preguntas" className="scroll-mt-24 font-display text-[2.5rem] leading-[1.02] md:text-[3.25rem]">Preguntas.</h2>
          <Faq items={FAQ} />
        </Container>

      </main>
      <SiteFooter line="Empieza hoy. Lo demás, paso a paso." secondary={{ href: "/test", label: "Haz el test (1 min)" }} />
    </div>
  );
}
