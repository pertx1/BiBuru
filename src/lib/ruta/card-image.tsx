/**
 * Dibujo de la tarjeta «Mis números» para `ImageResponse` (next/og, Satori): solo flexbox y estilos en línea.
 * Tema Noche con la marca biburu y Buru. Sin fotos de la persona. Fuentes Funnel (instancias estáticas TTF en `assets/ruta/`,
 * porque Satori no lee woff2 ni fuentes variables).
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { CARD_SIZES, type CardFormat, type CardModel } from "./card";

export type CardAssets = { fonts: { name: string; data: Buffer; weight: 400 | 600; style: "normal" }[]; buru: string };

let cached: Promise<CardAssets> | null = null;
/** Fuentes y Buru (una vez por proceso). */
export function loadCardAssets(): Promise<CardAssets> {
  cached ??= (async () => {
    const dir = join(process.cwd(), "assets/ruta");
    const [display, sans, sansBold, buru] = await Promise.all([
      readFile(join(dir, "FunnelDisplay-600.ttf")), readFile(join(dir, "FunnelSans-400.ttf")), readFile(join(dir, "FunnelSans-600.ttf")), readFile(join(dir, "buru.png")),
    ]);
    return {
      fonts: [
        { name: "Funnel Display", data: display, weight: 600, style: "normal" },
        { name: "Funnel Sans", data: sans, weight: 400, style: "normal" },
        { name: "Funnel Sans", data: sansBold, weight: 600, style: "normal" },
      ],
      buru: `data:image/png;base64,${buru.toString("base64")}`,
    };
  })();
  cached.catch(() => { cached = null; });
  return cached;
}

const INK = "#ffffff";
const SOFT = "#b9c8ff";
const GOOD = "#5eead4";
const BAD = "#fda4af";
const GLASS = "rgba(255,255,255,0.09)";
const LINE = "rgba(255,255,255,0.20)";

function Flame({ size }: { size: number }) {
  return (
    <div style={{ display: "flex", position: "relative", width: size * 0.8, height: size }}>
      <svg width={size * 0.8} height={size} viewBox="0 0 120 150" style={{ position: "absolute", top: 0, left: 0 }}>
        <defs>
          <linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fd2ff" /><stop offset="0.55" stopColor="#3781fc" /><stop offset="1" stopColor="#1440d0" /></linearGradient>
        </defs>
        <path d="M62 4c6 26 34 40 40 72 6 34-16 66-42 66S14 116 16 86c2-20 14-30 20-44 4 14 10 20 16 22-4-20 0-42 10-60z" fill="url(#f)" stroke="rgba(255,255,255,0.75)" strokeWidth="2" />
        <path d="M40 40c-6 10-14 20-14 36" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function Pill({ text, good }: { text: string; good: boolean | null }) {
  const color = good === null ? SOFT : good ? GOOD : BAD;
  return (
    <div style={{ display: "flex", alignSelf: "flex-start", padding: "8px 22px", borderRadius: 999, border: `2px solid ${color}`, color, fontSize: 34, fontWeight: 600 }}>{text}</div>
  );
}

/** El elemento que pinta `ImageResponse` (1080×1920 historia, 1080×1350 publicación). */
export function CardImage({ model, format, buru }: { model: CardModel; format: CardFormat; buru: string }) {
  const { width, height } = CARD_SIZES[format];
  const story = format === "story";
  const pad = story ? 88 : 72;
  const valueSize = (v: string) => (model.hideAmounts ? 118 : v.length > 11 ? 84 : v.length > 8 ? 100 : 118) * (story ? 1 : 0.72);
  return (
    <div style={{
      width, height, display: "flex", flexDirection: "column", padding: pad, color: INK, fontFamily: "Funnel Sans",
      backgroundColor: "#0a1a4a",
      backgroundImage: "radial-gradient(circle at 85% 8%, rgba(92,155,255,0.55), rgba(92,155,255,0) 45%), radial-gradient(circle at 0% 100%, rgba(25,81,252,0.75), rgba(25,81,252,0) 55%), linear-gradient(165deg, #0a1a4a 0%, #0f2468 55%, #13308f 100%)",
    }}>
      {/* Marca */}
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori solo entiende <img> */}
        <img src={buru} width={story ? 128 : 104} height={story ? 128 : 104} alt="" />
        <div style={{ display: "flex", fontFamily: "Funnel Display", fontSize: story ? 68 : 56, letterSpacing: -1 }}>biburu</div>
      </div>

      {/* Título */}
      <div style={{ display: "flex", flexDirection: "column", marginTop: story ? 72 : 40 }}>
        <div style={{ display: "flex", fontFamily: "Funnel Display", fontSize: story ? 128 : 96, lineHeight: 1, letterSpacing: -3 }}>{model.title}</div>
        <div style={{ display: "flex", marginTop: 18, fontSize: story ? 42 : 36, color: SOFT }}>{model.name ? `${model.name} · ${model.period}` : model.period}</div>
      </div>

      {/* Cifras */}
      <div style={{ display: "flex", flexDirection: story ? "column" : "row", flexWrap: "wrap", gap: story ? 28 : 24, marginTop: story ? 72 : 44 }}>
        {model.metrics.map((m) => (
          <div key={m.label} style={{
            display: "flex", flexDirection: "column", gap: 10, padding: story ? "36px 44px" : "28px 32px", borderRadius: 44, backgroundColor: GLASS, border: `2px solid ${LINE}`,
            width: story ? width - pad * 2 : (width - pad * 2 - 24) / 2,
          }}>
            <div style={{ display: "flex", fontSize: story ? 38 : 32, color: SOFT }}>{m.label}</div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20 }}>
              <div style={{ display: "flex", fontFamily: "Funnel Display", fontSize: valueSize(m.value), lineHeight: 1, letterSpacing: -2, color: model.hideAmounts ? (m.good === null ? INK : m.good ? GOOD : BAD) : INK }}>{m.value}</div>
              {m.delta && story && <Pill text={m.delta} good={m.good} />}
            </div>
            {m.delta && !story && <Pill text={m.delta} good={m.good} />}
          </div>
        ))}
        {/* Racha (en la publicación ocupa la cuarta casilla) */}
        <div style={{
          display: "flex", alignItems: "center", gap: 28, padding: story ? "30px 44px" : "24px 32px", borderRadius: 44, border: `2px solid ${LINE}`,
          backgroundColor: "rgba(25,81,252,0.35)", width: story ? width - pad * 2 : (width - pad * 2 - 24) / 2,
        }}>
          <Flame size={story ? 150 : 120} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontFamily: "Funnel Display", fontSize: story ? 96 : 72, lineHeight: 1 }}>{model.streak}</div>
            <div style={{ display: "flex", fontSize: story ? 36 : 30, color: SOFT }}>{model.streakLabel}</div>
          </div>
        </div>
      </div>

      {/* Pie */}
      <div style={{ display: "flex", marginTop: "auto", justifyContent: "space-between", alignItems: "flex-end", fontSize: story ? 34 : 28, color: SOFT }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex" }}>{model.hideAmounts ? "Comparado con el periodo anterior" : "Cifras reales, apuntadas a diario"}</div>
          <div style={{ display: "flex", color: INK, fontWeight: 600 }}>Llevo mis números con biburu</div>
        </div>
      </div>
    </div>
  );
}
