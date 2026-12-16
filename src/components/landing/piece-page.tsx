import type { Metadata } from "next";
import { PieceCards, SiteFooter, SiteHeader, type PieceId } from "./chrome";
import { Container, CtaRow, FaqSection, Kicker } from "./ui";

/**
 * Metadata común de una landing pública (es_ES). La imagen para compartir la pone el `opengraph-image.jpg` de cada ruta
 * (sale de scripts/demo/og-images.mjs); X usa la misma.
 */
export function landingMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "BiBuru", locale: "es_ES", type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** Portada de una landing: texto a la izquierda (titular corto, una frase, CTA + microlínea) y la mini interfaz animada. */
export function Hero({ kicker, title, lead, media, campaign, secondary = { href: "/test", label: "Haz el test (1 min)" } }: {
  kicker: React.ReactNode; title: string; lead: string; media: React.ReactNode; campaign: string; secondary?: { href: string; label: string };
}) {
  return (
    <Container id="lp-hero" className="grid items-center gap-10 pb-14 pt-8 md:min-h-[calc(100dvh-5rem)] md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-14 md:py-12">
      <div className="min-w-0">
        <Kicker>{kicker}</Kicker>
        <h1 className="max-w-[13ch] font-display text-[2.75rem] leading-[1] sm:text-[4.25rem]">{title}</h1>
        <p className="mt-5 max-w-[36ch] text-xl text-muted">{lead}</p>
        <CtaRow secondary={secondary} campaign={campaign} />
      </div>
      <div className="min-w-0">{media}</div>
    </Container>
  );
}

/** Mini interfaz delante y una captura real detrás, girada (la de detrás solo en pantallas anchas). */
export function HeroMedia({ demo, back }: { demo: React.ReactNode; back: React.ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-[28rem]">
      <div className="lp-back absolute -left-2 top-10 hidden w-[58%] opacity-90 sm:block [&_.lp-phone-screen]:max-h-[24rem]" aria-hidden>{back}</div>
      <div className="relative z-10 sm:ml-auto sm:w-[70%]">{demo}</div>
      <p className="relative z-10 mt-4 text-center text-sm text-muted sm:ml-auto sm:w-[70%]">Así se ve. Datos de ejemplo.</p>
    </div>
  );
}

/**
 * Landing corta de una pieza (/empieza, /vende, /crea), una por tipo de vídeo: portada con el dolor concreto y su demo,
 * los beneficios (children), las otras dos piezas + el test, las preguntas y el cierre.
 */
export function PiecePage({ piece, kicker, title, lead, media, children, closing, closingSub, faq }: {
  piece: PieceId; kicker: string; title: string; lead: string; media: React.ReactNode; children: React.ReactNode; closing: string; closingSub: string;
  faq: readonly { q: string; a: string }[];
}) {
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader current={piece} />
      <main>
        <Hero kicker={kicker} title={title} lead={lead} media={media} campaign={piece} />
        <Container>{children}</Container>
        <Container className="py-14 md:py-20">
          <h2 className="max-w-[20ch] font-display text-[2.125rem] leading-[1.04] md:text-[3rem]" data-reveal="">Y todo en la misma app.</h2>
          <p className="mt-3 max-w-[46ch] text-lg text-muted" data-reveal="">Lo que vendes, lo que publicas y lo que ganas se hablan entre ellos.</p>
          <div className="mt-8"><PieceCards current={piece} withTest /></div>
        </Container>
        <FaqSection items={faq} />
      </main>
      <SiteFooter line={closing} sub={closingSub} secondary={{ href: "/test", label: "Haz el test (1 min)" }} campaign={piece} />
    </div>
  );
}
