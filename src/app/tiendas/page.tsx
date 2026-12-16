import Link from "next/link";
import { ArrowRight, BadgeEuro, Bot, Calculator, Link2, UserRoundCheck } from "lucide-react";
import { CalcCards } from "@/components/calculators/calc-page";
import { PieceCards, SiteFooter, SiteHeader } from "@/components/landing/chrome";
import { HeroMedia, landingMetadata, Hero } from "@/components/landing/piece-page";
import { Benefit, CardShot, CARDS, Container, Duo, faqBase, FaqSection, MiniCards, Phone, PhoneShot, SHOTS } from "@/components/landing/ui";
import { formatEUR } from "@/lib/money";
import { FEE_SUGGESTIONS, feeForOrder } from "@/lib/orders/fees";
import { cn } from "@/lib/utils";

export const metadata = landingMetadata({
  title: "BiBuru para tiendas online y Shopify · pedidos, beneficio y contenido",
  description: "Tu tienda online, tus pedidos de redes y tu contenido en un sitio. Importa los pedidos de Shopify, mira el beneficio real con comisiones, controla el stock y programa tus publicaciones.",
  path: "/tiendas",
});

/** Un pedido de ejemplo con la sugerencia real de comisión de Shopify y el mismo cálculo que cada pedido de la app. */
const SAMPLE = 4995;
const SHOPIFY = FEE_SUGGESTIONS.find((f) => f.channel === "Shopify")!;
const SAMPLE_FEE = feeForOrder(SAMPLE, "Shopify", [SHOPIFY]);

/** Vista previa de la importación (datos de ejemplo): lo que se ve al subir el CSV de Shopify. */
const ROWS = [
  { n: "#1043", who: "Lucía M.", what: "Taza esmaltada ×2 + envío", total: "34,95 €", paid: true, st: "Enviado" },
  { n: "#1044", who: "Marc S.", what: "Vela de soja «Higo»", total: "18,50 €", paid: false, st: "Sin hacer" },
  { n: "#1045", who: "Ana R.", what: "3 líneas", total: "62,00 €", paid: true, st: "Enviado" },
  { n: "#1046", who: "Jon D.", what: "Lámina A3", total: "29,00 €", paid: true, st: "Sin hacer" },
] as const;

function ImportPreview() {
  return (
    <Phone label="Ejemplo: vista previa de la importación de pedidos de Shopify, con los repetidos marcados" className="mx-auto">
      <div className="lp-sky flex h-[33rem] flex-col gap-3 p-4" aria-hidden>
        <p className="text-sm text-muted">Importar pedidos</p>
        <p className="font-display text-[1.6rem] leading-tight">128 pedidos para importar</p>
        <p className="text-sm text-muted">Export de Shopify · <span className="num">3.412,50 €</span> en ventas</p>
        <p className="rounded-2xl border border-border bg-surface px-3 py-2 text-sm">12 ya estaban importados: se saltan.</p>
        <ul className="flex flex-col gap-2">
          {ROWS.map((r) => (
            <li key={r.n} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3">
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold"><span className="num">{r.n}</span> · {r.who}</span>
                <span className="block truncate text-sm text-muted">{r.st} · {r.what}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="num block text-sm font-semibold">{r.total}</span>
                <span className={cn("block text-xs", r.paid ? "text-[var(--color-green)]" : "text-muted")}>{r.paid ? "Cobrado" : "Pendiente"}</span>
              </span>
            </li>
          ))}
        </ul>
        <span className="key-primary mt-auto flex min-h-12 items-center justify-center rounded-full font-semibold">Importar 128 pedidos</span>
      </div>
    </Phone>
  );
}

const FAQ = [
  { q: "¿Se conecta solo con Shopify?", a: "Todavía no hay conexión automática. Exportas los pedidos desde Shopify (Pedidos → Exportar → CSV) y los subes en Vender › Importar. Los que ya estaban se saltan, así que puedes repetirlo cuando quieras." },
  { q: "¿Y si mi tienda no es Shopify?", a: "Sirve cualquier CSV con un pedido (o una línea) por fila: eliges qué columna es el número, la fecha, el producto, el precio o si está pagado." },
  { q: "¿Descuenta el stock lo que importo?", a: "No: lo importado son ventas que ya pasaron, así que no toca el stock. Los pedidos nuevos que apuntes en BiBuru sí lo descuentan." },
  ...faqBase().slice(1, 2),
  ...faqBase().slice(3, 4),
] as const;

/** Se regenera cada 5 min: la franja del lanzamiento (cuenta atrás) de la cabecera. */
export const revalidate = 300;

export default function TiendasPage() {
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader campaign="tiendas" />
      <main>
        <Hero campaign="tiendas" kicker="Para tiendas online" title="Tu tienda, tus redes y tu dinero en un sitio."
          lead="Junta los pedidos de Shopify con los que te llegan por Instagram o WhatsApp, mira lo que ganas de verdad y programa tu contenido."
          secondary={{ href: "/calculadoras/beneficio", label: "Calcula tu beneficio" }}
          media={<HeroMedia demo={<ImportPreview />} back={<PhoneShot shot={SHOTS.pedidos} eager />} />} />

        <Container>
          <Benefit
            eyebrow="Importa tus pedidos"
            title="Shopify y tus chats, en una sola lista."
            text="Sube el CSV de pedidos tal como sale de Shopify. Cada pedido llega con sus líneas, el envío, su estado y si está cobrado. Y los de Instagram, WhatsApp o Vinted van a la misma lista."
            points={["Hasta 2.000 pedidos por archivo, con vista previa antes de confirmar.", "Los repetidos (mismo número) se saltan: importa cada semana sin miedo.", "También vale un CSV de cualquier otro sitio, eligiendo las columnas."]}
            media={<Duo front={<PhoneShot shot={SHOTS.pedidos} />} back={<PhoneShot shot={SHOTS.deudas} />} />}
          />
          <Benefit
            flip
            eyebrow="Beneficio real"
            title="Lo que te queda, con comisiones."
            text="Pon la comisión de cada canal y se descuenta en cada pedido, también en los importados. Si apuntas el coste de cada producto, ves el beneficio de verdad y qué canal te deja más."
            media={
              <div className="relative mx-auto max-w-[24rem]">
                <CardShot shot={CARDS.canales} className="w-[86%]" />
                <figure className="relative z-10 -mt-24 ml-auto w-[78%] rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-lift)] backdrop-blur-xl">
                  <figcaption className="text-sm text-muted">Un pedido de {formatEUR(SAMPLE)} en Shopify con la sugerencia de la app</figcaption>
                  <dl className="ruled mt-3">
                    <div className="flex items-baseline justify-between gap-3 py-2"><dt>Comisión ({SHOPIFY.note.split(",")[0]})</dt><dd className="num whitespace-nowrap text-muted">−{formatEUR(SAMPLE_FEE)}</dd></div>
                    <div className="flex items-baseline justify-between gap-3 py-2"><dt className="font-medium">Te llega</dt><dd className="num font-semibold">{formatEUR(SAMPLE - SAMPLE_FEE)}</dd></div>
                  </dl>
                </figure>
              </div>
            }
          />
          <Benefit
            eyebrow="Stock sin sustos"
            title="Sabes qué reponer antes de quedarte sin."
            text="Cada pedido nuevo resta lo que usa. Cuando algo se acaba o baja del mínimo, sale en «Pedir ya» y te crea la tarea para reponerlo."
            media={<PhoneShot shot={SHOTS.stock} className="lp-tilt mx-auto" />}
          />
          <Benefit
            flip
            eyebrow="Contenido que vende"
            title="Programa tus publicaciones y mira qué funcionó."
            text="Calendario con un punto por red, colchón de contenido para no quedarte en blanco y publicaciones programadas en Instagram y TikTok. Después, qué publicación funcionó mejor."
            media={<PhoneShot shot={SHOTS.redes} className="lp-tilt-r mx-auto" />}
            link={{ href: "/crea", label: "Más sobre Crea" }}
          />
          <div className="pb-6">
            <MiniCards items={[
              { icon: <UserRoundCheck />, title: "Quién te debe", text: "Lo pendiente por persona y antigüedad, y «Recordar pago» listo para WhatsApp, Instagram o correo." },
              { icon: <BadgeEuro />, title: "Gastos y beneficio por mes", text: "Apunta lo que gastas (también lo que se reparte entre negocios) y mira cuánto ganas cada mes." },
              { icon: <Link2 />, title: "Un enlace para tu bio", text: "Una página con lo que vendes para poner en Instagram o TikTok." },
              { icon: <Bot />, title: "Conecta tu asistente de IA", text: "Pregunta por tus pedidos, tus ventas o tu stock desde tu asistente de IA." },
            ]} />
          </div>
        </Container>

        <Container className="py-14 md:py-20">
          <div className="flex items-end justify-between gap-4" data-reveal="">
            <h2 className="max-w-[20ch] font-display text-[2.125rem] leading-[1.04] md:text-[3rem]">Haz las cuentas antes de vender.</h2>
            <Link href="/calculadoras" className="hidden min-h-11 shrink-0 items-center gap-1 font-semibold text-accent sm:inline-flex">Todas <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
          <p className="mt-3 flex max-w-[46ch] items-center gap-2 text-lg text-muted" data-reveal=""><Calculator className="size-5 shrink-0 text-accent" aria-hidden />Gratis y sin registro.</p>
          <div className="mt-8"><CalcCards except="precio-colaboracion" /></div>
        </Container>

        <Container className="pb-6">
          <h2 className="max-w-[20ch] font-display text-[2.125rem] leading-[1.04] md:text-[3rem]" data-reveal="">Y todo en la misma app.</h2>
          <div className="mt-8"><PieceCards withTest /></div>
        </Container>

        <FaqSection items={FAQ} />
      </main>
      <SiteFooter line="Tu tienda y tus redes, por fin juntas." sub="Crea tu cuenta, importa tus pedidos de Shopify y mira tu beneficio real hoy." campaign="tiendas" secondary={{ href: "/calculadoras/beneficio", label: "Calcula tu beneficio" }} />
    </div>
  );
}
