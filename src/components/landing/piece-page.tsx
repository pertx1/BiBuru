import type { Metadata } from "next";
import { PieceCards, SiteFooter, SiteHeader, type PieceId } from "./chrome";
import { Container, CtaRow, Kicker } from "./ui";

/** Metadata común de una landing pública (es_ES, con imagen para compartir). */
export function landingMetadata({ title, description, path, image }: { title: string; description: string; path: string; image: string }): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "BiBuru", images: [{ url: image }], locale: "es_ES", type: "website" },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/**
 * Landing corta de una pieza (/empieza, /vende, /crea), una por tipo de vídeo: portada con el dolor concreto,
 * las funciones (children), las otras dos piezas y el cierre.
 */
export function PiecePage({ piece, kicker, title, lead, media, children, closing }: {
  piece: PieceId; kicker: string; title: string; lead: string; media: React.ReactNode; children: React.ReactNode; closing: string;
}) {
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader current={piece} />
      <main>
        <Container className="grid items-center gap-10 pb-12 pt-10 md:min-h-[calc(100dvh-5rem)] md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-16 md:py-12">
          <div className="min-w-0">
            <Kicker>{kicker}</Kicker>
            <h1 className="max-w-[14ch] font-display text-[2.75rem] leading-[1] sm:text-[4rem]">{title}</h1>
            <p className="mt-6 max-w-[38ch] text-xl text-muted">{lead}</p>
            <CtaRow secondary={{ href: "/test", label: "Haz el test (1 min)" }} />
          </div>
          <div className="min-w-0">{media}</div>
        </Container>
        <Container>{children}</Container>
        <Container className="py-16 md:py-24">
          <h2 className="max-w-[20ch] font-display text-[2rem] leading-[1.05] md:text-[2.75rem]">Y en la misma app.</h2>
          <p className="mt-3 max-w-[46ch] text-lg text-muted">BiBuru son tres piezas que se hablan entre ellas: lo que vendes, lo que publicas y lo que ganas.</p>
          <div className="mt-8"><PieceCards current={piece} /></div>
        </Container>
      </main>
      <SiteFooter line={closing} secondary={{ href: "/test", label: "Haz el test (1 min)" }} />
    </div>
  );
}
