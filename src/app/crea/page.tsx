import { CalendarCheck, Moon, Send } from "lucide-react";
import { landingMetadata, PiecePage } from "@/components/landing/piece-page";
import { DESKTOP, Feature, MiniCards, PHONE, Shot } from "@/components/landing/ui";

export const metadata = landingMetadata({
  title: "Publica sin quemarte · BiBuru",
  description: "Calendario de contenido con un punto por red, colchón de publicaciones, programar Instagram y TikTok, qué funcionó mejor, cuándo publicar y modo descanso.",
  path: "/crea",
  image: "/conoce/movil-redes.webp",
});

export default function CreaPage() {
  return (
    <PiecePage
      piece="crea"
      kicker="Crea"
      title="Publica cada día sin quemarte."
      lead="Planifica en un calendario, programa Instagram y TikTok y mira qué funcionó. Y cuando necesites parar, para."
      media={<Shot src="/conoce/movil-redes.webp" alt="Calendario de contenido en el móvil, con un punto por red en cada día" {...PHONE} phone eager />}
      closing="Menos «¿qué subo hoy?». Más contenido listo."
    >
      <Feature
        title="Tu mes, de un vistazo."
        text="Un calendario con un punto por red en cada día: lo publicado, lo programado y los borradores. Tocas un día y ves lo que hay, con su estado."
        media={<Shot src="/conoce/escritorio-redes.webp" alt="Contenido en el ordenador: calendario del mes y tablero de borradores, programadas y publicadas" {...DESKTOP} />}
      />
      <section className="py-12 md:py-20">
        <h2 className="max-w-[20ch] font-display text-[2rem] leading-[1.05] md:text-[2.75rem]">Contenido listo antes de que haga falta.</h2>
        <div className="mt-8">
          <MiniCards items={[
            { icon: <CalendarCheck />, title: "Colchón de contenido", text: "Ves cuántos de los próximos días tienen algo listo y dónde hay huecos. «Crear para el…» te deja el borrador en ese día." },
            { icon: <Send />, title: "Programa Instagram y TikTok", text: "Instagram se publica solo a su hora. A TikTok llega como borrador a tu bandeja (o con un aviso para subirlo tú) y le das el último toque en su app." },
          ]} />
        </div>
      </section>
      <Feature
        flip
        title="Lo que mejor funcionó."
        text="Tus publicaciones ordenadas por resultados y «¿Cuándo publicar?» con tus tres mejores huecos de la semana, sacados de tus propios datos."
        points={["Seguidores de cada red en una cifra.", "El día a día y los gráficos, plegados para cuando los quieras."]}
        media={<Shot src="/conoce/movil-redes-stats.webp" alt="Estadísticas de redes en el móvil: seguidores y lo que mejor funcionó" {...PHONE} phone />}
      />
      <section className="grid items-center gap-8 py-12 md:grid-cols-2 md:gap-16 md:py-20">
        <div className="min-w-0">
          <h2 className="font-display text-[2rem] leading-[1.05] md:text-[2.75rem]">Modo descanso.</h2>
          <p className="mt-4 max-w-[42ch] text-lg text-muted">Exámenes, vacaciones o simplemente no te apetece. Marca unos días: no salen huecos ni avisos de redes, y lo que ya tenías programado se publica igual.</p>
        </div>
        <div className="min-w-0"><MiniCards items={[{ icon: <Moon />, title: "Sin culpa", text: "Los días de descanso no cuentan como huecos en tu colchón." }]} /></div>
      </section>
    </PiecePage>
  );
}
