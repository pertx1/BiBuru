import { CalcPage } from "@/components/calculators/calc-page";
import { CollabCalculator } from "@/components/calculators/collab-calculator";
import { landingMetadata } from "@/components/landing/piece-page";
import { param } from "@/lib/calculators/common";
import { ER_MAX_FACTOR, ER_MIN_FACTOR, FLOOR_CENTS, FORMATS, NETWORKS, REFERENCE_ER_BP, SPREAD, UGC_LEVELS, USAGE } from "@/lib/calculators/collab";
import { formatEUR } from "@/lib/money";

export const metadata = landingMetadata({
  title: "¿Cuánto cobro por una publicación o un UGC? · Calculadora orientativa",
  description: "Un rango orientativo según seguidores, interacción, red, formato y derechos de uso, con la fórmula y sus fuentes a la vista.",
  path: "/calculadoras/precio-colaboracion",
});

type SP = Promise<Record<string, string | string[] | undefined>>;
const pct = (bp: number) => `${(bp / 100).toLocaleString("es-ES")} %`;

/** Fuentes públicas citadas (consultadas el 16/12/2026). */
const SOURCES = [
  { href: "https://blog.hootsuite.com/influencer-pricing/", label: "Hootsuite, «Influencer rates» (16/03/2026)", what: "la referencia de 100 $ por cada 10.000 seguidores y los rangos por tamaño de cuenta y red" },
  { href: "https://www.socialinsider.io/social-media-benchmarks", label: "Socialinsider, «Social media benchmarks» (2026)", what: "la interacción por seguidores es varias veces mayor en TikTok que en Instagram (cuentas de marca); nuestras referencias por red parten de ahí" },
  { href: "https://billo.app/blog/ugc-rates/", label: "Billo, «UGC rates» (27/11/2026)", what: "los precios de UGC por experiencia (según la guía de tarifas 2026 de Freelance Nation) y los porcentajes de derechos de uso (los de 30 días y «para siempre», según los «2026 usage rights benchmarks» de Gigapay; el de 12 meses lo da Billo sin citar fuente)" },
] as const;

export default async function ColaboracionPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const keys = ["red", "formato", "seg", "inter", "derechos", "nivel"] as const;
  const initial = Object.fromEntries(keys.map((k) => [k, param(sp, k, 14)])) as Record<(typeof keys)[number], string>;
  return (
    <CalcPage id="precio-colaboracion" title="¿Cuánto cobro por una publicación o un UGC?" closing="Lleva tus colaboraciones y lo que cobras en un sitio."
      lead="Un rango orientativo para no quedarte corto (ni pasarte) cuando una marca te escribe. Con la cuenta a la vista y sus fuentes."
      how={<>
        <p><strong>Es orientativo.</strong> No hay una tarifa oficial: cada marca, nicho y país paga distinto. Úsalo como punto de partida para negociar.</p>
        <p><strong>Publicación en tu cuenta.</strong> Partimos de una referencia muy usada: <strong>100 € por cada 10.000 seguidores</strong> (es en dólares; aquí 1 $ ≈ 1 € para no dar falsa precisión). Luego lo ajustamos por tu interacción frente a una referencia por red ({NETWORKS.map((n) => `${n.label} ${pct(REFERENCE_ER_BP[n.id])}`).join(", ")}: en TikTok la interacción suele ser varias veces la de Instagram) (entre ×{String(ER_MIN_FACTOR).replace(".", ",")} y ×{ER_MAX_FACTOR}) y por formato: {FORMATS.filter((f) => f.id !== "ugc").map((f) => `${f.label.toLowerCase()} ×${String(f.factor).replace(".", ",")}`).join(", ")}. Nunca menos de {formatEUR(FLOOR_CENTS)}. El rango es ±{SPREAD * 100} % alrededor de esa cifra.</p>
        <p><strong>UGC</strong> (vídeo para que la marca lo use, sin publicarlo en tu cuenta): no cuentan tus seguidores. {UGC_LEVELS.map((l) => `${l.label}: ${formatEUR(l.low)}–${formatEUR(l.high)}`).join("; ")} por vídeo.</p>
        <p><strong>Derechos de uso</strong> (que la marca lo use en anuncios, en su web o durante más tiempo) se suman como un porcentaje de la tarifa: {USAGE.filter((u) => u.highBp).map((u) => `${u.label.toLowerCase()} +${pct(u.lowBp)}–${pct(u.highBp)}`).join("; ")}.</p>
        <p>Las historias solo cuentan en Instagram y el vídeo largo solo en YouTube. El extremo bajo del rango nunca baja del mínimo.</p>
        <p>Lo que es nuestro y no sale de las fuentes: la interacción de referencia de cada red, los multiplicadores por formato y el ±{SPREAD * 100} %.</p>
        <div>
          <p className="font-medium text-foreground">Fuentes</p>
          <ul className="mt-2 flex list-disc flex-col gap-2 pl-5 text-base">
            {SOURCES.map((s) => <li key={s.href}><a href={s.href} rel="noopener noreferrer" target="_blank">{s.label}</a>: {s.what}.</li>)}
          </ul>
        </div>
      </>}>
      <CollabCalculator initial={initial} />
    </CalcPage>
  );
}
