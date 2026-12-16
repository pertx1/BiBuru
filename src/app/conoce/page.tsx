import Link from "next/link";
import { getLaunch } from "@/lib/launch/server";
import { ArrowRight, Store } from "lucide-react";
import { BeforeAfter } from "@/components/landing/before-after";
import { PieceCards, PIECES, SiteFooter, SiteHeader } from "@/components/landing/chrome";
import { DemoCrea, DemoEmpieza, DemoVende } from "@/components/landing/demos";
import { DemoSwitch } from "@/components/landing/demo-switch";
import { landingMetadata } from "@/components/landing/piece-page";
import { Benefit, CardShot, CARDS, Container, CtaRow, Duo, faqBase, FaqSection, Kicker, PhoneShot, SHOTS } from "@/components/landing/ui";

export const metadata = landingMetadata({
  title: "BiBuru · gana dinero en redes, aunque empieces hoy",
  description: "Tus pedidos, tu contenido y tu dinero en un sitio. Y si empiezas de cero, te guiamos paso a paso.",
  path: "/conoce",
});

/** Un beneficio por pieza, con su prueba (capturas reales con datos de ejemplo). */
const PIECE_BENEFITS = {
  empieza: {
    eyebrow: "Empieza", title: "Sabes qué hacer cada día.", text: "Haz el test, elige qué montar y sigue misiones pequeñas con sus pasos. Con racha, Buru y tu tarjeta «Mis números» para compartir.",
    media: <Duo side="right" front={<PhoneShot shot={SHOTS.ruta} />} back={<PhoneShot shot={SHOTS.mision} />} />,
  },
  vende: {
    eyebrow: "Vende", title: "Sabes quién te debe.", text: "Pedidos de todos tus chats en un sitio y «Recordar pago» en un toque. El stock avisa cuando toca pedir y cada canal descuenta su comisión.",
    media: <Duo front={<PhoneShot shot={SHOTS.deudas} />} back={<PhoneShot shot={SHOTS.pedidos} />} />,
  },
  crea: {
    eyebrow: "Crea", title: "No te quedas sin nada que subir.", text: "Calendario con un punto por red, colchón de contenido, programar Instagram y TikTok y ver qué funcionó mejor. Con modo descanso.",
    media: <div className="relative mx-auto max-w-[26rem]"><PhoneShot shot={SHOTS.redes} className="mx-auto w-[76%] sm:w-[68%]" /><CardShot shot={CARDS.colchon} className="absolute -bottom-8 -right-1 hidden w-[52%] rotate-3 sm:block" /></div>,
  },
} as const;

const STEPS = [
  { title: "Haz el test", text: "Seis preguntas y te decimos qué negocio de redes te va y por dónde empezar." },
  { title: "Crea tu cuenta gratis", text: "Cuéntanos qué haces y BiBuru se adapta: tu menú, tu Inicio y tu ruta." },
  { title: "Apunta y avanza", text: "Pedidos, publicaciones y gastos en segundos. Cada día suma a tu racha." },
] as const;

/** Se regenera cada 5 min: la fase del lanzamiento (precios, cuenta atrás). */
export const revalidate = 300;

export default async function ConocePage() {
  const { phase } = await getLaunch();
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader />
      <main>
        {/* Portada: la promesa, la acción y las tres piezas en marcha (rotan solas). */}
        <Container id="lp-hero" className="grid items-center gap-10 pb-14 pt-8 md:min-h-[calc(100dvh-5rem)] md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-12 md:py-12">
          <div className="min-w-0">
            <Kicker>Para quien vende o crea en redes</Kicker>
            <h1 className="max-w-[13ch] font-display text-[2.75rem] leading-[1] sm:text-[4.25rem]">Gana dinero en redes, aunque empieces hoy.</h1>
            <p className="mt-5 max-w-[36ch] text-xl text-muted">Tus pedidos, tu contenido y tu dinero en un sitio. Y si empiezas de cero, te guiamos paso a paso.</p>
            <CtaRow secondary={{ href: "/test", label: "Haz el test (1 min)" }} />
          </div>
          <div className="min-w-0">
            <DemoSwitch tabs={[
              { id: "empieza", label: "Empieza", panel: <DemoEmpieza /> },
              { id: "vende", label: "Vende", panel: <DemoVende /> },
              { id: "crea", label: "Crea", panel: <DemoCrea /> },
            ]} />
            <p className="mt-4 text-center text-sm text-muted">Así se ve. Datos de ejemplo.</p>
          </div>
        </Container>

        <Container><BeforeAfter title="Deja el lío de chats, Excel y notas." /></Container>

        {/* Un beneficio por pieza. */}
        <Container>
          {PIECES.map((p, i) => {
            const b = PIECE_BENEFITS[p.id];
            return <Benefit key={p.id} flip={i % 2 === 1} eyebrow={b.eyebrow} title={b.title} text={b.text} media={b.media} link={{ href: p.href, label: `Más sobre ${p.name}` }} />;
          })}
        </Container>

        {/* Cómo funciona */}
        <Container className="py-14 md:py-24">
          <h2 className="max-w-[18ch] font-display text-[2.5rem] leading-[1.02] md:text-[3.25rem]" data-reveal="">Empiezas en tres pasos.</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-border bg-surface p-6" data-reveal="" style={{ "--i": i } as React.CSSProperties}>
                <span className="key-primary flex size-11 items-center justify-center rounded-full font-display text-xl" aria-hidden>{i + 1}</span>
                <h3 className="mt-5 font-display text-2xl leading-tight">{s.title}</h3>
                <p className="mt-2 text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8" data-reveal=""><Link href="/test" className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent">Haz el test ahora <ArrowRight className="size-4" aria-hidden /></Link></div>
        </Container>

        <Container className="pb-6">
          <h2 className="max-w-[20ch] font-display text-[2.125rem] leading-[1.04] md:text-[3rem]" data-reveal="">Elige por dónde entrar.</h2>
          <div className="mt-8"><PieceCards /></div>
        </Container>

        {/* Tiendas online: su propia landing. */}
        <Container className="py-10 md:py-16">
          <Link href="/tiendas" className="group flex flex-col gap-5 rounded-[1.75rem] border border-border bg-surface p-6 md:flex-row md:items-center md:justify-between md:p-10" data-reveal="">
            <span className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-fill text-accent" aria-hidden><Store className="size-6" /></span>
              <span className="min-w-0">
                <span className="block font-display text-[1.75rem] leading-tight md:text-[2.25rem]">¿Tienes tienda online?</span>
                <span className="mt-2 block max-w-[48ch] text-lg text-muted">Importa los pedidos de Shopify, júntalos con los de tus redes y mira el beneficio real con comisiones.</span>
              </span>
            </span>
            <span className="inline-flex min-h-11 items-center gap-1 self-start font-semibold text-accent md:self-center">Ver BiBuru para tiendas <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
          </Link>
        </Container>

        <FaqSection items={[...faqBase(phase), { q: "¿Tengo que conectar Instagram o TikTok?", a: "No. Puedes llevar pedidos y contenido sin conectar nada. Si las conectas, verás seguidores y podrás programar publicaciones." }]} />
      </main>
      <SiteFooter line="Empieza hoy. Lo demás, paso a paso." sub="Crea tu cuenta en un minuto. Si no sabes qué montar, el test te lo dice." secondary={{ href: "/test", label: "Haz el test (1 min)" }} />
    </div>
  );
}
