import { OG_SIZE, ogImage } from "@/lib/landing/og-image";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Calculadoras gratis de BiBuru";

export default function Image() {
  return ogImage({ kicker: "Calculadoras gratis", title: "Las cuentas, antes de vender.", line: "Lo que ganas, a cuánto vender y cuánto cobrar." });
}
