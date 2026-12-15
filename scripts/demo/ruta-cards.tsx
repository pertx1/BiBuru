/**
 * Ejemplos de la tarjeta «Mis números» con datos falsos (para enseñarla sin sesión):
 *   npx tsx scripts/demo/ruta-cards.tsx <carpeta>
 */
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { cardModel, CARD_SIZES, type CardFormat } from "../../src/lib/ruta/card";
import { CardImage, loadCardAssets } from "../../src/lib/ruta/card-image";

const out = process.argv[2] ?? "ruta-cards";
const samples: { file: string; format: CardFormat; hideAmounts: boolean; showName: boolean; streak: number }[] = [
  { file: "historia-importes.png", format: "story", hideAmounts: false, showName: true, streak: 23 },
  { file: "historia-solo-porcentajes.png", format: "story", hideAmounts: true, showName: false, streak: 23 },
  { file: "post-importes.png", format: "post", hideAmounts: false, showName: false, streak: 9 },
  { file: "post-solo-porcentajes.png", format: "post", hideAmounts: true, showName: true, streak: 9 },
];

async function main() {
  await mkdir(out, { recursive: true });
  const assets = await loadCardAssets();
  for (const s of samples) {
    const model = cardModel({
      label: "noviembre 2026", name: "Armario Vintage", hideAmounts: s.hideAmounts, showName: s.showName, streak: s.streak,
      current: { income: 184_250, expense: 96_310, orders: 41 }, previous: { income: 152_900, expense: 88_000, orders: 33 },
    });
    const res = new ImageResponse(<CardImage model={model} format={s.format} buru={assets.buru} />, { ...CARD_SIZES[s.format], fonts: assets.fonts });
    await writeFile(join(out, s.file), Buffer.from(await res.arrayBuffer()));
    console.log("ok", s.file);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
