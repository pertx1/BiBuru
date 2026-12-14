/* eslint-disable @next/next/no-img-element -- capturas estáticas en /public/conoce (sin optimizador de imágenes: no gasta cupo de Vercel) */
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, AtSign, Bell, Boxes, Calendar, CircleCheck, ClipboardList, FileText, LayoutGrid, MessageSquare, Moon, Package, Receipt, Smartphone, Wallet, WifiOff, Zap,
} from "lucide-react";

export const metadata: Metadata = {
  title: "BiBuru · tus negocios y tu día, en un solo sitio",
  description: "Pedidos, cobros, gastos, stock, tareas con avisos, redes y ahorro en una app que se instala en el móvil. Apuntar algo cuesta menos de 5 segundos.",
  openGraph: {
    title: "BiBuru · tus negocios y tu día, en un solo sitio",
    description: "Pedidos, cobros, gastos, stock, tareas, redes y ahorro. Para autónomos y pequeños negocios.",
    images: [{ url: "/conoce/escritorio-inicio.webp", width: 1600, height: 1000 }],
    locale: "es_ES",
    type: "website",
  },
};

const FEATURES = [
  { icon: Package, title: "Pedidos y cobros", text: "Cada pedido con su estado, lo cobrado y lo que falta. «Quién me debe» te lo dice en un vistazo." },
  { icon: Receipt, title: "Gastos repartidos", text: "Apunta un gasto una vez y repártelo entre negocios por porcentajes. Los recurrentes se crean solos." },
  { icon: Boxes, title: "Stock que se descuenta solo", text: "Cada pedido resta lo que usa. Cuando algo baja del mínimo, aparece la tarea «Pedir…»." },
  { icon: CircleCheck, title: "Tareas en una línea", text: "«Llamar a la imprenta mañana a las 10 !!» y ya está: fecha, hora y prioridad. Con repetición y subtareas." },
  { icon: Bell, title: "Avisos en el móvil", text: "Recordatorios de tareas y eventos, resumen de noticias y aviso de ahorro, respetando tus horas de silencio." },
  { icon: Zap, title: "Captura en 5 segundos", text: "Escribe o dicta lo que sea. Funciona sin conexión y la IA lo convierte en tarea, nota, gasto o evento." },
  { icon: Calendar, title: "Calendario único", text: "Eventos, tareas y publicaciones de redes juntos. Arrastra para cambiar de día." },
  { icon: AtSign, title: "Instagram y TikTok", text: "Programa publicaciones, mira seguidores y qué funciona, sin salir de la app." },
  { icon: Wallet, title: "Ahorro personal", text: "Lo que puedes gastar de verdad y huchas con objetivo. Aparte de los negocios, solo lo ves tú." },
  { icon: FileText, title: "Notas y proyectos", text: "Ideas, apuntes y vídeos guardados ordenados por proyecto, con buscador que lo encuentra todo." },
  { icon: ClipboardList, title: "Revisión semanal", text: "Cada semana y cada mes, un resumen de lo que vendiste, gastaste e hiciste, con lo que queda pendiente." },
  { icon: MessageSquare, title: "Pregúntale a Claude", text: "Conecta Claude y pregúntale por tus ventas, deudas o stock. Lee tus datos; no borra nada." },
] as const;

const EXTRAS = [
  { icon: LayoutGrid, text: "Inicio a tu medida con widgets" },
  { icon: Smartphone, text: "Se instala en el iPhone como una app" },
  { icon: WifiOff, text: "Lo que apuntas sin conexión no se pierde" },
  { icon: Moon, text: "Modo claro y oscuro" },
] as const;

const FAQ = [
  { q: "¿Cuánto cuesta?", a: "De momento es gratis mientras está en pruebas. Si algún día cambia, se avisará antes y podrás exportar todo." },
  { q: "¿Mis datos son míos?", a: "Sí. Cada cuenta solo ve su espacio (lo comprueba la propia base de datos) y puedes descargar tus pedidos y gastos en CSV, o todo tu espacio de una vez, cuando quieras." },
  { q: "¿Necesito instalar algo?", a: "No. Se abre en el navegador y, si quieres, se añade a la pantalla de inicio del móvil para usarla como una app, con avisos." },
  { q: "¿Sirve si solo tengo un negocio?", a: "Claro. Y si no tienes ninguno, tareas, calendario, notas y ahorro funcionan igual." },
] as const;

function Cta({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <Link href="/login?modo=crear" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 text-[15px] font-medium text-accent-foreground transition-opacity hover:opacity-90">
        Crear cuenta gratis <ArrowRight className="size-4" aria-hidden />
      </Link>
      <Link href="/login" className="inline-flex min-h-12 items-center rounded-full bg-fill px-6 text-[15px] font-medium transition-colors hover:bg-fill-strong">
        Ya tengo cuenta
      </Link>
    </div>
  );
}

function Phone({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[2.25rem] border-[6px] border-[#0a0a0a] bg-[#0a0a0a] shadow-[0_24px_60px_-20px_rgb(0_0_0/.35)] ${className}`}>
      <img src={src} alt={alt} width={780} height={1688} loading="lazy" decoding="async" className="block h-auto w-full rounded-[1.75rem]" />
    </div>
  );
}

export default function ConocePage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/85 pt-safe backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/conoce" className="flex items-center gap-2" aria-label="BiBuru">
            <img src="/brand/mascot.svg" alt="" width={32} height={32} className="size-8 grayscale" />
            <span className="font-display text-xl">BiBuru</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm font-medium" aria-label="Principal">
            <a href="#funciones" className="hidden rounded-full px-3 py-2 text-muted hover:text-foreground sm:inline">Funciones</a>
            <a href="#preguntas" className="hidden rounded-full px-3 py-2 text-muted hover:text-foreground sm:inline">Preguntas</a>
            <Link href="/login" className="inline-flex min-h-10 items-center rounded-full px-3 text-muted hover:text-foreground">Entrar</Link>
            <Link href="/login?modo=crear" className="inline-flex min-h-10 items-center rounded-full bg-accent px-4 text-accent-foreground hover:opacity-90">Empezar</Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Portada */}
        <section className="mx-auto max-w-6xl px-4 pb-10 pt-14 sm:px-6 sm:pt-20">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted">Para autónomos y pequeños negocios</p>
          <h1 className="mt-4 max-w-3xl font-display text-[2.75rem] sm:text-[4rem]">Tus negocios y tu día, en un solo sitio.</h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">
            Pedidos, cobros, gastos, stock, tareas con avisos, redes y ahorro en una sola app que se instala en el móvil.
            Apuntar algo te cuesta menos de 5 segundos.
          </p>
          <Cta className="mt-8" />

          <div className="relative mt-14 sm:mt-16">
            <div className="overflow-hidden rounded-[1.5rem] border border-border bg-surface shadow-[0_30px_80px_-30px_rgb(0_0_0/.35)]">
              <img src="/conoce/escritorio-inicio.webp" alt="Inicio de BiBuru en el ordenador: ingresos, gastos, beneficio y gráfico mensual" width={1600} height={1000} fetchPriority="high" decoding="async" className="block h-auto w-full" />
            </div>
            <Phone src="/conoce/movil-inicio.webp" alt="Inicio de BiBuru en el móvil" className="absolute -bottom-10 right-4 hidden w-[200px] md:block lg:right-10 lg:w-[230px]" />
          </div>
        </section>

        {/* Funciones */}
        <section id="funciones" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-24">
          <h2 className="max-w-2xl font-display text-[2rem] sm:text-[2.75rem]">Todo lo que llevas en libretas, hojas y cinco apps.</h2>
          <p className="mt-4 max-w-2xl text-muted">Pensada para quien vende, produce y además tiene una vida. Cada cifra sale de tus pedidos y gastos, sin fórmulas.</p>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-border bg-surface p-5">
                <Icon className="size-5" aria-hidden />
                <h3 className="mt-4 font-semibold tracking-[-0.01em]">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
              </div>
            ))}
          </div>
          <ul className="mt-6 flex flex-wrap gap-2">
            {EXTRAS.map(({ icon: Icon, text }) => (
              <li key={text} className="inline-flex items-center gap-2 rounded-full bg-fill px-4 py-2 text-sm"><Icon className="size-4 text-muted" aria-hidden />{text}</li>
            ))}
          </ul>
        </section>

        {/* Móvil */}
        <section className="border-y border-border bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
            <h2 className="max-w-2xl font-display text-[2rem] sm:text-[2.75rem]">Hecha para el móvil.</h2>
            <p className="mt-4 max-w-2xl text-muted">Tareas de hoy, pedidos por cobrar y lo que puedes ahorrar, a un toque. Con el dedo, sin zoom y con avisos.</p>
            <div className="-mx-4 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-6 sm:overflow-visible sm:px-0">
              {[
                ["/conoce/movil-tareas.webp", "Tareas de hoy con prioridad y hora", "Tareas"],
                ["/conoce/movil-pedidos.webp", "Pedidos de un negocio con lo que te deben", "Pedidos y cobros"],
                ["/conoce/movil-ahorro.webp", "Ahorro: disponible, beneficio y huchas", "Ahorro"],
              ].map(([src, alt, label]) => (
                <figure key={src} className="w-[70%] shrink-0 snap-center sm:w-auto">
                  <Phone src={src} alt={alt} />
                  <figcaption className="mt-3 text-center text-sm font-medium">{label}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* Estadísticas */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <h2 className="font-display text-[2rem] sm:text-[2.75rem]">Sabes cuánto ganas. De verdad.</h2>
              <p className="mt-4 text-muted">Ingresos, gastos y beneficio por negocio y por mes, comparados con el periodo anterior. Los gastos compartidos cuentan en cada negocio por su parte.</p>
              <ul className="mt-6 flex flex-col gap-3 text-sm">
                {["Margen y ticket medio", "Productos y clientes que más venden", "Lo pendiente de cobrar, con antigüedad", "Exporta a CSV cuando quieras"].map((t) => (
                  <li key={t} className="flex items-center gap-2.5"><CircleCheck className="size-4 shrink-0" aria-hidden />{t}</li>
                ))}
              </ul>
            </div>
            <div className="overflow-hidden rounded-[1.5rem] border border-border bg-surface shadow-[0_30px_80px_-30px_rgb(0_0_0/.3)]">
              <img src="/conoce/escritorio-estadisticas.webp" alt="Estadísticas de un negocio: ingresos, gastos y beneficio por mes" width={1600} height={1000} loading="lazy" decoding="async" className="block h-auto w-full" />
            </div>
          </div>
        </section>

        {/* Preguntas */}
        <section id="preguntas" className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-16 sm:px-6 sm:pb-24">
          <h2 className="font-display text-[2rem] sm:text-[2.75rem]">Preguntas</h2>
          <div className="mt-8 divide-y divide-border rounded-2xl border border-border bg-surface">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {q}<span className="text-xl leading-none text-muted transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Cierre */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="rounded-[1.5rem] bg-accent px-6 py-12 text-accent-foreground sm:px-12 sm:py-16">
            <h2 className="max-w-2xl font-display text-[2rem] sm:text-[2.75rem]">Empieza hoy. Tarda un minuto.</h2>
            <p className="mt-3 max-w-xl opacity-75">Crea tu cuenta, añade tu negocio y apunta tu primer pedido.</p>
            <Link href="/login?modo=crear" className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-accent-foreground px-6 text-[15px] font-medium text-accent hover:opacity-90">
              Crear cuenta gratis <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border pb-safe">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted sm:px-6">
          <span>BiBuru</span>
          <nav className="flex gap-4" aria-label="Legal">
            <Link href="/privacidad" className="hover:text-foreground">Privacidad</Link>
            <Link href="/terminos" className="hover:text-foreground">Términos</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
