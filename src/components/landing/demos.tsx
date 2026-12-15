import { Check, Flame, MessageCircle, Sparkles } from "lucide-react";
import { Buru } from "@/components/brand/buru";
import { cn } from "@/lib/utils";
import { Phone } from "./ui";

/**
 * Mini interfaces animadas de los heros (HTML + CSS, sin vídeo ni JS): imitan pantallas reales de la app con datos de ejemplo.
 * Los bucles están en landing.css (lpv-*, lpe-*, lpc-*) y solo corren con prefers-reduced-motion: no-preference; sin animación
 * se ve el estado final. `data-play` los para cuando salen de la pantalla (motion.tsx). Para lectores, cada una es una imagen
 * con su descripción.
 */

const DEMO_H = "h-[33rem]";

function Screen({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Phone label={label} className="mx-auto">
      <div className={cn("lp-sky relative flex flex-col gap-3 p-4", DEMO_H)} aria-hidden data-play="">{children}</div>
    </Phone>
  );
}

const CHATS = [
  { dot: "lp-dot-ig", channel: "Instagram", msg: "¿Te queda la sudadera en L?", name: "Lucía M.", product: "Sudadera vintage L", total: "24,00 €", pill: "Cobrado", good: true },
  { dot: "lp-dot-wa", channel: "WhatsApp", msg: "Me quedo la chaqueta, te hago Bizum", name: "Carlos P.", product: "Chaqueta vaquera 90s", total: "32,00 €", pill: "Sin cobrar", good: false },
  { dot: "lp-dot-vi", channel: "Vinted", msg: "Pedido nuevo: Zapatillas custom 42", name: "Marta R.", product: "Zapatillas custom 42", total: "65,00 €", pill: "Cobrado", good: true },
  { dot: "lp-dot-wp", channel: "Wallapop", msg: "¿Me la mandas a Valencia?", name: "Hugo S.", product: "Gorra bordada", total: "15,00 €", pill: "Sin hacer", good: false },
] as const;

/** /vende: llegan mensajes de 4 chats, cada uno baja a la lista como pedido y el de WhatsApp pasa a «Cobrado» con la moneda. */
export function DemoVende() {
  return (
    <Screen label="Ejemplo animado: llegan pedidos por Instagram, WhatsApp, Vinted y Wallapop, se ordenan en una lista y uno pasa a «Cobrado».">
      <div className="flex items-center justify-between">
        <p className="font-display text-2xl leading-none">Pedidos</p>
        <span className="rounded-full bg-surface px-3 py-1 text-sm font-medium">Hoy · 4</span>
      </div>
      <div className="relative h-[4.25rem]">
        {CHATS.map((c, i) => (
          <div key={c.channel} className="lpv-bubble rounded-2xl border border-border bg-surface px-3 py-2 shadow-sm" data-last={i === CHATS.length - 1 ? "" : undefined} style={{ "--i": i } as React.CSSProperties}>
            <p className="flex items-center gap-1.5 text-sm text-muted"><MessageCircle className="size-3.5" aria-hidden />{c.channel}</p>
            <p className="truncate text-[15px] font-medium">{c.msg}</p>
          </div>
        ))}
      </div>
      <ul className="flex flex-col gap-2">
        {CHATS.map((c, i) => (
          <li key={c.channel} className="lpv-row flex items-center gap-3 rounded-2xl border border-border bg-surface p-3" style={{ "--i": i } as React.CSSProperties}>
            <span className={cn("lp-dot shrink-0", c.dot)} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2"><span className="truncate text-[15px] font-semibold">{c.name}</span><span className="num text-sm font-semibold">{c.total}</span></span>
              <span className="mt-0.5 flex items-center justify-between gap-2">
                <span className="truncate text-sm text-muted">{c.channel}</span>
                {i === 1 ? (
                  <span className="relative inline-grid shrink-0 [perspective:300px]">
                    <span className="lpv-paid-old col-start-1 row-start-1 rounded-full bg-[color-mix(in_srgb,#e5484d_14%,transparent)] px-2 text-sm font-medium">Sin cobrar</span>
                    <span className="lpv-paid-new col-start-1 row-start-1 rounded-full bg-[var(--color-green-soft)] px-2 text-sm font-medium text-[var(--color-green)]">Cobrado</span>
                    <span className="lpv-coin absolute -left-6 -top-1 flex size-6 items-center justify-center rounded-full bg-[#f5c542] text-xs font-bold text-[#7a5600] shadow" >€</span>
                  </span>
                ) : (
                  <span className={cn("shrink-0 rounded-full px-2 text-sm font-medium", c.good ? "bg-[var(--color-green-soft)] text-[var(--color-green)]" : "bg-fill-strong")}>{c.pill}</span>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex items-center justify-between rounded-2xl border border-border bg-surface px-3 py-2.5">
        <span className="text-sm text-muted">Todo en un sitio</span>
        <span className="text-sm font-semibold">4 chats → 1 lista</span>
      </div>
    </Screen>
  );
}

const MISSIONS = ["Escribe tu idea en una nota", "Ponle precio", "Haz 5 fotos con luz de ventana", "Pon la comisión de donde vendes"] as const;

/** /empieza: tres misiones se marcan una a una, la barra avanza, Buru salta y la racha pasa de 11 a 12 días. */
export function DemoEmpieza() {
  return (
    <Screen label="Ejemplo animado: misiones de la ruta que se marcan, la barra de progreso que avanza y la racha que sube a 12 días.">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Tu ruta</p>
          <p className="font-display text-[1.35rem] leading-tight">De la idea a tu primera venta</p>
        </div>
        <div className="lpe-hop shrink-0"><Buru size={64} mood="breathe" glow={false} /></div>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-fill"><div className="lpe-bar key-primary h-full w-full rounded-full" /></div>
      <ul className="flex flex-col gap-2">
        {MISSIONS.map((m, i) => (
          <li key={m} className="flex min-h-11 items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-1.5">
            <span className="relative flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-[var(--color-contour)]">
              <span className={cn("absolute -inset-0.5 flex items-center justify-center rounded-full bg-accent text-white", i > 0 && "lpe-check")} data-step={i > 0 ? i : undefined}>
                <Check className="size-3.5" strokeWidth={3} aria-hidden />
              </span>
            </span>
            <span className="text-[15px] font-medium leading-snug">{m}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-surface p-3">
        <Sparkles className="size-5 shrink-0 text-accent" aria-hidden />
        <span className="min-w-0 flex-1"><span className="block text-sm text-muted">Siguiente misión</span><span className="block text-[15px] font-medium">Escribe cómo te pagan</span></span>
      </div>
      <div className="mt-auto flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-fill text-accent"><Flame className="size-5" aria-hidden /></span>
        <span className="flex-1">
          <span className="block text-sm text-muted">Tu racha</span>
          <span className="flex items-baseline gap-1.5 font-display text-2xl leading-none">
            <span className="odo">1<span className="odo-col"><span className="lpe-reel flex flex-col" style={{ "--n": 2 } as React.CSSProperties}>{DIGITS}</span></span></span>
            <span>días</span>
          </span>
        </span>
        <span className="lpe-plus rounded-full bg-[var(--color-green-soft)] px-2.5 py-1 text-sm font-semibold text-[var(--color-green)]">+1 día</span>
      </div>
    </Screen>
  );
}
const DIGITS = Array.from({ length: 10 }, (_, d) => <span key={d} className="block h-[1.15em]">{d}</span>);

/** Diciembre de ejemplo (empieza en martes, 31 días): qué redes lleva cada día. */
const CAL_START = 1; // huecos antes del día 1 (lunes = 0)
const POSTS: Record<number, ("ig" | "tt")[]> = {
  2: ["ig"], 4: ["ig", "tt"], 5: ["tt"], 7: ["ig", "tt"], 9: ["tt"], 11: ["ig"], 12: ["ig", "tt"], 14: ["tt"], 15: ["ig", "tt"],
  16: ["ig"], 17: ["tt"], 19: ["ig", "tt"], 20: ["ig"], 21: ["tt"],
};
const TODAY = 15;

/** /crea: el calendario del mes se llena de puntos por red y el colchón de los próximos 7 días sube hasta estar cubierto. */
export function DemoCrea() {
  const cells = [...Array.from({ length: CAL_START }, () => 0), ...Array.from({ length: 31 }, (_, d) => d + 1)];
  let dot = 0;
  return (
    <Screen label="Ejemplo animado: el calendario de contenido se llena de puntos de Instagram y TikTok y el colchón de los próximos 7 días se completa.">
      <div className="flex items-center justify-between">
        <p className="font-display text-2xl leading-none">Contenido</p>
        <span className="rounded-full bg-surface px-3 py-1 text-sm font-medium">Mes</span>
      </div>
      <div className="rounded-2xl border border-border bg-surface p-3">
        <p className="mb-2 text-center text-[15px] font-semibold">Diciembre</p>
        <div className="grid grid-cols-7 text-center text-sm text-muted">{["L", "M", "X", "J", "V", "S", "D"].map((d) => <span key={d}>{d}</span>)}</div>
        <div className="mt-1 grid grid-cols-7 gap-y-1 text-center">
          {cells.map((d, n) => (
            <span key={n} className={cn("flex h-9 flex-col items-center justify-center gap-0.5 rounded-full text-sm", d === TODAY && "lpc-today key-primary")}>
              {d > 0 && d}
              <span className="flex h-1.5 gap-0.5">
                {(POSTS[d] ?? []).map((net) => (
                  <span key={net} className={cn("lpc-dot lp-dot !size-1.5", d === TODAY ? "bg-white" : net === "ig" ? "lp-dot-ig" : "lp-dot-tt")} style={{ "--i": dot++ } as React.CSSProperties} />
                ))}
              </span>
            </span>
          ))}
        </div>
        <p className="mt-2 flex justify-center gap-4 text-sm text-muted">
          <span className="flex items-center gap-1.5"><span className="lp-dot lp-dot-ig" />Instagram</span>
          <span className="flex items-center gap-1.5"><span className="lp-dot lp-dot-tt" />TikTok</span>
        </p>
      </div>
      <div className="mt-auto rounded-2xl border border-border bg-surface p-3">
        <div className="flex items-baseline justify-between">
          <p className="text-[15px] font-semibold">Colchón de contenido</p>
          <p className="lpc-count text-sm font-semibold text-[var(--color-green)]">7 de 7 días</p>
        </div>
        <div className="mt-3 flex items-end gap-1.5">
          {["M15", "X16", "J17", "V18", "S19", "D20", "L21"].map((d, i) => (
            <span key={d} className="flex flex-1 flex-col items-center gap-1">
              <span className="lpc-seg key-primary block h-2.5 w-full rounded-full" style={{ "--i": i } as React.CSSProperties} />
              <span className="text-xs text-muted">{d}</span>
            </span>
          ))}
        </div>
      </div>
    </Screen>
  );
}
