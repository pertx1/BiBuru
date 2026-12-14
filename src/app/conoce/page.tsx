/* eslint-disable @next/next/no-img-element -- capturas estáticas en /public/conoce (sin optimizador de imágenes: no gasta cupo de Vercel) */
import type { Metadata } from "next";
import Link from "next/link";
import { formatDate, todayISO } from "@/lib/dates";
import { parseQuickTask } from "@/lib/tasks/quick-parse";
import { PRIORITY_META } from "@/lib/tasks/priority";
import { cn } from "@/lib/utils";

// La ficha de la portada se calcula con el alta rápida de verdad; se rehace cada día para que «el viernes» sea el próximo.
export const revalidate = 86400;

export const metadata: Metadata = {
  title: "BiBuru · tus negocios y tu día, juntos",
  description: "Pedidos, cobros, gastos, stock, tareas con avisos, redes y ahorro en una app que se instala en el móvil. Apuntar algo cuesta menos de 5 segundos.",
  openGraph: {
    title: "BiBuru · tus negocios y tu día, juntos",
    description: "Pedidos, cobros, gastos, stock, tareas, redes y ahorro. Para autónomos y pequeños negocios.",
    images: [{ url: "/conoce/escritorio-inicio.webp", width: 1600, height: 1000 }],
    locale: "es_ES",
    type: "website",
  },
};

const SAMPLE = "Llamar a la imprenta el viernes a las 10 !!";

const LINKS = [
  { name: "Instagram y TikTok", text: "Programa publicaciones y mira seguidores sin salir de la app." },
  { name: "Claude", text: "Pregúntale por ventas, deudas o stock. Apunta solo lo que tú confirmas." },
  { name: "iPhone", text: "Se instala como una app, con avisos y widgets en la pantalla de inicio." },
  { name: "Excel", text: "Descarga pedidos y gastos en CSV, o todo tu espacio, cuando quieras." },
] as const;

const FAQ = [
  { q: "¿Cuánto cuesta?", a: "De momento es gratis mientras está en pruebas. Si algún día cambia, se avisará antes y podrás exportar todo." },
  { q: "¿Mis datos son míos?", a: "Sí. Cada cuenta solo ve su espacio (lo comprueba la propia base de datos) y puedes descargarlo todo cuando quieras." },
  { q: "¿Necesito instalar algo?", a: "No. Se abre en el navegador y, si quieres, se añade a la pantalla de inicio del móvil, con avisos." },
  { q: "¿Sirve si solo tengo un negocio?", a: "Claro. Y sin ninguno, tareas, calendario, notas y ahorro funcionan igual." },
] as const;

const key = "inline-flex min-h-12 items-center justify-center rounded-md border px-6 text-[15px] font-medium transition-[background-color,transform] duration-[var(--dur-micro)] active:translate-y-px";
const primary = cn(key, "border-[color-mix(in_oklab,var(--color-accent)_78%,var(--color-ink))] bg-accent text-accent-foreground shadow-[inset_0_1px_0_color-mix(in_oklab,var(--color-sheet)_35%,transparent)] hover:bg-[color-mix(in_oklab,var(--color-accent)_92%,var(--color-ink))]");
const secondary = cn(key, "border-border bg-surface text-foreground shadow-[var(--key-edge)] hover:bg-surface-2");

function Shot({ src, alt, w, h, className, eager }: { src: string; alt: string; w: number; h: number; className?: string; eager?: boolean }) {
  return (
    <img
      src={src} alt={alt} width={w} height={h} decoding="async"
      {...(eager ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
      className={cn("block h-auto w-full rounded-xl bg-surface shadow-[var(--card-shadow)]", className)}
    />
  );
}

/** La ficha: una línea escrita como la escribirías, y lo que BiBuru entiende de ella (con el analizador real). */
function TaskCard() {
  const t = parseQuickTask(SAMPLE, todayISO());
  const cells = [
    { label: "Tarea", value: t.title, mono: false },
    { label: "Prioridad", value: PRIORITY_META[t.priority]?.label ?? "Normal", mono: false },
    { label: "Fecha", value: t.date ? formatDate(t.date) : "Sin fecha", mono: true },
    { label: "Hora", value: t.time ?? "Sin hora", mono: true },
  ];
  return (
    <figure className="overflow-hidden rounded-2xl bg-surface shadow-[0_0_0_1px_var(--color-ink),var(--shadow-lift)]">
      <div className="flex items-center justify-between gap-3 bg-foreground px-4 py-3 text-background">
        <span className="text-sm font-medium">Tarea nueva</span>
        <span className="text-sm opacity-80">escrita en una línea</span>
      </div>
      <p className="border-b border-foreground px-4 py-4 text-lg">{SAMPLE}</p>
      <dl className="grid grid-cols-2 bg-[linear-gradient(var(--color-grid)_1px,transparent_1px),linear-gradient(90deg,var(--color-grid)_1px,transparent_1px)] bg-[size:8px_8px]">
        {cells.map((c, i) => (
          <div key={c.label} className={cn("px-4 py-3", i % 2 === 0 && "border-r border-foreground", i < 2 && "border-b border-foreground")}>
            <dt className="text-xs font-medium text-muted">{c.label}</dt>
            <dd className={cn("mt-0.5 text-[17px] font-medium", c.mono && "num")}>{c.value}</dd>
          </div>
        ))}
      </dl>
      <figcaption className="border-t border-foreground px-4 py-3 text-sm text-muted">Con aviso en el móvil a la hora que elijas.</figcaption>
    </figure>
  );
}

function Stage({ n, title, text, children, flip }: { n: number; title: string; text: string; children: React.ReactNode; flip?: boolean }) {
  return (
    <li className={cn("grid items-center gap-8 border-t border-foreground py-12 md:gap-16 md:py-16", flip ? "md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" : "md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
      <div className={cn("min-w-0", flip && "md:order-2")}>
        <h3 className="font-display text-[2rem] leading-[1.05] md:text-[2.5rem]">{n}. {title}</h3>
        <p className="mt-4 max-w-[40ch] text-lg text-muted">{text}</p>
      </div>
      <div className={cn("min-w-0", flip && "md:order-1")}>{children}</div>
    </li>
  );
}

export default function ConocePage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-20 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-2 rounded-xl bg-surface/90 pl-4 pr-2 shadow-[var(--card-shadow)] backdrop-blur">
          <Link href="/conoce" className="flex min-h-11 items-center gap-2" aria-label="BiBuru, inicio">
            <img src="/brand/buru-128.webp" alt="" width={32} height={32} className="size-8" />
            <span className="font-display text-xl lowercase">biburu</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm font-medium" aria-label="Principal">
            <a href="#como" className="hidden min-h-10 items-center rounded-md px-3 text-muted hover:text-foreground sm:inline-flex">Cómo funciona</a>
            <a href="#preguntas" className="hidden min-h-10 items-center rounded-md px-3 text-muted hover:text-foreground sm:inline-flex">Preguntas</a>
            <Link href="/login" className="inline-flex min-h-10 items-center whitespace-nowrap rounded-md px-2 text-muted hover:text-foreground sm:px-3">Entrar</Link>
            <Link href="/login?modo=crear" className={cn(primary, "min-h-10 whitespace-nowrap px-4 text-sm")}>Crear cuenta</Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Portada: la acción y la ficha son lo que se ve. */}
        <section className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 pb-16 pt-12 sm:px-6 md:min-h-[calc(100dvh-5rem)] md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-16 md:py-12">
          <div className="min-w-0">
            <h1 className="font-display text-[3rem] leading-[0.98] sm:text-[4.5rem]">Tus negocios y tu día, juntos.</h1>
            <p className="mt-6 max-w-[40ch] text-xl text-muted">Pedidos, cobros, gastos, tareas y ahorro, en el móvil.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login?modo=crear" className={primary}>Crear cuenta gratis</Link>
              <Link href="/login" className={secondary}>Ya tengo cuenta</Link>
            </div>
            <p className="mt-4 text-sm text-muted">Gratis mientras está en pruebas.</p>
          </div>
          <div className="relative min-w-0 pb-40 md:pb-32">
            <Shot src="/conoce/escritorio-inicio.webp" alt="Inicio de BiBuru en el ordenador: ingresos, gastos, beneficio y gráfico mensual" w={1600} h={1000} eager />
            <div className="absolute bottom-0 left-3 w-[min(22rem,90%)] md:-left-10">
              <TaskCard />
            </div>
          </div>
        </section>

        {/* Cómo funciona: el recorrido de un pedido, de que entra a que apartas lo tuyo. */}
        <section id="como" className="mx-auto max-w-[1200px] scroll-mt-24 px-4 py-16 sm:px-6 md:py-24">
          <h2 className="max-w-[18ch] font-display text-[2.5rem] leading-[1.02] md:text-[3.25rem]">De un pedido a tu hucha.</h2>
          <ol className="mt-10">
            <Stage n={1} title="Entra un pedido." text="Con su estado, lo cobrado y lo que falta. «Quién me debe» lo junta todo.">
              <div className="mx-auto max-w-[19rem]">
                <Shot src="/conoce/movil-pedidos.webp" alt="Pedidos de un negocio en el móvil, con lo que te deben" w={780} h={1688} className="rounded-2xl" />
              </div>
            </Stage>
            <Stage n={2} title="El stock baja solo." text="Cada pedido resta lo que usa. Si algo baja del mínimo, aparece la tarea «Pedir…»." flip>
              <Shot src="/conoce/escritorio-stock.webp" alt="Stock de un negocio: lo que tienes, lo reservado por pedidos y lo que hay que pedir" w={1600} h={1231} />
            </Stage>
            <Stage n={3} title="Ves cuánto ganas." text="Ingresos, gastos y beneficio por negocio y por mes. Un gasto compartido cuenta en cada negocio por su parte.">
              <Shot src="/conoce/escritorio-estadisticas.webp" alt="Estadísticas de un negocio: ingresos, gastos y beneficio por mes" w={1600} h={1231} />
            </Stage>
            <Stage n={4} title="Apartas lo tuyo." text="Lo que puedes gastar de verdad y huchas con objetivo. Aparte de los negocios: solo lo ves tú." flip>
              <div className="mx-auto max-w-[19rem]">
                <Shot src="/conoce/movil-ahorro.webp" alt="Ahorro en el móvil: disponible, ahorrado y huchas" w={780} h={1688} className="rounded-2xl" />
              </div>
            </Stage>
          </ol>
        </section>

        {/* Con qué se conecta */}
        <section className="bg-surface">
          <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-16 sm:px-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 md:py-24">
            <h2 className="font-display text-[2.5rem] leading-[1.02] md:text-[3.25rem]">Con lo que ya usas.</h2>
            <dl className="ruled">
              {LINKS.map((l) => (
                <div key={l.name} className="grid gap-1 py-5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6">
                  <dt className="text-lg font-medium">{l.name}</dt>
                  <dd className="text-muted">{l.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Preguntas */}
        <section id="preguntas" className="mx-auto grid max-w-[1200px] scroll-mt-24 gap-10 px-4 py-16 sm:px-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 md:py-24">
          <h2 className="font-display text-[2.5rem] leading-[1.02] md:text-[3.25rem]">Preguntas.</h2>
          <div className="ruled">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="group py-2 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-md text-lg font-medium">
                  {q}<span className="text-2xl leading-none text-muted transition-transform duration-[var(--dur-short)] group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="pb-4 pr-8 text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* Cierre: una frase grande, la acción y los enlaces. */}
      <footer className="border-t border-foreground pb-safe">
        <div className="mx-auto max-w-[1200px] px-4 pb-10 pt-16 sm:px-6 md:pt-24">
          <p className="max-w-[20ch] font-display text-[2.5rem] leading-[1.02] md:text-[4rem]">Apuntar algo te cuesta menos de 5 segundos.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login?modo=crear" className={primary}>Crear cuenta gratis</Link>
          </div>
          <div className="mt-16 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 text-sm text-muted">
            <span>BiBuru</span>
            <nav className="flex gap-2" aria-label="Legal">
              <Link href="/privacidad" className="inline-flex min-h-11 items-center rounded-md px-2 hover:text-foreground">Privacidad</Link>
              <Link href="/terminos" className="inline-flex min-h-11 items-center rounded-md px-2 hover:text-foreground">Términos</Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
