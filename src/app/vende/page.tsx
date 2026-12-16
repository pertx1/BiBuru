import { Bell, Wallet } from "lucide-react";
import type { Phase } from "@/lib/launch/phase";
import { getLaunch } from "@/lib/launch/server";
import { BeforeAfter } from "@/components/landing/before-after";
import { DemoVende } from "@/components/landing/demos";
import { HeroMedia, landingMetadata, PiecePage } from "@/components/landing/piece-page";
import { Benefit, CardShot, CARDS, Duo, faqBase, MiniCards, PhoneShot, SHOTS } from "@/components/landing/ui";
import { formatEUR } from "@/lib/money";
import { FEE_SUGGESTIONS, feeForOrder } from "@/lib/orders/fees";

export const metadata = landingMetadata({
  title: "Vende sin perder pedidos · BiBuru",
  description: "Pedidos de Instagram, WhatsApp, Vinted o Wallapop en un sitio: quién te debe, recordar pago en un toque, stock que avisa y comisiones por canal.",
  path: "/vende",
});

/** Ejemplo de comisiones con las sugerencias reales de la app y el mismo cálculo que usa cada pedido. */
const SAMPLE_CENTS = 3000;
const FEE_EXAMPLE = ["Vinted", "Wallapop", "Etsy"].map((channel) => {
  const rule = FEE_SUGGESTIONS.find((f) => f.channel === channel)!;
  const fee = feeForOrder(SAMPLE_CENTS, channel, [rule]);
  return { channel, fee, net: SAMPLE_CENTS - fee };
});

const faq = (phase: Phase) => [
  ...faqBase(phase).slice(0, 2),
  { q: "¿Tengo que conectar Vinted o Wallapop?", a: "No. Apuntas cada pedido con su canal en segundos (o lo cambias de estado deslizando) y BiBuru hace las cuentas." },
  ...faqBase(phase).slice(2),
] as const;

/** Se regenera cada 5 min: la fase del lanzamiento (precios, cuenta atrás). */
export const revalidate = 300;

export default async function VendePage() {
  const { phase } = await getLaunch();
  return (
    <PiecePage
      piece="vende"
      kicker="Vende"
      title="40 pedidos en 4 chats. Cero dudas."
      lead="Cada pedido va a una lista con su canal: sabes qué falta por hacer, qué está cobrado y quién te debe."
      media={<HeroMedia demo={<DemoVende />} back={<PhoneShot shot={SHOTS.deudas} eager />} />}
      closing="Cada pedido, en su sitio. Cada euro, cobrado."
      closingSub="Crea tu cuenta y apunta el primer pedido hoy. Lo demás va saliendo."
      faq={faq(phase)}
    >
      <BeforeAfter />
      <Benefit
        eyebrow="No se te escapa un pedido"
        title="Todos tus chats, en una lista."
        text="Instagram, WhatsApp, Vinted, Wallapop o en mano: cada pedido con su canal y su estado. De un vistazo ves qué falta por hacer y qué ya está enviado."
        points={["Desliza para marcar «Cobrado» o «Enviado».", "Busca por cliente, producto, canal o fecha.", "Descárgalos en CSV cuando quieras."]}
        media={<Duo front={<PhoneShot shot={SHOTS.pedidos} />} back={<PhoneShot shot={SHOTS.stock} />} />}
      />
      <Benefit
        flip
        eyebrow="Sabes quién te debe"
        title="Cobrar sin pasar vergüenza."
        text="Lo pendiente se junta por persona y por antigüedad. «Recordar pago» te deja un mensaje amable con el importe y cómo pagarte, listo para WhatsApp, Instagram o correo."
        points={["Escribes una vez «Cómo pagarme» (Bizum, cuenta…) y va en cada recordatorio.", "Ves cuándo lo recordaste por última vez."]}
        media={<PhoneShot shot={SHOTS.deudas} className="lp-tilt-r mx-auto" />}
      />
      <Benefit
        eyebrow="Sabes cuándo reponer"
        title="El stock te avisa: «Pedir ya»."
        text="Cada pedido resta lo que usa. Cuando algo se acaba o baja del mínimo, sale en «Pedir ya» y te crea la tarea para reponerlo."
        media={<PhoneShot shot={SHOTS.stock} className="lp-tilt mx-auto" />}
      />
      <Benefit
        flip
        eyebrow="Sabes lo que de verdad ganas"
        title="Cada canal, con su comisión."
        text="Pon la comisión de cada canal y BiBuru la descuenta en cada pedido. Así ves el neto y qué canal te deja más. La app trae sugerencias para empezar; revísalas, que las plataformas las cambian."
        media={
          <div className="relative mx-auto max-w-[24rem]">
            <CardShot shot={CARDS.canales} className="w-[86%]" />
            <figure className="relative z-10 -mt-24 ml-auto w-[78%] rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-lift)] backdrop-blur-xl">
              <figcaption className="text-sm text-muted">Un pedido de {formatEUR(SAMPLE_CENTS)} con las sugerencias de la app</figcaption>
              <dl className="ruled mt-3">
                {FEE_EXAMPLE.map((r) => (
                  <div key={r.channel} className="grid grid-cols-[1fr_auto_auto] items-baseline gap-3 py-2">
                    <dt className="font-medium">{r.channel}</dt>
                    <dd className="num whitespace-nowrap text-sm text-muted">{r.fee ? `−${formatEUR(r.fee)}` : "sin comisión"}</dd>
                    <dd className="num w-20 text-right font-semibold">{formatEUR(r.net)}</dd>
                  </div>
                ))}
              </dl>
            </figure>
          </div>
        }
      />
      <div className="pb-6">
        <MiniCards items={[
          { icon: <Bell />, title: "Avisos en el móvil", text: "Se añade a tu pantalla de inicio como una app y te avisa de lo que toca hoy y de lo que se queda atrás." },
          { icon: <Wallet />, title: "Gastos y beneficio", text: "Apunta lo que gastas y mira cuánto ganas cada mes, por negocio y por canal." },
        ]} />
      </div>
    </PiecePage>
  );
}
