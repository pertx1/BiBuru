import { Clock, Moon, Send, Sparkles } from "lucide-react";
import type { Phase } from "@/lib/launch/phase";
import { getLaunch } from "@/lib/launch/server";
import { DemoCrea } from "@/components/landing/demos";
import { HeroMedia, landingMetadata, PiecePage } from "@/components/landing/piece-page";
import { Benefit, CardShot, CARDS, faqBase, MiniCards, PhoneShot, SHOTS } from "@/components/landing/ui";

export const metadata = landingMetadata({
  title: "Publica sin quemarte · BiBuru",
  description: "Calendario de contenido con un punto por red, colchón de publicaciones, programar Instagram y TikTok, qué funcionó mejor, cuándo publicar y modo descanso.",
  path: "/crea",
});

const faq = (phase: Phase) => [
  { q: "¿Tengo que conectar Instagram o TikTok?", a: "No. Puedes planificar en el calendario sin conectar nada. Si las conectas, verás tus seguidores y qué funcionó, y podrás programar." },
  { q: "¿Publica sola en TikTok?", a: "A TikTok le llega como borrador a tu bandeja (o con un aviso para que lo subas tú) y le das el último toque en su app. Instagram sí se publica solo a su hora." },
  ...faqBase(phase),
] as const;

/** Se regenera cada 5 min: la fase del lanzamiento (precios, cuenta atrás). */
export const revalidate = 300;

export default async function CreaPage() {
  const { phase } = await getLaunch();
  return (
    <PiecePage
      piece="crea"
      kicker="Crea"
      title="Publica cada día sin quemarte."
      lead="Planifica en un calendario, programa Instagram y TikTok y mira qué funcionó. Y cuando necesites parar, para."
      media={<HeroMedia demo={<DemoCrea />} back={<PhoneShot shot={SHOTS.redes} eager />} />}
      closing="Menos «¿qué subo hoy?». Más contenido listo."
      closingSub="Crea tu cuenta y llena tu primera semana de contenido hoy."
      faq={faq(phase)}
    >
      <Benefit
        eyebrow="Sabes qué toca publicar"
        title="Tu mes, de un vistazo."
        text="Un calendario con un punto por red en cada día: lo publicado, lo programado y los borradores. Tocas un día y ves lo que hay, con su estado."
        media={<PhoneShot shot={SHOTS.redes} className="lp-tilt-r mx-auto" />}
      />
      <Benefit
        flip
        eyebrow="Vas con ventaja"
        title="Contenido listo antes de que haga falta."
        text="El colchón te dice cuántos de los próximos días tienen algo listo y dónde hay huecos. «Crear para el…» te deja el borrador justo en ese día."
        media={<CardShot shot={CARDS.colchon} className="lp-tilt mx-auto max-w-[24rem]" />}
      />
      <div className="pb-6">
        <MiniCards items={[
          { icon: <Send />, title: "Programa Instagram y TikTok", text: "Instagram se publica solo a su hora. A TikTok llega como borrador (o con un aviso) y le das el último toque en su app." },
          { icon: <Sparkles />, title: "Ideas guardadas", text: "Apunta la idea en cuanto se te ocurra, aunque no tengas cobertura: se guarda en el móvil y se sube después." },
        ]} />
      </div>
      <Benefit
        eyebrow="Sabes qué funciona"
        title="Lo que mejor funcionó, con tus datos."
        text="Seguidores de todas tus redes en una cifra, tus publicaciones ordenadas por resultados y «¿Cuándo publicar?» con tus tres mejores huecos de la semana."
        points={["Sacado de tus propias publicaciones, no de consejos genéricos.", "El día a día y los gráficos, plegados para cuando los quieras."]}
        media={<PhoneShot shot={SHOTS.stats} className="lp-tilt-r mx-auto" />}
      />
      <section className="grid items-center gap-8 py-14 md:grid-cols-2 md:gap-16 md:py-20">
        <div className="min-w-0" data-reveal="">
          <p className="mb-3 text-base font-medium text-accent">Puedes parar sin culpa</p>
          <h2 className="font-display text-[2.125rem] leading-[1.04] md:text-[3rem]">Modo descanso.</h2>
          <p className="mt-4 max-w-[42ch] text-lg text-muted">Exámenes, vacaciones o simplemente no te apetece. Marca unos días: no salen huecos ni avisos de redes, y lo que ya tenías programado se publica igual.</p>
        </div>
        <div className="min-w-0"><MiniCards items={[
          { icon: <Moon />, title: "Sin culpa", text: "Los días de descanso no cuentan como huecos en tu colchón." },
          { icon: <Clock />, title: "Lo programado sale", text: "Lo que dejaste listo se publica a su hora aunque estés descansando." },
        ]} /></div>
      </section>
    </PiecePage>
  );
}
