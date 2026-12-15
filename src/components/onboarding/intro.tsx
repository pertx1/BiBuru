"use client";

import { Camera, Flag, Flame, Moon, Receipt, Wallet, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Buru } from "./buru";
import { Dots, Ghost, Primary } from "./ui";

export const INTRO_SLIDES = 4;
/** Escena de cada diapositiva: azul total (002), órbita de noche (003), Buru asomado (008, tema del sistema), noche (010). */
export const INTRO_SCENES = ["blue", "night", null, "night"] as const;

/** Frase que sube palabra a palabra desde el desenfoque (097). Las palabras de `hl` van resaltadas. */
function Cascade({ text, hl, hlClass }: { text: string; hl: string; hlClass: string }) {
  const [before, after] = text.split(hl);
  const words = [...before.split(/(?<= )/).filter(Boolean).map((w) => ({ w, on: false })), ...hl.split(/(?<= )/).map((w) => ({ w, on: true })), ...(after ?? "").split(/(?<= )/).filter(Boolean).map((w) => ({ w, on: false }))];
  return (
    <>
      {words.map((x, i) => <span key={i} className={cn("ob-word", x.on && hlClass)} style={{ "--i": i } as React.CSSProperties}>{x.w}</span>)}
    </>
  );
}

const ORBIT: { icon: LucideIcon; text: string; num?: string; pos: string }[] = [
  { icon: Receipt, text: "Pedido por Instagram", num: "45,00 €", pos: "left-0 top-6" },
  { icon: Flag, text: "Primera misión", pos: "right-0 top-24" },
  { icon: Camera, text: "Reel · jueves", pos: "left-0 top-[15.5rem]" },
  { icon: Wallet, text: "Me deben", num: "40,00 €", pos: "right-0 top-[19.5rem]" },
  { icon: Flame, text: "Racha", num: "5 días", pos: "left-16 bottom-0" },
];

/** Bienvenida: cuatro diapositivas, cada una con su escena. Se pasan con los botones o deslizando. */
export function Intro({ i, setI, onDone, nowTime }: { i: number; setI: (n: number) => void; onDone: () => void; nowTime: string }) {
  const start = useRef<number | null>(null);
  const [look, setLook] = useState<{ x: number; y: number } | null>({ x: 0, y: -0.6 });
  const last = i === INTRO_SLIDES - 1;
  const nextSlide = () => (last ? onDone() : setI(i + 1));

  return (
    <div className="relative flex flex-1 flex-col touch-pan-y select-none"
      onPointerDown={(e) => { start.current = e.clientX; }}
      onPointerMove={(e) => { if (i === 2) setLook({ x: Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1)), y: Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1.4)) }); }}
      onPointerUp={(e) => { const d = start.current === null ? 0 : e.clientX - start.current; start.current = null; if (d < -60) nextSlide(); else if (d > 60 && i > 0) setI(i - 1); }}>
      <div key={i} className="ob-fade-scale flex flex-1 flex-col">
        {i === 0 && (
          <div className="relative flex flex-1 flex-col pt-14 text-white">
            <p className="num text-sm text-white/75">1 / {INTRO_SLIDES}</p>
            <h1 className="mt-4 font-display text-[3.1rem] leading-[0.98]"><Cascade text="Gana dinero en redes, aunque empieces hoy." hl="aunque empieces hoy." hlClass="text-[#a9e4ff]" /></h1>
            <p className="ob-rise mt-5 max-w-[19rem] text-[1.05rem] leading-snug text-white/85" style={{ "--i": 7 } as React.CSSProperties}>Tus pedidos, tu contenido y tu dinero en un sitio. Y si empiezas de cero, te guío paso a paso.</p>
            <div className="pointer-events-none absolute -right-12 -bottom-2">
              <span className="ob-halo absolute inset-6 rounded-full bg-[radial-gradient(closest-side,rgb(169_228_255/0.55),transparent)]" aria-hidden />
              <div className="ob-drop"><Buru size={250} priority glow={false} /></div>
            </div>
          </div>
        )}
        {i === 1 && (
          <div className="flex flex-1 flex-col pt-10">
            <div className="relative mx-auto h-[24rem] w-full max-w-[22rem]">
              <span className="absolute top-1/2 left-1/2 size-[22rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[rgb(143_176_255/0.16)]" aria-hidden />
              <span className="ob-orbit absolute top-1/2 left-1/2 -mt-[7.5rem] -ml-[7.5rem] size-[15rem] rounded-full border border-dashed border-[rgb(143_176_255/0.35)]" aria-hidden><span className="absolute -top-1 left-1/2 size-2 rounded-full bg-[#9fe1ff] shadow-[0_0_10px_#5cc8ff]" /></span>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"><div className="ob-float"><Buru size={150} priority /></div></div>
              {ORBIT.map((o, k) => (
                <div key={o.text} className={cn("ob-piece ob-night-card absolute flex items-center gap-2 rounded-2xl px-3 py-2 text-[0.82rem] font-medium whitespace-nowrap", o.pos)} style={{ "--i": k + 2 } as React.CSSProperties}>
                  <o.icon className="size-4 text-[#86abff]" aria-hidden />{o.text}{o.num && <span className="num text-[#9fe1ff]">{o.num}</span>}
                </div>
              ))}
            </div>
            <div className="mt-auto pt-6 text-center">
              <h1 className="font-display text-[2.2rem] leading-[1.04]"><Cascade text="Empieza, vende y crea. Todo en orden" hl="Todo en orden" hlClass="text-[#86abff]" /></h1>
              <p className="mt-2 text-muted">Tus misiones, tus pedidos de todos los chats y tus vídeos, alrededor de Buru.</p>
            </div>
          </div>
        )}
        {i === 2 && (
          <div className="relative flex flex-1 flex-col pt-14 text-center">
            <h1 className="font-display text-[2.35rem] leading-[1.05]"><Cascade text="Hola. Soy Buru y no se me olvida nada." hl="no se me olvida nada." hlClass="text-accent" /></h1>
            <p className="mt-3 text-muted">Ni un pedido, ni un vídeo, ni quién te debe.</p>
            <span className="ob-piece absolute top-[12.5rem] right-2 rotate-6 rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm font-semibold" style={{ "--i": 6 } as React.CSSProperties}>¡Holaaa!</span>
            <div className="pointer-events-none absolute -bottom-40 left-1/2 -ml-[13rem]">
              <div className="ob-drop"><Buru size={416} look={look} priority /></div>
            </div>
          </div>
        )}
        {i === 3 && (
          <div className="relative flex flex-1 flex-col pt-10 text-center">
            <Moon className="absolute top-8 right-0 size-7 text-[#bcd5ff]" aria-hidden />
            <div className="mx-auto mt-14"><Buru size={170} mood="sleep" priority /></div>
            <h1 className="mt-10 font-display text-[2.1rem] leading-[1.06]"><Cascade text="Mientras duermes, Buru lo deja listo" hl="Buru lo deja listo" hlClass="text-[#86abff]" /></h1>
            <p className="mt-2 text-muted">A las {nowTime} tienes tu día ordenado.</p>
            <div className="ob-notif ob-night-card mt-8 flex items-start gap-3 rounded-2xl p-3.5 text-left" style={{ animationDelay: "700ms" }}>
              <Buru size={34} mood="still" glow={false} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="flex justify-between font-semibold">Buru · Tu día <span className="num font-normal text-muted">{nowTime}</span></p>
                <p className="text-muted">3 tareas, 2 pedidos sin hacer y Jon te debe 40,00 €.</p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className={cn("sticky bottom-0 z-10 flex flex-col gap-3 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]", i === 2 && "-mx-1 mb-3 rounded-[28px] border border-border bg-surface px-4 pt-4 pb-3")}>
        <Dots n={INTRO_SLIDES} i={i} light={i === 0} />
        {i === 0 ? (
          <div className="flex gap-3">
            <button type="button" onClick={onDone} className="ob-blue-ghost min-h-14 rounded-full px-6 font-semibold">Saltar</button>
            <button type="button" onClick={nextSlide} className="ob-white-key min-h-14 flex-1 rounded-full text-base font-semibold active:scale-[0.98]">Siguiente</button>
          </div>
        ) : (
          <>
            <Primary onClick={nextSlide}>{last ? "Empezar" : "Siguiente"}</Primary>
            {!last && <Ghost onClick={onDone}>Saltar</Ghost>}
          </>
        )}
      </div>
    </div>
  );
}
