import Link from "next/link";
import { ArrowRight, BadgeCheck, ClipboardList, Handshake, Megaphone, UserCheck, Users } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/landing/chrome";
import { landingMetadata } from "@/components/landing/piece-page";
import { Container, ctaPrimary, ctaSecondary, FaqSection, Kicker, MiniCards, SIGNUP_HREF } from "@/components/landing/ui";
import { cn } from "@/lib/utils";
import { getLaunch } from "@/lib/launch/server";
import { launchDay, type Phase } from "@/lib/launch/phase";
import { MARKETPLACE_FEE_BP, MARKETPLACE_FEE_MIN_CENTS } from "@/lib/billing/plans";
import { euros } from "@/lib/billing/pricing";

export const metadata = landingMetadata({
  title: "Para marcas · BiBuru",
  description: "Publica una oferta de publicidad o UGC y recibe solicitudes de creadoras con sus seguidores, su zona y su ficha. Gratis para publicar.",
  path: "/marcas",
});

/**
 * Landing para marcas del tablón de ofertas. Solo lo que existe: perfil de marca revisado a mano, ofertas con requisitos,
 * solicitudes con la ficha de la creadora y aceptar o descartar. Sin cifras ni logos inventados.
 */
const FEE = `${MARKETPLACE_FEE_BP / 100} %`;
/** Lo que se paga según la fase: lanzado = comisión al aceptar; prelanzamiento = gratis hasta el lanzamiento; «Todo incluido» = gratis. */
function faq(phase: Phase, launchAt: string | null) {
  const min = euros(MARKETPLACE_FEE_MIN_CENTS);
  const until = launchDay(launchAt) ? `hasta el lanzamiento (${launchDay(launchAt)})` : "hasta el lanzamiento";
  return [
    phase === "live"
      ? { q: "¿Cuánto cuesta publicar una oferta?", a: `Publicar es gratis y no te pedimos tarjeta. Solo pagas cuando aceptas a una creadora: una comisión del ${FEE} de lo pactado (mínimo ${min}), que ves antes de aceptar.` }
      : phase === "prelaunch"
        ? { q: "¿Cuánto cuesta publicar una oferta?", a: `Publicar es gratis y no te pedimos tarjeta. Aceptar a una creadora tampoco cuesta nada ${until}; después, al aceptar se paga una comisión del ${FEE} de lo pactado (mínimo ${min}), que verás antes de aceptar.` }
        : { q: "¿Cuánto cuesta publicar una oferta?", a: "Nada mientras está en pruebas. No te pedimos tarjeta para crear la cuenta ni para publicar." },
    { q: "¿Por qué hay que esperar a que revisen la marca?", a: "Para que las creadoras solo vean marcas reales. Revisamos el perfil a mano; mientras tanto puedes preparar tus ofertas, pero no salen en el tablón." },
    { q: "¿Quién ve las solicitudes?", a: "Solo tú, como marca de esa oferta, y la creadora que la envía. Nadie más, ni otras marcas ni otras creadoras." },
    phase === "live"
      ? { q: "¿Cómo funciona la comisión?", a: `Si la creadora cobra 100 €, tú pagas 100 € a ella, directamente y como acordéis, y ${euros(10_000 * MARKETPLACE_FEE_BP / 10_000)} a BiBuru al aceptarla (con tarjeta, en Stripe). Ella se lleva lo pactado íntegro. Hasta que pagas, no ves su contacto ni le avisamos.` }
      : phase === "prelaunch"
        ? { q: "¿BiBuru cobra comisión por la colaboración?", a: `No ${until}: el acuerdo y el pago lo cerráis vosotras directamente. Después, la marca paga un ${FEE} de lo pactado al aceptar (la creadora se lleva lo pactado íntegro).` }
        : { q: "¿BiBuru cobra comisión por la colaboración?", a: "No mientras está en pruebas. El acuerdo y el pago lo cerráis vosotras directamente. BiBuru os pone en contacto y ordena las solicitudes." },
    { q: "¿Los seguidores son reales?", a: "Si la creadora ha conectado su cuenta, la cifra sale de la propia red y se marca como «conectada». Si no, es lo que ella declara, y también se indica." },
  ];
}

function ExampleOffer() {
  return (
    <div className="mx-auto w-full max-w-[24rem]" aria-label="Ejemplo de oferta">
      <div className="rounded-[22px] border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-muted">Tu marca</span>
          <span className="rounded-full bg-fill px-3 py-1 text-sm">UGC</span>
        </div>
        <p className="mt-3 font-display text-2xl leading-tight">Vídeo probando nuestra crema</p>
        <ul className="mt-4 flex flex-col gap-2 text-[15px] text-muted">
          <li>Instagram o TikTok · desde 1.000 seguidores</li>
          <li>Producto + pago fijo</li>
          <li>3 plazas · hasta el 31/01</li>
        </ul>
        <div className="mt-5 flex flex-col gap-2 border-t border-border pt-4">
          {["Laura · 2.340 seguidores · conectada", "Marta · 1.180 seguidores"].map((n, i) => (
            <div key={n} className="flex items-center justify-between gap-3 text-[15px]">
              <span className="min-w-0 truncate">{n}</span>
              <span className={cn("shrink-0 rounded-full px-3 py-1 text-sm", i === 0 ? "key-primary" : "bg-fill")}>{i === 0 ? "Aceptada" : "Pendiente"}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-muted">Así se ve. Datos de ejemplo.</p>
    </div>
  );
}

/** Se regenera cada 5 min: la fase del lanzamiento (comisión o no) y la cuenta atrás. */
export const revalidate = 300;

export default async function MarcasPage() {
  const { phase, launchAt } = await getLaunch();
  const LIVE = phase === "live";
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader />
      <main>
        <Container id="lp-hero" className="grid items-center gap-10 pb-14 pt-8 md:min-h-[calc(100dvh-5rem)] md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-14 md:py-12">
          <div className="min-w-0">
            <Kicker>Para marcas</Kicker>
            <h1 className="max-w-[14ch] font-display text-[2.75rem] leading-[1] sm:text-[4.25rem]">Encuentra creadoras para tu marca.</h1>
            <p className="mt-5 max-w-[38ch] text-xl text-muted">Publica una oferta de publicidad o UGC y te llegan solicitudes con los seguidores, la zona y la ficha de cada creadora.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link href={SIGNUP_HREF} className={cn(ctaPrimary, "group")}>Crear cuenta gratis <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></Link>
              <Link href="/login" className={ctaSecondary}>Ya tengo cuenta</Link>
            </div>
            <p className="mt-3 text-base text-muted">{LIVE ? `Gratis para publicar · ${FEE} al aceptar · revisamos cada marca a mano` : "Gratis para publicar · sin tarjeta · revisamos cada marca a mano"}</p>
          </div>
          <div className="min-w-0"><ExampleOffer /></div>
        </Container>

        <Container className="py-14 md:py-20">
          <h2 className="max-w-[20ch] font-display text-[2.125rem] leading-[1.04] md:text-[3rem]" data-reveal="">Así funciona.</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              { icon: <BadgeCheck />, title: "Crea tu perfil de marca", text: "Desde Ajustes › «Soy una marca». Lo revisamos y, al aprobarlo, tus ofertas salen en el tablón." },
              { icon: <ClipboardList />, title: "Publica una oferta", text: "Publicación o UGC, redes, seguidores mínimos, zona, temas, edad mínima, pago, plazas y fecha límite." },
              { icon: <Handshake />, title: "Elige a quién", text: "Ves cada solicitud con su mensaje y su ficha. Aceptas o descartas, y la creadora recibe el aviso." },
            ].map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-border bg-surface p-5" data-reveal="" style={{ "--i": i } as React.CSSProperties}>
                <span className="flex size-11 items-center justify-center rounded-full bg-fill text-accent [&_svg]:size-5" aria-hidden>{s.icon}</span>
                <h3 className="mt-4 font-display text-xl leading-tight"><span className="text-muted">{i + 1}. </span>{s.title}</h3>
                <p className="mt-2 text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </Container>

        <Container className="pb-6">
          <MiniCards items={[
            { icon: <UserCheck />, title: "Solo quien cumple", text: "Cada creadora ve si cumple tus requisitos antes de escribirte." },
            { icon: <Users />, title: "Seguidores con su origen", text: "Se distingue la cifra de una cuenta conectada de la declarada." },
            { icon: <Megaphone />, title: "Sin comisión", text: "El acuerdo y el pago los cerráis entre vosotras." },
            { icon: <BadgeCheck />, title: "Marcas revisadas", text: "Las creadoras solo ven ofertas de marcas aprobadas." },
          ]} />
        </Container>

        <FaqSection items={faq(phase, launchAt)} />
      </main>
      <SiteFooter line="Publica tu primera oferta hoy." sub="Crea la cuenta, completa tu perfil de marca y prepara la oferta mientras la revisamos." secondary={{ href: "/conoce", label: "Qué es BiBuru" }} />
    </div>
  );
}
