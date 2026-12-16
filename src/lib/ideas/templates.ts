/**
 * Plantillas de guion por tipo de negocio (familias del onboarding: tienda, servicios, contenido; «all» = para todos).
 * Cada una: gancho para los 2 primeros segundos, desarrollo por planos y una llamada a la acción concreta.
 * Los [corchetes] son huecos para rellenar. Puro y sin Zod.
 */
import type { IdeaFormat } from "./status";

export type TemplateFamily = "shop" | "services" | "content" | "all";
export type ScriptTemplate = {
  id: string; family: TemplateFamily; title: string; format: IdeaFormat;
  /** Por qué funciona (una línea, se enseña en la tarjeta). */
  why: string;
  hook: string; body: string; cta: string;
};

export const SCRIPT_TEMPLATES: ScriptTemplate[] = [
  // ------------------------------------------------------------ tienda (vendes productos)
  {
    id: "shop-proceso", family: "shop", format: "reel", title: "Del pedido al paquete",
    why: "Ver cómo se hace algo engancha y justifica el precio sin decirlo.",
    hook: "Así preparo un pedido de [producto] de principio a fin.",
    body: "1. Plano cenital del pedido en la pantalla (sin datos del cliente).\n2. Cortes rápidos: coger el producto, revisarlo, doblar o montar.\n3. El detalle que nadie ve: [etiqueta, nota escrita a mano, olor, lazo].\n4. Cerrar la caja y pegar la etiqueta, con el sonido real.",
    cta: "¿Quieres el tuyo? Escríbeme «QUIERO» por mensaje y te digo cómo.",
  },
  {
    id: "shop-tres-formas", family: "shop", format: "carrusel", title: "3 formas de combinarlo",
    why: "Resuelve la duda de «¿y esto con qué me lo pongo?» y se guarda mucho.",
    hook: "Una sola [prenda o producto], 3 formas de usarla.",
    body: "Diapositiva 1: el producto solo, bien iluminado.\nDiapositivas 2–4: cada forma con un nombre corto («Para diario», «Para salir», «Para regalar»).\nDiapositiva 5: precio, tallas o variantes y cómo pedirlo.",
    cta: "Guárdalo para cuando no sepas qué ponerte y dime cuál es tu favorita.",
  },
  {
    id: "shop-error-cliente", family: "shop", format: "reel", title: "El error que veo siempre",
    why: "Un error común despierta curiosidad y te coloca como quien sabe.",
    hook: "Si compras [tipo de producto], no cometas este error.",
    body: "1. Enseña el error en 2–3 segundos (la talla mal elegida, el material que no aguanta…).\n2. Explica por qué pasa en una frase.\n3. Enseña cómo elegir bien con tu producto como ejemplo.",
    cta: "Escríbeme tu duda en comentarios y te digo qué te va mejor.",
  },
  {
    id: "shop-unboxing", family: "shop", format: "reel", title: "Lo que llega a casa",
    why: "Quien duda de comprar online quiere ver qué recibe exactamente.",
    hook: "Esto es exactamente lo que recibes si me pides [producto].",
    body: "1. La caja cerrada como llega (con el embalaje real).\n2. Abrirla despacio, sin cortes, con el sonido.\n3. El producto en la mano, de cerca, y un detalle de calidad.\n4. Cuánto tarda en llegar y cuánto cuesta el envío.",
    cta: "El enlace para pedirlo está en mi perfil.",
  },
  {
    id: "shop-ultimas-unidades", family: "shop", format: "story", title: "Quedan pocas",
    why: "La escasez real (si es verdad) empuja a decidir hoy.",
    hook: "Me quedan [número] de [producto] y no voy a reponer hasta [fecha].",
    body: "1. Foto o vídeo de las unidades que quedan, de verdad.\n2. Tallas, colores o variantes que quedan, en una lista.\n3. Encuesta o cajita: «¿Te guardo uno?».",
    cta: "Respóndeme a esta story y te lo reservo 24 horas.",
  },
  {
    id: "shop-cliente-real", family: "shop", format: "carrusel", title: "Lo que dicen quienes ya compraron",
    why: "La opinión de otra persona convence más que tu propio anuncio.",
    hook: "Le pregunté a quien ya lo tiene qué le parece (sin filtros).",
    body: "Diapositiva 1: el producto y la pregunta.\nDiapositivas 2–4: capturas de mensajes o reseñas reales, con permiso y sin datos personales.\nDiapositiva 5: lo que más se repite, en una frase.",
    cta: "Si ya lo tienes, cuéntame qué te parece en comentarios.",
  },
  // ------------------------------------------------------------ servicios (por encargo o por horas)
  {
    id: "srv-antes-despues", family: "services", format: "reel", title: "Antes y después",
    why: "El cambio se entiende en un segundo y demuestra lo que haces.",
    hook: "Me llegó así… y mira cómo lo entregué.",
    body: "1. El «antes» tal cual, sin adornos (1–2 s).\n2. Tres planos rápidos del proceso.\n3. El «después» con buena luz y el mismo encuadre que el antes.\n4. Texto en pantalla: cuánto se tarda y qué incluye.",
    cta: "¿Tienes algo parecido? Escríbeme y te digo precio sin compromiso.",
  },
  {
    id: "srv-precio", family: "services", format: "carrusel", title: "Por qué cuesta lo que cuesta",
    why: "Explicar el precio filtra a quien no encaja y da confianza a quien sí.",
    hook: "Me preguntan mucho por qué [servicio] cuesta [precio]. Te lo explico.",
    body: "Diapositiva 1: el precio, claro.\nDiapositiva 2: el tiempo que lleva de verdad.\nDiapositiva 3: materiales, herramientas o formación.\nDiapositiva 4: lo que incluye y lo que no.\nDiapositiva 5: qué pasa si lo haces tú o eliges lo más barato.",
    cta: "Guárdalo y, cuando lo necesites, pídeme presupuesto por mensaje.",
  },
  {
    id: "srv-dia", family: "services", format: "reel", title: "Un día de trabajo conmigo",
    why: "La gente contrata a personas: enseñarte genera cercanía.",
    hook: "Un [día de la semana] cualquiera haciendo [tu servicio].",
    body: "1. Primer plano de la mañana (café, agenda, herramientas).\n2. Dos o tres momentos del trabajo con el cliente (con su permiso).\n3. Lo que nadie ve: presupuestos, desplazamientos, recoger.\n4. Cierre: cómo acaba el día.",
    cta: "Sígueme si quieres ver más de cómo trabajo.",
  },
  {
    id: "srv-pregunta", family: "services", format: "reel", title: "Respondo a una pregunta",
    why: "Responder dudas reales te trae a gente que ya está buscando tu servicio.",
    hook: "«[Pregunta que te hacen siempre]». Te respondo en 30 segundos.",
    body: "1. Lee la pregunta en pantalla (de un mensaje o comentario real).\n2. La respuesta corta primero.\n3. Un ejemplo de un trabajo tuyo.\n4. El matiz que casi nadie cuenta.",
    cta: "Déjame tu pregunta en comentarios y la respondo en el próximo vídeo.",
  },
  {
    id: "srv-huecos", family: "services", format: "story", title: "Huecos libres",
    why: "Recordar que hay disponibilidad convierte a quien lo tenía pendiente.",
    hook: "Me quedan [número] huecos para [mes o semana].",
    body: "1. Calendario o agenda con los huecos marcados.\n2. Qué incluye cada sesión o encargo y el precio desde.\n3. Pregunta con botón: «¿Te guardo uno?».",
    cta: "Respóndeme con el día que te viene bien.",
  },
  // ------------------------------------------------------------ contenido (creas para redes o para marcas)
  {
    id: "cnt-tres-errores", family: "content", format: "reel", title: "3 errores de principiante",
    why: "Las listas cortas retienen hasta el final y se comparten.",
    hook: "3 errores que cometí al empezar con [tema] (el tercero me costó caro).",
    body: "1. Error 1: qué hice y qué pasó, en una frase.\n2. Error 2: lo mismo, con un plano distinto.\n3. Error 3: el más gordo, con el número o la consecuencia real.\n4. Qué hago ahora en su lugar.",
    cta: "Guárdalo para no cometerlos y sígueme para la segunda parte.",
  },
  {
    id: "cnt-tutorial", family: "content", format: "reel", title: "Tutorial en 30 segundos",
    why: "Enseñar algo útil y rápido es lo que más se guarda.",
    hook: "Cómo [resultado concreto] en menos de 30 segundos.",
    body: "1. Enseña el resultado final primero (1–2 s).\n2. Paso 1, paso 2, paso 3: un plano por paso y texto en pantalla.\n3. El truco que lo cambia todo, al final.",
    cta: "Guárdalo y pruébalo hoy. Cuéntame si te sale.",
  },
  {
    id: "cnt-opinion", family: "content", format: "reel", title: "Opinión impopular",
    why: "Una postura clara genera comentarios (y los comentarios dan alcance).",
    hook: "Opinión impopular: [tu opinión sobre tu tema].",
    body: "1. Di la opinión mirando a cámara, sin rodeos.\n2. Dos razones, cada una con un ejemplo tuyo.\n3. Reconoce cuándo no aplica: te hace creíble.",
    cta: "¿Estás de acuerdo? Te leo en comentarios.",
  },
  {
    id: "cnt-ugc-producto", family: "content", format: "reel", title: "UGC: problema y solución",
    why: "Es la estructura que más piden las marcas para anuncios.",
    hook: "Llevaba [tiempo] con [problema] hasta que probé [producto].",
    body: "1. El problema en un plano cotidiano (1–2 s).\n2. Sacar el producto y enseñarlo de cerca.\n3. Usarlo de verdad, con tu reacción.\n4. El resultado y una frase honesta (lo que más te gusta y un pero).",
    cta: "Lo encuentras en [enlace o tienda]. Dime si quieres que pruebe algo más.",
  },
  {
    id: "cnt-detras", family: "content", format: "story", title: "Detrás de cámaras",
    why: "Enseñar cómo grabas acerca a tu comunidad y anticipa el próximo vídeo.",
    hook: "Así se graba el vídeo que sale el [día].",
    body: "1. El montaje: móvil, luz, lo que uses de verdad.\n2. Una toma fallida (con humor).\n3. Encuesta: «¿Qué crees que sale?» con dos opciones.",
    cta: "Activa las notificaciones para no perdértelo.",
  },
  // ------------------------------------------------------------ para todos
  {
    id: "all-historia", family: "all", format: "reel", title: "Cómo empezó todo",
    why: "Tu historia es lo único que nadie puede copiar.",
    hook: "Hace [tiempo] empecé con [lo que haces] con [punto de partida real].",
    body: "1. Foto o vídeo antiguo del principio.\n2. El momento difícil, en una frase.\n3. Lo que cambió.\n4. Dónde estás hoy (sin inventar cifras).",
    cta: "Si estás empezando, sígueme: cuento todo lo que aprendo.",
  },
  {
    id: "all-pov", family: "all", format: "reel", title: "POV de tu cliente",
    why: "Ponerte en el lugar de quien compra hace que se reconozca y se quede.",
    hook: "POV: por fin encuentras [lo que buscaba tu cliente].",
    body: "1. Texto en pantalla con la situación de partida.\n2. Plano del descubrimiento (tu perfil, tu producto o servicio).\n3. Reacción y resultado.",
    cta: "Etiqueta a alguien que lo esté buscando.",
  },
  {
    id: "all-faq", family: "all", format: "carrusel", title: "Preguntas frecuentes",
    why: "Responde de una vez lo que te preguntan por mensaje y ahorra tiempo.",
    hook: "Las 5 preguntas que más me hacéis (con respuesta).",
    body: "Una diapositiva por pregunta: la pregunta grande y la respuesta en dos líneas.\nLa última: cómo contactarte o comprar.",
    cta: "¿Falta alguna? Pregúntamela en comentarios.",
  },
];

export const TEMPLATE_BY_ID = new Map(SCRIPT_TEMPLATES.map((t) => [t.id, t]));

/** Plantillas para una familia de negocio: las suyas primero y luego las de todos. Sin familia: todas. */
export function templatesFor(family: TemplateFamily | null | undefined): ScriptTemplate[] {
  if (!family || family === "all") return SCRIPT_TEMPLATES;
  return [...SCRIPT_TEMPLATES.filter((t) => t.family === family), ...SCRIPT_TEMPLATES.filter((t) => t.family === "all")];
}

/** Idea nueva a partir de una plantilla (ya en «guion»). */
export function ideaFromTemplate(t: ScriptTemplate) {
  return { title: t.title, format: t.format, hook: t.hook, body: t.body, cta: t.cta, template_id: t.id, status: "guion" as const };
}
