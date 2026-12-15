import { Flame, Snowflake } from "lucide-react";
import { Buru } from "@/components/brand/buru";
import { landingMetadata, PiecePage } from "@/components/landing/piece-page";
import { Feature, MiniCards, PHONE, Shot } from "@/components/landing/ui";
import { ROUTES } from "@/lib/ruta/catalog";

export const metadata = landingMetadata({
  title: "Empieza tu primer negocio · BiBuru",
  description: "Día 1 de tu primer negocio en redes: una ruta de misiones paso a paso, una racha que perdona y tu tarjeta «Mis números» para compartir.",
  path: "/empieza",
  image: "/conoce/movil-ruta.webp",
});

/** Las rutas que hay de verdad (sin «Tu semana en orden», que no es de negocio). */
const BUSINESS_ROUTES = ROUTES.filter((r) => r.id !== "organizate");

export default function EmpiezaPage() {
  return (
    <PiecePage
      piece="empieza"
      kicker="Empieza"
      title="Día 1 de tu primer negocio."
      lead="No hace falta saber de nada. Eliges qué montar y Buru te da una ruta de misiones pequeñas, cada una con sus pasos."
      media={<Shot src="/conoce/movil-ruta.webp" alt="La ruta en el móvil: etapas, misiones hechas y la siguiente" {...PHONE} phone eager />}
      closing="Hoy es buen día para la primera misión."
    >
      <section className="grid items-center gap-8 py-12 md:grid-cols-2 md:gap-16 md:py-20">
        <div className="min-w-0">
          <h2 className="font-display text-[2rem] leading-[1.05] md:text-[2.75rem]">Una ruta hecha para lo tuyo.</h2>
          <p className="mt-4 max-w-[42ch] text-lg text-muted">Según lo que montes, te toca una. Etapas cortas que van de lo más fácil a lo que más cuesta. Si no encaja, cambias de ruta y no pierdes lo hecho.</p>
        </div>
        <ul className="ruled min-w-0">
          {BUSINESS_ROUTES.map((r) => (
            <li key={r.id} className="py-4">
              <p className="text-lg font-medium">{r.title}</p>
              <p className="mt-0.5 text-muted">{r.audience}</p>
            </li>
          ))}
        </ul>
      </section>
      <Feature
        flip
        title="Cada misión, paso a paso."
        text="Por qué importa, qué tocar en la app y los trucos y errores típicos. Muchas misiones se marcan solas cuando las haces."
        points={["Pasos que vas tachando.", "Un botón que te lleva a la pantalla donde se hace.", "Sin promesas de hacerte rico: pasos pequeños."]}
        media={<Shot src="/conoce/movil-mision.webp" alt="Una misión de la ruta con su explicación y sus pasos" {...PHONE} phone />}
      />
      <section className="grid items-center gap-8 py-12 md:grid-cols-2 md:gap-16 md:py-20">
        <div className="min-w-0">
          <h2 className="font-display text-[2rem] leading-[1.05] md:text-[2.75rem]">Una racha que perdona.</h2>
          <p className="mt-4 max-w-[42ch] text-lg text-muted">Cada día que apuntas algo (un pedido, un gasto, una idea, una publicación) suma. Buru te avisa por la noche si tu racha está en peligro.</p>
          <div className="mt-8"><MiniCards items={[
            { icon: <Flame />, title: "Cuenta lo que haces", text: "No hace falta vender cada día: apuntar ya cuenta." },
            { icon: <Snowflake />, title: "Un congelador por semana", text: "Un día malo no te la rompe. Dos en la misma semana, sí." },
          ]} /></div>
        </div>
        <div className="flex min-w-0 justify-center"><Buru size={240} mood="breathe" /></div>
      </section>
      <Feature
        flip
        title="Tus números, para compartir."
        text="Una tarjeta con cómo va tu mes, lista para tus historias o un post. Puedes ocultar los importes y dejar solo el porcentaje y la racha. El nombre del negocio va oculto si no dices lo contrario. (La de la imagen lleva datos de ejemplo.)"
        media={<Shot src="/conoce/tarjeta-mis-numeros.webp" alt="Ejemplo de la tarjeta «Mis números» con datos inventados" w={1080} h={1350} className="mx-auto max-w-[20rem]" />}
      />
    </PiecePage>
  );
}
