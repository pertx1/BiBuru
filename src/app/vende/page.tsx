import { Bell, Percent } from "lucide-react";
import { landingMetadata, PiecePage } from "@/components/landing/piece-page";
import { DESKTOP, Feature, MiniCards, PHONE, Shot } from "@/components/landing/ui";
import { formatEUR } from "@/lib/money";
import { FEE_SUGGESTIONS, feeForOrder } from "@/lib/orders/fees";

export const metadata = landingMetadata({
  title: "Vende sin perder pedidos · BiBuru",
  description: "Pedidos de Instagram, WhatsApp, Vinted o Wallapop en un sitio: quién te debe, recordar pago en un toque, stock que avisa y comisiones por canal.",
  path: "/vende",
  image: "/conoce/movil-pedidos.webp",
});

/** Ejemplo de comisiones con las sugerencias reales de la app y el mismo cálculo que usa cada pedido. */
const SAMPLE_CENTS = 3000;
const FEE_EXAMPLE = ["Vinted", "Wallapop", "Etsy"].map((channel) => {
  const rule = FEE_SUGGESTIONS.find((f) => f.channel === channel)!;
  const fee = feeForOrder(SAMPLE_CENTS, channel, [rule]);
  return { channel, fee, net: SAMPLE_CENTS - fee };
});

export default function VendePage() {
  return (
    <PiecePage
      piece="vende"
      kicker="Vende"
      title="Tenía 40 pedidos en 4 chats…"
      lead="…y no sabía quién me había pagado. Con BiBuru cada pedido va a una lista: qué falta por hacer, qué está cobrado y quién te debe."
      media={<Shot src="/conoce/movil-pedidos.webp" alt="Lista de pedidos en el móvil, con su estado, lo cobrado y lo que te deben" {...PHONE} phone eager />}
      closing="Cada pedido, en su sitio. Cada euro, cobrado."
    >
      <Feature
        title="Todos los pedidos en un sitio."
        text="Apunta cada pedido con su canal: Instagram, WhatsApp, Vinted, Wallapop o en mano. De un vistazo ves qué falta por hacer, qué está enviado y qué está cobrado."
        points={["Desliza para marcar «Cobrado» o «Enviado».", "Busca y filtra por cliente, producto, canal o fecha.", "Descárgalos en CSV cuando quieras."]}
        media={<Shot src="/conoce/escritorio-pedidos.webp" alt="Pedidos en el ordenador, por días y con su estado" {...DESKTOP} />}
      />
      <Feature
        flip
        title="Quién me debe, sin vergüenza."
        text="Lo pendiente se junta por cliente y por antigüedad. «Recordar pago» te deja un mensaje amable con el importe y cómo pagarte, listo para WhatsApp, Instagram o correo."
        points={["Escribes una vez «Cómo pagarme» (Bizum, cuenta…) y va en cada recordatorio.", "Ves cuándo lo recordaste por última vez."]}
        media={<Shot src="/conoce/movil-deudas.webp" alt="«Quién me debe»: lo pendiente por cliente y por antigüedad" {...PHONE} phone />}
      />
      <Feature
        title="Stock que avisa: «Pedir ya»."
        text="Cada pedido resta lo que usa. Cuando algo se acaba o baja del mínimo, sale en «Pedir ya» y te crea la tarea para reponer."
        media={<Shot src="/conoce/escritorio-stock.webp" alt="Stock de un negocio con lo que hay, lo reservado y lo que hay que pedir" {...DESKTOP} />}
      />
      <section className="grid items-start gap-8 py-12 md:grid-cols-2 md:gap-16 md:py-20">
        <div className="min-w-0">
          <h2 className="font-display text-[2rem] leading-[1.05] md:text-[2.75rem]">Lo que de verdad te queda.</h2>
          <p className="mt-4 max-w-[42ch] text-lg text-muted">
            Pon la comisión de cada canal y BiBuru la descuenta en cada pedido. Así ves el neto y qué canal te deja más. La app trae sugerencias para empezar; revísalas, que las plataformas las cambian.
          </p>
        </div>
        <figure className="min-w-0 rounded-2xl border border-border bg-surface p-5">
          <figcaption className="text-sm text-muted">Ejemplo con un pedido de {formatEUR(SAMPLE_CENTS)} y las sugerencias de la app</figcaption>
          <dl className="ruled mt-4">
            {FEE_EXAMPLE.map((r) => (
              <div key={r.channel} className="grid grid-cols-[1fr_auto_auto] items-baseline gap-4 py-3">
                <dt className="text-lg font-medium">{r.channel}</dt>
                <dd className="num text-muted">−{formatEUR(r.fee)}</dd>
                <dd className="num w-20 text-right font-semibold">{formatEUR(r.net)}</dd>
              </div>
            ))}
          </dl>
        </figure>
      </section>
      <div className="pb-4">
        <MiniCards items={[
          { icon: <Bell />, title: "Avisos en el móvil", text: "Se instala como una app. Te avisa de lo que toca hoy y de lo que se queda atrás." },
          { icon: <Percent />, title: "Gastos y beneficio", text: "Apunta lo que gastas y ve cuánto ganas cada mes, por negocio y por canal." },
        ]} />
      </div>
    </PiecePage>
  );
}
