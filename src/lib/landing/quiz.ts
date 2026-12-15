/**
 * Test público «¿Qué negocio de redes te va?» (/test). Lógica pura y sin Zod: la usa el componente de cliente.
 * Seis preguntas de una opción; cada respuesta suma puntos a tipos de negocio del catálogo del onboarding.
 * Gana el que más suma; si empatan, el primero de RESULT_KINDS (orden fijo: el resultado no cambia entre recargas).
 * No se guarda nada: el resultado va en la URL (`/test?r=<tipo>`) para poder compartirlo.
 * La ruta y las misiones del resultado se calculan en el servidor (`result.ts`) para no meter las misiones en el cliente.
 */
import type { Kind } from "@/lib/onboarding/catalog";

/** Tipos que puede dar el test: los del catálogo que se montan desde las redes (sin tienda física, agencia ni «otra cosa»). */
export const RESULT_KINDS = ["resale", "custom_made", "digital", "custom_apparel", "photo_video", "services", "ugc", "creator"] as const satisfies readonly Kind[];
export type ResultKind = (typeof RESULT_KINDS)[number];

export type QuizOption = { id: string; label: string; score: Partial<Record<ResultKind, number>> };
export type QuizQuestion = { id: string; title: string; hint?: string; options: QuizOption[] };

export const QUESTIONS: QuizQuestion[] = [
  {
    id: "skill", title: "¿Qué se te da bien?", hint: "Lo que haces sin que te cueste.",
    options: [
      { id: "eye", label: "Encontrar cosas buenas y baratas", score: { resale: 3, custom_apparel: 1 } },
      { id: "hands", label: "Hacer cosas con las manos", score: { custom_made: 3, custom_apparel: 1 } },
      { id: "design", label: "Diseñar en el ordenador o el móvil", score: { digital: 3, custom_apparel: 2 } },
      { id: "camera", label: "Hacer fotos y vídeos", score: { photo_video: 3, ugc: 2 } },
      { id: "talk", label: "Contar cosas y enrollarme", score: { creator: 3, ugc: 1 } },
      { id: "teach", label: "Explicar o ayudar con algo que sé", score: { services: 3, digital: 1, creator: 1 } },
    ],
  },
  {
    id: "what", title: "¿Qué te tira más?",
    options: [
      { id: "things", label: "Vender cosas", score: { resale: 2, custom_made: 2, custom_apparel: 2, digital: 1 } },
      { id: "services", label: "Hacer encargos para otros", score: { services: 2, photo_video: 2, ugc: 2 } },
      { id: "content", label: "Crear contenido", score: { creator: 3, ugc: 1 } },
    ],
  },
  {
    id: "time", title: "¿Cuánto tiempo tienes a la semana?", hint: "Con clase, curro o lo que tengas.",
    options: [
      { id: "low", label: "Menos de 3 horas", score: { digital: 2, resale: 1 } },
      { id: "mid", label: "Entre 3 y 8 horas", score: { resale: 1, custom_made: 1, ugc: 1, creator: 1 } },
      { id: "high", label: "Más de 8 horas", score: { creator: 1, services: 1, photo_video: 1, custom_apparel: 1 } },
    ],
  },
  {
    id: "money", title: "¿Con cuánto dinero empezarías?",
    options: [
      { id: "zero", label: "Con nada", score: { resale: 2, services: 1, creator: 1, ugc: 1, digital: 1, custom_apparel: -2, custom_made: -1 } },
      { id: "little", label: "Hasta 50 €", score: { resale: 1, custom_made: 1, digital: 1 } },
      { id: "some", label: "Hasta 200 €", score: { custom_apparel: 2, custom_made: 1, photo_video: 1 } },
      { id: "more", label: "Más de 200 €", score: { custom_apparel: 2, photo_video: 1 } },
    ],
  },
  {
    id: "camera", title: "¿Te ves saliendo en cámara?",
    options: [
      { id: "yes", label: "Sí, sin problema", score: { creator: 2, ugc: 2 } },
      { id: "maybe", label: "Solo las manos o la voz", score: { ugc: 1, custom_made: 1, digital: 1 } },
      { id: "no", label: "Prefiero que no", score: { resale: 1, digital: 1, photo_video: 1, services: 1, creator: -2, ugc: -2 } },
    ],
  },
  {
    id: "drive", title: "¿Qué te motiva más?",
    options: [
      { id: "fast", label: "Ganar algo ya, aunque sea poco", score: { resale: 2, services: 2 } },
      { id: "grow", label: "Algo que crezca con el tiempo", score: { digital: 2, creator: 2 } },
      { id: "style", label: "Que lleve mi estilo", score: { custom_made: 2, custom_apparel: 2 } },
      { id: "brands", label: "Trabajar con marcas", score: { ugc: 2, photo_video: 2 } },
    ],
  },
];

export type Answers = Record<string, string>;

const isResultKind = (v: unknown): v is ResultKind => typeof v === "string" && (RESULT_KINDS as readonly string[]).includes(v);

/** `?r=` de la URL → tipo, o null si no es uno de los del test. */
export function parseResult(r: string | string[] | undefined | null): ResultKind | null {
  const v = Array.isArray(r) ? r[0] : r;
  return isResultKind(v) ? v : null;
}

/** Puntos por tipo con las respuestas dadas (las que no existen se ignoran). */
export function scoreAnswers(answers: Answers): Record<ResultKind, number> {
  const total = Object.fromEntries(RESULT_KINDS.map((k) => [k, 0])) as Record<ResultKind, number>;
  for (const q of QUESTIONS) {
    const opt = q.options.find((o) => o.id === answers[q.id]);
    if (!opt) continue;
    for (const [k, n] of Object.entries(opt.score)) total[k as ResultKind] += n ?? 0;
  }
  return total;
}

/** Tipo ganador. Empate → el primero de RESULT_KINDS. */
export function pickResult(answers: Answers): ResultKind {
  const s = scoreAnswers(answers);
  let best: ResultKind = RESULT_KINDS[0];
  for (const k of RESULT_KINDS) if (s[k] > s[best]) best = k;
  return best;
}

/** ¿Están todas contestadas con opciones válidas? */
export function isComplete(answers: Answers): boolean {
  return QUESTIONS.every((q) => q.options.some((o) => o.id === answers[q.id]));
}

export const resultHref = (kind: ResultKind) => `/test?r=${kind}`;

/** Por qué te va cada tipo (sin cifras ni promesas). */
export const RESULT_COPY: Record<ResultKind, { name: string; pitch: string; start: string }> = {
  resale: {
    name: "Reventa",
    pitch: "Tienes ojo para lo bueno. Comprar barato (o empezar por tu armario) y vender en Vinted, Wallapop o Instagram es la forma más directa de ver tu primera venta.",
    start: "Empieza por 10 prendas o cosas que ya tengas y mira a qué precio se vende lo parecido.",
  },
  custom_made: {
    name: "Personalización",
    pitch: "Lo tuyo es hacer cosas con tus manos: zapatillas pintadas, bordados, láser o 3D. Cada pieza es única y eso se nota en las redes.",
    start: "Haz 3 piezas de muestra, fotografíalas bien y calcula cuánto te cuesta cada una antes de ponerle precio.",
  },
  digital: {
    name: "Productos digitales",
    pitch: "Plantillas, presets o guías: lo haces una vez y lo vendes muchas. Encaja si tienes poco tiempo y te gusta diseñar.",
    start: "Elige un problema pequeño que sepas resolver y haz una versión sencilla para enseñarla.",
  },
  custom_apparel: {
    name: "Ropa personalizada",
    pitch: "Diseños tuyos en camisetas o sudaderas. Pide algo de inversión al principio, pero es una marca que puede crecer contigo.",
    start: "Diseña 2 o 3 modelos, enséñalos antes de imprimir y empieza con pocas unidades.",
  },
  photo_video: {
    name: "Foto y vídeo",
    pitch: "Sabes mirar con la cámara. Tiendas pequeñas y marcas necesitan fotos y vídeos de producto y no siempre saben hacerlos.",
    start: "Junta 3 trabajos de muestra, aunque sean para alguien cercano, y escribe tu oferta en una frase.",
  },
  services: {
    name: "Servicios",
    pitch: "Sabes ayudar con algo concreto: clases, edición, diseño o gestión de redes. Cobras por encargo y empiezas sin gastar.",
    start: "Escribe qué ofreces en una frase y haz una lista de 20 personas o tiendas a las que les vendría bien.",
  },
  ugc: {
    name: "Creador UGC",
    pitch: "Contenido para marcas sin tener que ser influencer: vídeos naturales enseñando productos. Las marcas pagan por el vídeo, no por tus seguidores.",
    start: "Graba 3 vídeos de muestra con cosas que ya tienes en casa y júntalos en un portfolio.",
  },
  creator: {
    name: "Creador de contenido",
    pitch: "Te gusta contar cosas y no te da miedo la cámara. Con un tema claro y un ritmo que aguantes, la comunidad llega.",
    start: "Elige de qué hablas en una frase y apunta 5 ideas de vídeo antes de grabar el primero.",
  },
};
