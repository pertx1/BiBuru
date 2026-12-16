import { OG_SIZE, ogImage } from "@/lib/landing/og-image";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "BiBuru para centros educativos";

export default function Image() {
  return ogImage({ kicker: "Para centros educativos", title: "Emprender en redes, en clase.", line: "Una licencia por alumno para institutos, FP y programas." });
}
