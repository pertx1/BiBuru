import { Flame, Snowflake } from "lucide-react";
import type { Phase } from "@/lib/launch/phase";
import { getLaunch } from "@/lib/launch/server";
import { Buru } from "@/components/brand/buru";
import { DemoEmpieza } from "@/components/landing/demos";
import { HeroMedia, landingMetadata, PiecePage } from "@/components/landing/piece-page";
import { Benefit, CardShot, CARDS, Duo, faqBase, MiniCards, PhoneShot, SHOTS } from "@/components/landing/ui";
import { ROUTES } from "@/lib/ruta/catalog";

export const metadata = landingMetadata({
  title: "Empieza tu primer negocio · BiBuru",
  description: "Día 1 de tu primer negocio en redes: una ruta de misiones paso a paso, una racha que perdona y tu tarjeta «Mis números» para compartir.",
  path: "/empieza",
});

/** Las rutas que hay de verdad (sin «Tu semana en orden», que no es de negocio). */
const BUSINESS_ROUTES = ROUTES.filter((r) => r.id !== "organizate");

const faq = (phase: Phase) => [
  faqBase(phase)[2],
  { q: "¿Y si la ruta no me encaja?", a: "Cambias de ruta cuando quieras y no pierdes lo hecho: el progreso va por misión, así que lo que ya marcaste cuenta en la nueva." },
  faqBase(phase)[0], faqBase(phase)[4], faqBase(phase)[1], faqBase(phase)[3],
] as const;

/** Se regenera cada 5 min: la fase del lanzamiento (precios, cuenta atrás). */
export const revalidate = 300;

export default async function EmpiezaPage() {
  const { phase } = await getLaunch();
  return (
    <PiecePage
      piece="empieza"
      kicker="Empieza"
      title="Día 1 de tu primer negocio."
      lead="No hace falta saber de nada. Eliges qué montar y Buru te da una ruta de misiones pequeñas, cada una con sus pasos."
      media={<HeroMedia demo={<DemoEmpieza />} back={<PhoneShot shot={SHOTS.ruta} eager />} />}
      closing="Hoy es buen día para la primera misión."
      closingSub="Crea tu cuenta, cuéntanos qué quieres montar y tu ruta empieza ya."
      faq={faq(phase)}
    >
      <Benefit
        eyebrow="Sabes por dónde empezar"
        title="Una ruta hecha para lo tuyo."
        text="Según lo que montes, te toca una. Etapas cortas que van de lo más fácil a lo que más cuesta. Si no encaja, cambias de ruta y no pierdes lo hecho."
        media={
          <ul className="ruled min-w-0">
            {BUSINESS_ROUTES.map((r, i) => (
              <li key={r.id} className="flex items-start gap-4 py-4" data-reveal="" style={{ "--i": i } as React.CSSProperties}>
                <span className="key-primary mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full font-display text-lg" aria-hidden>{i + 1}</span>
                <span><span className="block text-lg font-medium">{r.title}</span><span className="mt-0.5 block text-muted">{r.audience}</span></span>
              </li>
            ))}
          </ul>
        }
      />
      <Benefit
        flip
        eyebrow="Nunca te quedas en blanco"
        title="Cada misión, paso a paso."
        text="Por qué importa, qué tocar en la app y los trucos y errores típicos. Muchas misiones se marcan solas cuando las haces."
        points={["Pasos que vas tachando.", "Un botón que te lleva a la pantalla donde se hace.", "Sin promesas de hacerte rico: pasos pequeños."]}
        media={<Duo side="right" front={<PhoneShot shot={SHOTS.mision} />} back={<PhoneShot shot={SHOTS.ruta} />} />}
      />
      <Benefit
        eyebrow="Te engancha sin agobiarte"
        title="Una racha que perdona."
        text="Cada día que apuntas algo (un pedido, un gasto, una idea, una publicación) suma. Si quieres, Buru te avisa por la tarde cuando tu racha está en peligro."
        media={
          <div className="relative mx-auto max-w-[24rem]">
            <CardShot shot={CARDS.racha} className="lp-tilt-r" />
            <div className="absolute -bottom-8 -left-2 hidden sm:block"><Buru size={120} mood="breathe" /></div>
          </div>
        }
      />
      <div className="pb-6">
        <MiniCards items={[
          { icon: <Flame />, title: "Cuenta lo que haces", text: "No hace falta vender cada día: apuntar ya cuenta." },
          { icon: <Snowflake />, title: "Un congelador por semana", text: "Un día malo no te la rompe. Dos en la misma semana, sí." },
        ]} />
      </div>
      <Benefit
        flip
        eyebrow="Enseñas tu progreso"
        title="Tus números, para compartir."
        text="Una tarjeta con cómo va tu mes, lista para tus historias o un post. Puedes ocultar los importes y dejar solo el porcentaje y la racha; el nombre del negocio va oculto si no dices lo contrario."
        media={<CardShot shot={CARDS.numeros} className="lp-tilt mx-auto max-w-[20rem]" />}
      />
    </PiecePage>
  );
}
