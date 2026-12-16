import { Calculator, Flame, Lock, Route, ShoppingBag, Sparkles } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/landing/chrome";
import { landingMetadata } from "@/components/landing/piece-page";
import { Container, Duo, Faq, Kicker, MiniCards, PhoneShot, SHOTS } from "@/components/landing/ui";
import { LeadForm } from "./lead-form";

export const metadata = landingMetadata({
  title: "BiBuru para centros educativos · emprender en redes, en clase",
  description: "Para institutos, FP y programas de emprendimiento juvenil: una licencia por alumno para aprender a vender y crear en redes con una ruta paso a paso. Pide información.",
  path: "/centros",
});

const FAQ = [
  { q: "¿Cuánto cuesta?", a: "Es una licencia por alumno y el precio depende del centro: cuántos alumnos, cuánto tiempo y qué necesitáis. Pide información y te hacemos una propuesta." },
  { q: "¿Qué hace cada alumno?", a: "Hace el test, elige qué negocio de redes montar y sigue su ruta de misiones. Puede apuntar pedidos, gastos y publicaciones, y ver sus números del mes." },
  { q: "¿Ven los alumnos lo de otros?", a: "No. Cada cuenta solo ve lo suyo: lo comprueba la propia base de datos." },
  { q: "¿Hace falta instalar algo en el aula?", a: "No: se abre en el navegador del ordenador o del móvil. Si quieren, la añaden a la pantalla de inicio como una app." },
  { q: "¿Y si el alumnado es menor de edad?", a: "Las condiciones de uso no ponen una edad mínima y la edad es opcional al empezar. Para vender o cobrar de verdad, cada plataforma (Instagram, TikTok, Vinted, Wallapop) tiene sus propias normas de edad: lo vemos con vosotros." },
] as const;

/** Se regenera cada 5 min: la franja del lanzamiento (cuenta atrás) de la cabecera. */
export const revalidate = 300;

export default function CentrosPage() {
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader campaign="centros" />
      <main>
        <Container id="lp-hero" className="grid items-center gap-10 pb-12 pt-8 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-14 md:py-14">
          <div className="min-w-0">
            <Kicker>Para institutos, FP y programas de emprendimiento</Kicker>
            <h1 className="max-w-[14ch] font-display text-[2.75rem] leading-[1] sm:text-[4rem]">Emprender en redes, en clase.</h1>
            <p className="mt-5 max-w-[40ch] text-xl text-muted">Tu alumnado monta un pequeño negocio de redes con una ruta paso a paso y aprende a llevar sus números. Una licencia por alumno, con precio según el centro.</p>
            <a href="#pide-informacion" className="key-primary press mt-8 inline-flex min-h-12 items-center rounded-full px-6 text-base font-semibold">Pide información</a>
          </div>
          <div className="min-w-0"><Duo side="right" front={<PhoneShot shot={SHOTS.ruta} eager />} back={<PhoneShot shot={SHOTS.mision} />} /></div>
        </Container>

        <Container className="py-10 md:py-16">
          <h2 className="max-w-[20ch] font-display text-[2.125rem] leading-[1.04] md:text-[3rem]" data-reveal="">Lo que usa cada alumno.</h2>
          <div className="mt-8">
            <MiniCards items={[
              { icon: <Sparkles />, title: "Un test para elegir", text: "Seis preguntas y le decimos qué negocio de redes le va y por dónde empezar." },
              { icon: <Route />, title: "Una ruta de misiones", text: "Pasos pequeños con su explicación, trucos y errores típicos. Algunas se marcan solas cuando las hace." },
              { icon: <ShoppingBag />, title: "Pedidos, cobros y gastos", text: "Apunta lo que vende y lo que gasta, y ve cuánto gana de verdad, con comisiones." },
              { icon: <Flame />, title: "Racha y «Mis números»", text: "Una racha de días con actividad y una tarjeta con sus cifras del mes para compartir (con los importes ocultos si quiere)." },
              { icon: <Calculator />, title: "Calculadoras", text: "Beneficio por venta, a cuánto vender y cuánto cobrar por una colaboración, con la fórmula a la vista." },
              { icon: <Lock />, title: "Cada uno, lo suyo", text: "Ninguna cuenta ve los datos de otra. Desde Ajustes se pueden exportar o borrar." },
            ]} />
          </div>
        </Container>

        <Container id="pide-informacion" className="grid scroll-mt-24 gap-10 py-14 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 md:py-20">
          <div data-reveal="">
            <h2 className="font-display text-[2.5rem] leading-[1.02] md:text-[3.25rem]">Pide información.</h2>
            <p className="mt-4 max-w-[34ch] text-lg text-muted">Cuéntanos tu centro y qué os gustaría hacer. Te respondemos por correo con una propuesta: el precio por alumno depende del centro.</p>
          </div>
          <LeadForm />
        </Container>

        <Container className="pb-10">
          <h2 className="mb-6 font-display text-[2rem] leading-[1.05] md:text-[2.5rem]" data-reveal="">Preguntas de centros</h2>
          <Faq items={FAQ} />
        </Container>
      </main>
      <SiteFooter line="Que aprendan haciendo, no solo escuchando." sub="Si prefieres verlo antes, prueba tú mismo la app: crear una cuenta lleva un minuto." campaign="centros" sticky={false} secondary={{ href: "#pide-informacion", label: "Pide información" }} />
    </div>
  );
}
