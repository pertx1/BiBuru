"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

export type BuruMood = "breathe" | "surprise" | "think" | "sleep" | "offline" | "still";

/**
 * Buru vivo (animaciones-a), común a toda la app: respira (001) y parpadea (002) siempre; puede mirar hacia un punto
 * (007, `look` de −1 a 1), sorprenderse (008, un brinco al montar), pensar (010, con `<Thinking />` al lado), dormir (006)
 * o quedarse sin conexión (009: gris y meciéndose). `tint`: color de su perfil (047, «Buru se viste del color»).
 * Todo con transform/opacity (el gris de «offline» es un filtro fijo); con reduced-motion se queda quieto.
 * La imagen está descentrada: el cuerpo se corre un 11 % para que quede en medio. Debajo de ~48 px usa `mood="still"` o
 * deja solo el parpadeo (los ojos de 007/008 se dibujan a partir de ~120 px).
 */
export function Buru({ size, mood = "breathe", look, tint, className, priority, glow = true }: {
  size: number; mood?: BuruMood; look?: { x: number; y: number } | null; tint?: string | null; className?: string; priority?: boolean; glow?: boolean;
}) {
  const filter = tint ? tintFilter(tint) : undefined;
  return (
    <div className={cn("ob-buru shrink-0", mood === "breathe" && "ob-breathe", mood === "think" && "ob-think", mood === "sleep" && "ob-asleep", mood === "surprise" && "ob-surprise", mood === "offline" && "buru-offline", mood !== "sleep" && "ob-blink", className)}
      style={{ width: size, height: size }} role="img" aria-label="Buru">
      <div className="ob-body" style={{ filter: [glow && mood !== "offline" ? `drop-shadow(0 ${Math.round(size * 0.08)}px ${Math.round(size * 0.14)}px rgb(25 81 252 / 0.35))` : "", mood === "offline" ? "grayscale(0.9) brightness(0.95)" : "", filter ?? ""].join(" ").trim() || undefined }}>
        <Image src="/brand/buru.webp" alt="" width={512} height={512} priority={priority} sizes={`${size}px`} />
        {look && (
          <>
            <span className="ob-cover l" /><span className="ob-cover r" />
            <span className="ob-eyes" style={{ transform: `translate(${(look.x * size * 0.03).toFixed(1)}px, ${(look.y * size * 0.025).toFixed(1)}px)` }}>
              <span className="ob-eye l" /><span className="ob-eye r" />
            </span>
          </>
        )}
        {mood === "surprise" && !look && <span className="ob-eyes"><span className="ob-eye l" /><span className="ob-eye r" /></span>}
        <span className="ob-lid l" /><span className="ob-lid r" />
      </div>
      {mood === "sleep" && [0, 1, 2].map((i) => <span key={i} className="ob-zeta" style={{ "--i": i } as React.CSSProperties} aria-hidden>z</span>)}
    </div>
  );
}

/** Tres gotas que rebotan mientras Buru piensa (010). */
export function Thinking() {
  return (
    <span className="flex gap-2" aria-hidden>
      {[0, 1, 2].map((i) => <i key={i} className="ob-drip" style={{ "--i": i } as React.CSSProperties} />)}
    </span>
  );
}

/**
 * Filtro que «viste» a Buru (azul de origen, tono ≈ 225°) del color elegido: gira el tono y, para los oscuros, lo apaga.
 * Puro y aproximado: es un adorno, no una conversión de color exacta.
 */
export function tintFilter(hex: string): string | undefined {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return undefined;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (l < 0.2) return "saturate(0.6) brightness(0.55)";
  if (max - min < 0.08) return `grayscale(0.85) brightness(${l < 0.3 ? 0.55 : 1})`;
  let h = 0;
  if (max === r) h = ((g - b) / (max - min)) % 6;
  else if (max === g) h = (b - r) / (max - min) + 2;
  else h = (r - g) / (max - min) + 4;
  const hue = Math.round(h * 60 + 360) % 360;
  const delta = hue - 225;
  if (Math.abs(delta) < 6) return undefined;
  return `hue-rotate(${delta}deg) saturate(1.25)${l < 0.3 ? " brightness(0.6)" : ""}`;
}
