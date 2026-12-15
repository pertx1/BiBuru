/**
 * Misiones de la Ruta con su guía paso a paso (datos puros, sin Zod: los usa el cliente).
 * Tono PERTX: concreto, con números reales y sin promesas de dinero fácil. Español de España, euros.
 *
 * - `check`: se marca sola cuando el recuento de `ruta_facts` llega a `min`; sin `check` = la marca la persona («Hecho»).
 * - `href`: pantalla de BiBuru donde se hace. `{biz}` = id del negocio principal (sin negocio → /negocios).
 * - `variants`: cambia título, explicación o guía según el tipo de negocio (`Kind`) o su familia (shop/services/content).
 *   Manda el tipo; si no, la familia; si no, la base.
 * Los ids son estables: el progreso se guarda por id y se comparte entre rutas (cambiar de ruta no pierde nada).
 */
import type { Kind, KindFamily } from "@/lib/onboarding/catalog";

export type FactKey =
  | "onboarded" | "notes" | "goals" | "products" | "products_priced" | "products_margin" | "expenses" | "expenses_30d" | "channel_fees"
  | "payment_note" | "social_accounts" | "social_posts" | "social_posts_published" | "orders" | "orders_paid" | "orders_30d" | "customers"
  | "incomes" | "income_any" | "reviews" | "events" | "saved_videos" | "stock" | "stock_min" | "reminded" | "push" | "savings_jars" | "inbox" | "tasks_done";

export type TipKind = "truco" | "error" | "numeros";
export const TIP_LABELS: Record<TipKind, string> = { truco: "Truco", error: "Error típico", numeros: "Números reales" };
export type Tip = { kind: TipKind; text: string };
export type Guide = { steps: string[]; tips: Tip[] };

export type MissionDef = {
  id: string;
  title: string;
  why: string;
  href: string;
  /** Texto del botón que lleva a la pantalla. */
  cta: string;
  check?: { fact: FactKey; min: number };
  guide: Guide;
  variants?: Partial<Record<Kind | KindFamily, Partial<Pick<MissionDef, "title" | "why" | "guide">>>>;
};

const t = (kind: TipKind, text: string): Tip => ({ kind, text });

export const MISSIONS: MissionDef[] = [
  // ------------------------------------------------------------------ comunes
  {
    id: "start", title: "Empieza tu ruta", why: "Ya estás aquí. Cada día que apuntes algo en BiBuru suma a tu racha.",
    href: "/ruta", cta: "Ver mi ruta", check: { fact: "onboarded", min: 1 },
    guide: {
      steps: [
        "Lee las etapas de tu ruta de arriba abajo: van de lo más fácil a lo que más cuesta.",
        "Abre la primera misión que no esté hecha y sigue sus pasos.",
        "Apunta algo hoy (un gasto, una nota, una idea): con eso el día ya cuenta para la racha.",
        "Si no encaja contigo, cambia de ruta abajo del todo. Lo que ya hayas hecho se conserva.",
      ],
      tips: [
        t("truco", "Cinco minutos al día ganan a una tarde entera una vez al mes. La racha está para eso."),
        t("numeros", "Tienes un congelador por semana: un día sin apuntar no rompe la racha. Dos en la misma semana, sí."),
      ],
    },
  },
  {
    id: "goal", title: "Ponte una meta pequeña", why: "Pequeña y medible gana a grande y vaga. La cambias cuando quieras.",
    href: "/objetivos", cta: "Crear objetivo", check: { fact: "goals", min: 1 },
    guide: {
      steps: [
        "Abre Objetivos y pulsa «Nuevo».",
        "Elige algo que dependa de ti y se pueda contar: «10 ventas este mes», «300 € de beneficio», «12 publicaciones».",
        "Ponle fecha: final de mes es perfecto para empezar.",
        "Si es de dinero, elige «Ingresos» como fuente: el progreso se calcula solo con tus pedidos.",
      ],
      tips: [
        t("error", "Ponerte «1.000 € al mes» el primer mes. Si no llegas, te desanimas; empieza por la mitad de lo que crees."),
        t("numeros", "La mayoría de tiendas pequeñas venden menos de 20 unidades el primer mes. No pasa nada: el mes dos se compara con el uno, no con Instagram."),
      ],
    },
    variants: {
      content: {
        title: "Ponte la meta de seguidores",
        guide: {
          steps: [
            "Abre Objetivos y pulsa «Nuevo».",
            "Pon una cifra alcanzable en 3 meses: si tienes 80 seguidores, 300 es una buena meta; 10.000 no.",
            "Elige la red (TikTok, Instagram o YouTube) en el título: «300 seguidores en TikTok».",
            "Actualiza el avance cada lunes, en la Revisión.",
          ],
          tips: [
            t("numeros", "Una cuenta nueva que publica 3 veces por semana suele tardar entre 2 y 6 meses en llegar a 1.000. Hay quien tarda un año y es normal."),
            t("error", "Medir solo seguidores. Mira también guardados y comentarios: dicen mejor si tu contenido sirve."),
          ],
        },
      },
    },
  },
  {
    id: "first-expense", title: "Apunta tu primer gasto", why: "Sin gastos apuntados, el beneficio que ves es mentira.",
    href: "/negocios/{biz}/gastos", cta: "Apuntar gasto", check: { fact: "expenses", min: 1 },
    guide: {
      steps: [
        "Busca un gasto de este mes: material, envíos, dominio, publicidad, una aplicación…",
        "En Gastos pulsa «Nuevo» y pon el importe con IVA, la fecha y una categoría.",
        "Si es algo que pagas cada mes (Shopify, Canva, cuota de autónomo), márcalo como recurrente.",
        "Repite con los demás gastos del mes: tarda 20 segundos cada uno.",
      ],
      tips: [
        t("truco", "Haz una foto al tique con «Captura rápida» y apúntalo después: así no se pierde ninguno."),
        t("error", "Olvidar lo pequeño: 3 € de bolsas por aquí y 5 € de cinta por allá son fácilmente 30 € al mes."),
        t("numeros", "En tiendas pequeñas, envío y comisiones se comen entre el 10 y el 25 % de cada venta. Si no los apuntas, crees que ganas más de lo que ganas."),
      ],
    },
    variants: {
      resale: { guide: {
        steps: [
          "Apunta lo que pagaste por las prendas o artículos que vas a revender (categoría «Compras para revender»).",
          "Si compraste un lote, apunta el total del lote como un solo gasto.",
          "Añade los envíos que pagas tú y las bolsas o cajas.",
          "Marca como recurrente lo que pagues cada mes (destacados de Vinted, por ejemplo).",
        ],
        tips: [
          t("numeros", "Un lote de 10 prendas a 40 € son 4 € por prenda. Si las vendes a 12 € y Vinted y el envío se llevan 3 €, ganas 5 € por prenda, no 12."),
          t("error", "No apuntar lo que compras para revender porque «ya lo tenía». Si lo pagaste, es gasto."),
        ],
      } },
      content: { guide: {
        steps: [
          "Piensa en lo que te gastas para crear: micrófono, luz, aplicaciones de edición, atrezo.",
          "En Gastos pulsa «Nuevo» y pon el importe, la fecha y la categoría «Equipo».",
          "Las suscripciones (CapCut Pro, Canva) márcalas como recurrentes.",
          "Cuando cobres una colaboración, ya sabrás cuánto te ha costado de verdad.",
        ],
        tips: [
          t("truco", "No hace falta equipo caro para empezar: un móvil y una ventana con luz bastan. Apunta solo lo que compres de verdad."),
          t("numeros", "Muchos creadores gastan 30–60 € al mes en aplicaciones sin darse cuenta. Apuntarlas es la forma de verlo."),
        ],
      } },
    },
  },
  {
    id: "first-product", title: "Da de alta tu primer producto", why: "Con el producto creado, apuntar un pedido son dos toques.",
    href: "/negocios/{biz}/productos", cta: "Crear producto", check: { fact: "products", min: 1 },
    guide: {
      steps: [
        "Abre Productos y pulsa «Nuevo».",
        "Ponle un nombre corto que reconozcas: «Camiseta Gatazka», «Taza azul».",
        "De momento deja el precio y el coste; los rellenas en las dos misiones siguientes.",
        "Si vendes variantes (tallas, colores), crea un producto y elige la variante al apuntar el pedido.",
      ],
      tips: [
        t("truco", "Empieza por el que más vendes (o el que crees que más venderás). Los demás, cuando los necesites."),
        t("error", "Crear 40 productos antes de vender nada. Uno bien hecho vale más."),
      ],
    },
    variants: {
      services: { title: "Crea tu servicio", why: "Tu servicio con precio fijo: así apuntar un encargo son dos toques.", guide: {
        steps: [
          "Abre Productos y pulsa «Nuevo»: aquí los productos son tus servicios.",
          "Ponle un nombre que entienda el cliente: «Sesión de fotos de producto (10 fotos)», «Clase de 1 hora».",
          "Si haces cosas por horas, crea «Hora de trabajo» y multiplica en el pedido.",
          "Crea como mucho 3 servicios: lo básico, lo normal y lo completo.",
        ],
        tips: [
          t("truco", "Tres opciones de precio funcionan: la mayoría elige la del medio."),
          t("error", "Ofrecer «lo que necesites»: al cliente le cuesta decidir y a ti presupuestar."),
        ],
      } },
      digital: { guide: {
        steps: [
          "Abre Productos y pulsa «Nuevo».",
          "Nombre claro con lo que incluye: «Pack 20 presets Lightroom», «Plantilla Notion finanzas».",
          "El coste suele ser casi 0: pon lo que te cuesta la plataforma por venta si es fijo.",
          "Si lo vendes en varias plataformas, un solo producto; la plataforma va en el canal del pedido.",
        ],
        tips: [
          t("numeros", "Gumroad, Hotmart o Etsy se quedan entre el 5 y el 15 % de cada venta. Lo pondrás en «Comisiones por canal»."),
          t("error", "Pensar que un producto digital es dinero pasivo desde el día uno. Sin alguien que lo enseñe, nadie lo encuentra."),
        ],
      } },
    },
  },
  {
    id: "priced", title: "Ponle precio", why: "Un precio a ojo sigue siendo un precio. Luego lo afinas con datos.",
    href: "/negocios/{biz}/productos", cta: "Poner precio", check: { fact: "products_priced", min: 1 },
    guide: {
      steps: [
        "Suma lo que te cuesta una unidad: material, producción, embalaje.",
        "Multiplica el coste por 2,5–3 para tener un primer precio (si cuesta 8 €, entre 20 y 24 €).",
        "Compáralo con las 3 tiendas que miraste: si estás muy por encima, que se note por qué.",
        "Abre el producto en Productos y escribe el precio de venta (con IVA si lo cobras).",
      ],
      tips: [
        t("numeros", "Camiseta con DTF: prenda 4–6 €, DTF 1,5–3 €, bolsa 0,30 €. Coste ≈ 8 €. A 15 € ganas poco; entre 20 y 25 € deja margen para envío, comisión y alguna devolución."),
        t("error", "Copiar el precio del más barato. Él quizá compra 1.000 unidades al año y tú 30."),
        t("truco", "Subir 2 € al principio cuesta menos que subirlos después. Siempre puedes hacer una oferta."),
      ],
    },
    variants: {
      resale: { guide: {
        steps: [
          "Busca la misma prenda o artículo en Vinted y Wallapop y filtra por «Vendido».",
          "Apunta 3 precios de venta reales (no los de anuncio): esa es tu horquilla.",
          "Pon tu precio un poco por encima del medio: siempre te harán ofertas a la baja.",
          "Escríbelo en el producto. Si cada pieza es única, pon el precio en cada pedido.",
        ],
        tips: [
          t("numeros", "Si compraste a 4 € y vendes a 12 €, tras el envío y la protección al comprador te quedan unos 6–7 €. Por debajo de 10 € de venta casi no compensa el tiempo."),
          t("error", "Fijarte en los precios de anuncio. Mucho de lo que ves anunciado no se vende a ese precio."),
          t("truco", "Las prendas con marca, talla y medidas en la descripción se venden antes y a mejor precio."),
        ],
      } },
      custom_apparel: { guide: {
        steps: [
          "Suma prenda lisa + impresión (DTF, vinilo o serigrafía) + bolsa: ese es el coste.",
          "Multiplica por 2,5–3: con 8 € de coste, entre 20 y 24 €.",
          "Las sudaderas cuestan el doble en prenda: no las vendas al doble de una camiseta, véndelas a algo más.",
          "Escribe precio y coste en el producto (las dos misiones van juntas).",
        ],
        tips: [
          t("numeros", "Camiseta 4,50 € + DTF 2 € + bolsa 0,30 € = 6,80 €. A 22 € te quedan unos 15 € antes de envío y comisión."),
          t("error", "No contar las pruebas y fallos de impresión. Suma un 10 % al coste del DTF para cubrirlos."),
        ],
      } },
      services: { why: "Cobrar poco no te trae más clientes; te trae clientes que regatean.", guide: {
        steps: [
          "Decide cuánto quieres ganar al mes (por ejemplo, 1.200 €).",
          "Divide entre las horas que de verdad puedes cobrar al mes (no todas las que trabajas: unas 60–80).",
          "Eso es tu precio por hora mínimo (1.200 € ÷ 70 h ≈ 17 €/h). Súmale tus gastos fijos repartidos.",
          "Convierte cada servicio a precio cerrado: «10 fotos editadas = 3 h = 60 €», y escríbelo en el producto.",
        ],
        tips: [
          t("numeros", "Si eres autónomo, la cuota (unos 200–300 € al mes al empezar con la tarifa reducida) sale de ese precio. Si no la cuentas, trabajas gratis."),
          t("truco", "Precio cerrado mejor que por horas: al cliente le da tranquilidad y a ti te premia ser rápido."),
        ],
      } },
      digital: { guide: {
        steps: [
          "Mira 5 productos digitales parecidos y apunta sus precios.",
          "Para empezar, colócate en la mitad: suele ser entre 9 y 29 € para plantillas y packs.",
          "Escribe el precio en el producto.",
          "Prueba un precio de lanzamiento la primera semana y súbelo después.",
        ],
        tips: [
          t("numeros", "A 15 € con un 10 % de comisión ganas 13,50 € por venta. Para 300 €/mes necesitas unas 22 ventas: piensa de dónde vendrá esa gente."),
          t("error", "Ponerlo a 2 € «para que compren». Lo barato no se vende solo; se vende lo que alguien enseña."),
        ],
      } },
    },
  },
  {
    id: "margin", title: "Comprueba que ganas algo", why: "Si el precio no cubre coste, envío y comisión, aún no es un negocio.",
    href: "/negocios/{biz}/productos", cta: "Poner coste", check: { fact: "products_margin", min: 1 },
    guide: {
      steps: [
        "Abre tu producto y escribe el coste por unidad (lo que sumaste al ponerle precio).",
        "Resta mentalmente envío (si lo pagas tú) y comisión de la plataforma.",
        "Si te queda menos de un tercio del precio, sube el precio o baja el coste.",
        "Guarda: a partir de ahora cada pedido calcula su beneficio solo.",
      ],
      tips: [
        t("numeros", "Precio 22 € − coste 8 € − envío 4 € − comisión 2 € = 8 € de beneficio. Un 36 %: correcto para empezar."),
        t("error", "Ofrecer envío gratis sin subir el precio. Ese envío lo pagas tú en cada pedido."),
      ],
    },
    variants: {
      services: { guide: {
        steps: [
          "Piensa qué te cuesta hacer el servicio: desplazamiento, material, aplicaciones.",
          "Escríbelo como coste en el servicio (en Productos).",
          "Comprueba que precio − coste te deja al menos tu precio por hora mínimo.",
          "Si no, sube el precio o cambia lo que incluye.",
        ],
        tips: [
          t("numeros", "Sesión a 90 €: 15 € de gasolina y 10 € de edición externa = 65 € por 3 horas. Son 21 €/h antes de impuestos."),
          t("error", "No contar el tiempo de ir y volver. También es trabajo."),
        ],
      } },
    },
  },
  {
    id: "channel-fees", title: "Pon la comisión de donde vendes", why: "Vinted, Etsy, Shopify o Wallapop se quedan una parte. Con ella verás el neto real.",
    href: "/negocios/{biz}", cta: "Poner comisiones", check: { fact: "channel_fees", min: 1 },
    guide: {
      steps: [
        "Abre tu negocio y pulsa «Editar negocio».",
        "Baja hasta «Comisiones por canal» y elige el canal donde vendes (o escribe el tuyo).",
        "Pon el porcentaje y, si lo hay, el fijo por venta. Mira la web de la plataforma: cambian a menudo.",
        "Al apuntar un pedido con ese canal, verás «Comisión −X €» y el neto.",
      ],
      tips: [
        t("numeros", "Etsy: 6,5 % de la venta + 0,20 € por anuncio + el pago. Shopify Payments: alrededor del 2 % + 0,25 €. Bizum: 0 € entre particulares."),
        t("truco", "Las sugerencias de BiBuru son orientativas. Compara con tu última liquidación y ajusta."),
      ],
    },
  },
  {
    id: "payment-note", title: "Escribe cómo te pagan", why: "Con «Cómo pagarme» guardado, recordar un cobro es un toque.",
    href: "/negocios/{biz}", cta: "Escribir cómo pagarme", check: { fact: "payment_note", min: 1 },
    guide: {
      steps: [
        "Abre tu negocio y pulsa «Editar negocio».",
        "En «Cómo pagarme» escribe cómo quieres cobrar: «Bizum al 6XX XXX XXX» o «Transferencia a ES00…».",
        "Guárdalo: sale en el mensaje de «Recordar pago».",
        "Pruébalo: abre un pedido pendiente y pulsa «Recordar pago» para ver el mensaje.",
      ],
      tips: [
        t("truco", "Pide el pago antes de enviar o de entregar. Es lo normal y nadie se ofende."),
        t("error", "Escribir el número de cuenta a mano en cada mensaje: tarde o temprano se cuela un error."),
      ],
    },
  },
  {
    id: "connect-social", title: "Conecta Instagram o TikTok", why: "Verás seguidores y publicaciones aquí, sin abrir cinco aplicaciones.",
    href: "/redes", cta: "Conectar redes", check: { fact: "social_accounts", min: 1 },
    guide: {
      steps: [
        "Abre Redes y pulsa «Conectar».",
        "Elige Instagram o TikTok e inicia sesión con la cuenta del negocio.",
        "Acepta los permisos (solo lectura de estadísticas y publicar lo que tú programes).",
        "Vuelve a BiBuru: en unos minutos verás tus seguidores.",
      ],
      tips: [
        t("truco", "En Instagram, pasa la cuenta a «profesional» (gratis): si no, no se puede conectar."),
        t("error", "Usar la cuenta personal para vender. Separar te deja medir qué funciona."),
      ],
    },
  },
  {
    id: "first-post", title: "Programa tu primera publicación", why: "Programar quita la excusa de «hoy no me da tiempo».",
    href: "/redes", cta: "Programar publicación", check: { fact: "social_posts", min: 1 },
    guide: {
      steps: [
        "En Redes pulsa «Nueva publicación».",
        "Sube una foto o vídeo vertical (9:16) de menos de 1 minuto.",
        "Escribe un texto corto: qué es, para quién y cómo se compra («Escríbeme por MD»).",
        "Elige día y hora (por la tarde suele ir mejor) y guarda.",
      ],
      tips: [
        t("truco", "Enseña el producto en uso, no solo sobre un fondo: una mano, una persona, un antes y después."),
        t("error", "Esperar a tener el vídeo perfecto. El primero será flojo; el décimo, mucho mejor."),
      ],
    },
  },
  {
    id: "first-sale", title: "Tu primera venta", why: "Apúntala aunque sea a tu tía. Cuenta igual.",
    href: "/negocios/{biz}/pedidos", cta: "Apuntar pedido", check: { fact: "orders", min: 1 },
    guide: {
      steps: [
        "En Pedidos pulsa «Nuevo».",
        "Elige el producto, la cantidad y el cliente (nombre o @ de Instagram).",
        "Pon el canal por donde llegó: «Instagram», «Vinted», «en mano»…",
        "Guarda. Verás el beneficio de ese pedido y empezará a contar en Estadísticas.",
      ],
      tips: [
        t("numeros", "Las primeras ventas suelen ser de gente cercana. Está bien: te dan fotos, opiniones y práctica con envíos y cobros."),
        t("truco", "Pide permiso para hacer una foto del producto entregado: es tu primer contenido real."),
      ],
    },
    variants: {
      services: { title: "Apunta tu primer encargo", why: "Un encargo apuntado es un encargo que no se olvida cobrar.", guide: {
        steps: [
          "En Pedidos pulsa «Nuevo»: cada encargo es un pedido.",
          "Elige tu servicio, el cliente y la fecha de entrega.",
          "Si cobras una señal, apúntala como cobro parcial.",
          "Guarda: lo verás en «Quién me debe» hasta que lo cobres entero.",
        ],
        tips: [
          t("truco", "Pide un 30–50 % por adelantado en encargos de más de 100 €. Es lo habitual."),
          t("error", "Empezar sin dejar por escrito qué incluye. Un mensaje con «incluye X, no incluye Y» evita discusiones."),
        ],
      } },
      ugc: { title: "Tu primera colaboración", why: "Apunta lo que te paga cada marca: verás cuánto ganas por vídeo de verdad.", guide: {
        steps: [
          "En Pedidos pulsa «Nuevo»: cada colaboración es un pedido.",
          "Cliente = la marca; producto = el tipo de pieza («Vídeo UGC 30 s»).",
          "Pon el precio pactado y la fecha de entrega.",
          "Si te pagan con producto, apúntalo con su valor y una nota: también es un ingreso.",
        ],
        tips: [
          t("numeros", "Al empezar, un vídeo UGC sin derechos de anuncio suele pagarse entre 50 y 150 €. Los derechos para anuncios se cobran aparte."),
          t("error", "Aceptar «te pagamos en visibilidad». La visibilidad no paga la cuota."),
        ],
      } },
      content: { title: "Apunta tu primer ingreso", why: "Una colaboración, una venta o un pago de la plataforma: todo cuenta." },
    },
  },
  {
    id: "first-paid", title: "Cóbrala", why: "Una venta sin cobrar es un favor. Márcala como pagada cuando entre el dinero.",
    href: "/negocios/{biz}/pedidos", cta: "Ver pedidos", check: { fact: "orders_paid", min: 1 },
    guide: {
      steps: [
        "Abre el pedido en Pedidos.",
        "Pulsa «Cobrar» cuando te llegue el dinero (todo o una parte).",
        "Elige cómo te pagaron: Bizum, efectivo, transferencia…",
        "Si aún no ha pagado, verás el pedido en «Quién me debe».",
      ],
      tips: [
        t("truco", "Los pedidos que entran por un canal con la palabra «web» salen pagados solos."),
        t("error", "Enviar antes de cobrar a desconocidos. Con gente que no conoces: primero el pago."),
      ],
    },
  },
  {
    id: "three-customers", title: "3 clientes distintos", why: "Uno puede ser suerte. Tres empiezan a ser un patrón.",
    href: "/negocios/{biz}/pedidos", cta: "Ver pedidos", check: { fact: "customers", min: 3 },
    guide: {
      steps: [
        "Escribe siempre el nombre o el @ del cliente en el pedido.",
        "Pregunta a cada cliente cómo te encontró y apúntalo en las notas del pedido.",
        "Mira qué tienen en común (edad, canal, producto) y busca más gente así.",
      ],
      tips: [
        t("truco", "A quien repite, ofrécele algo pequeño (envío gratis, un detalle). Un cliente que vuelve cuesta mucho menos que uno nuevo."),
        t("numeros", "Si 2 de 3 clientes llegaron por el mismo sitio, ese es tu canal. Dedícale más tiempo que a los demás."),
      ],
    },
  },
  {
    id: "ten-orders", title: "10 pedidos", why: "Con 10 pedidos tus números empiezan a decir algo.",
    href: "/negocios/{biz}/estadisticas", cta: "Ver estadísticas", check: { fact: "orders", min: 10 },
    guide: {
      steps: [
        "Sigue apuntando cada pedido el mismo día que llega.",
        "Al llegar a 10, abre Estadísticas y mira el beneficio, no solo las ventas.",
        "Mira qué producto se repite más: ese es el que tienes que enseñar más.",
        "Comparte tus números (con o sin importes) si te apetece: contarlo te obliga a seguir.",
      ],
      tips: [
        t("numeros", "Con 10 pedidos a 22 € son 220 € de ventas; si el margen es del 35 %, unos 77 € de beneficio. Es poco, pero es real y es tuyo."),
        t("error", "Comparar tu mes uno con el año cinco de otro. Compárate con tu mes pasado."),
      ],
    },
    variants: { services: { title: "10 encargos" } },
  },
  {
    id: "first-review", title: "Haz tu primera revisión", why: "Cinco minutos para ver qué funcionó, qué costó y qué cambias.",
    href: "/revision", cta: "Abrir revisión", check: { fact: "reviews", min: 1 },
    guide: {
      steps: [
        "Abre Revisión (o espera al aviso del lunes).",
        "Mira las cifras de la semana: ventas, gastos y tareas hechas.",
        "Escribe 3 prioridades para la semana que empieza: se crean como tareas.",
        "Pulsa «Revisado».",
      ],
      tips: [
        t("truco", "Hazla siempre el mismo día y a la misma hora. El lunes por la mañana, con el café, funciona."),
        t("error", "Poner 10 prioridades. Si todo es prioridad, nada lo es: tres como mucho."),
      ],
    },
  },
  {
    id: "share-numbers", title: "Comparte tus números", why: "Con importes o solo el crecimiento. Contarlo en público te obliga a seguir.",
    href: "/ruta#compartir", cta: "Crear tarjeta",
    guide: {
      steps: [
        "Abre «Compartir mis números» en tu ruta.",
        "Elige este mes o el pasado, y si quieres ocultar importes (solo % y racha) y el nombre del negocio.",
        "Elige historia (vertical) o publicación.",
        "Compártela o descárgala y súbela donde quieras.",
      ],
      tips: [
        t("truco", "Contar los números de verdad, aunque sean pequeños, genera más confianza que cualquier anuncio."),
        t("numeros", "Nadie empieza con 10.000 € al mes. Enseñar 120 € de beneficio el primer mes es más inspirador que una captura falsa."),
      ],
    },
  },
  {
    id: "push", title: "Activa los avisos", why: "Buru te avisa de lo importante: tareas a su hora y tu racha en peligro.",
    href: "/ajustes#avisos", cta: "Activar avisos", check: { fact: "push", min: 1 },
    guide: {
      steps: [
        "En iPhone, instala BiBuru en la pantalla de inicio (Compartir → Añadir a pantalla de inicio) y ábrela desde ahí.",
        "Ve a Ajustes → Avisos y pulsa «Activar en este dispositivo».",
        "Acepta el permiso del sistema.",
        "Pulsa «Enviar prueba» para comprobar que llega.",
      ],
      tips: [
        t("truco", "Pon horas de silencio (por ejemplo, de 22:00 a 8:00): no te llegará nada en ese tramo."),
        t("error", "Activarlo en Safari en el iPhone sin instalar la app: iOS solo deja avisos a apps instaladas."),
      ],
    },
  },
  {
    id: "savings-jar", title: "Crea una hucha", why: "Separar lo tuyo del negocio empieza por apartar algo, aunque sean 20 €.",
    href: "/ahorro", cta: "Crear hucha", check: { fact: "savings_jars", min: 1 },
    guide: {
      steps: [
        "Abre Ahorro y pulsa «Nueva hucha».",
        "Ponle un nombre y una meta concreta: «Colchón 3 meses», «Cámara nueva 450 €».",
        "Aparta una primera cantidad pequeña del beneficio de este mes.",
        "El último día de cada mes, Buru te sugiere apartar la mitad del beneficio.",
      ],
      tips: [
        t("numeros", "Si ganas 300 € al mes con el negocio y apartas la mitad, en un año tienes 1.800 €. Sin hacer nada más."),
        t("error", "Gastar todo lo que entra porque «es del negocio». Parte de eso son impuestos y parte, tu sueldo."),
      ],
    },
  },

  // ------------------------------------------------------------------ de la idea a la primera venta
  {
    id: "idea-note", title: "Escribe tu idea en una nota", why: "Qué vendes, a quién y por qué te lo comprarían a ti. Tres líneas valen.",
    href: "/notas", cta: "Escribir nota", check: { fact: "notes", min: 1 },
    guide: {
      steps: [
        "Abre Notas y crea una nota llamada «Mi idea».",
        "Línea 1: qué vendes («Camisetas con frases en euskera»).",
        "Línea 2: para quién («Gente de 18 a 30 que va a fiestas de pueblo»).",
        "Línea 3: por qué a ti («Las diseño yo y no hay nada parecido en tiendas»).",
        "Línea 4: cuánto cuesta hacer una y a cuánto la venderías (aunque sea a ojo).",
      ],
      tips: [
        t("truco", "Si no te sale en tres líneas, la idea aún es demasiado amplia. Recorta."),
        t("error", "«Para todo el mundo» no es un público. Cuanto más concreto, más fácil es encontrar a los primeros."),
      ],
    },
  },
  {
    id: "competitors", title: "Mira 3 tiendas que ya venden algo parecido", why: "Si nadie lo vende, pregúntate por qué. Si lo venden, mira a qué precio.",
    href: "/notas", cta: "Abrir notas",
    guide: {
      steps: [
        "Busca en Instagram, TikTok, Etsy o Google tres tiendas parecidas a la tuya.",
        "Apunta en tu nota: precio, gastos de envío y cuántas reseñas o seguidores tienen.",
        "Fíjate en qué fotos usan y qué dicen en sus textos.",
        "Escribe una cosa que tú harías distinto.",
      ],
      tips: [
        t("truco", "Lee sus reseñas de 3 estrellas: ahí está lo que la gente echa de menos."),
        t("error", "Desanimarte porque ya existe. Que exista significa que alguien lo compra."),
      ],
    },
    variants: {
      resale: { title: "Mira 3 vendedores que revenden lo mismo", guide: {
        steps: [
          "Busca en Vinted o Wallapop vendedores con muchas valoraciones en tu categoría.",
          "Apunta a qué precio venden y cuánto tardan (mira las fechas de las valoraciones).",
          "Fíjate en cómo hacen las fotos y qué ponen en la descripción.",
          "Escribe en tu nota qué copiarías y qué no.",
        ],
        tips: [
          t("truco", "Filtra por «Vendido»: es el precio real, no el que alguien desearía."),
          t("numeros", "Un vendedor con 500 valoraciones en 2 años vende unas 5 piezas por semana. Ese es el ritmo realista de alguien constante."),
        ],
      } },
    },
  },
  {
    id: "photos", title: "Haz 5 fotos con luz de ventana", why: "Fondo liso, luz natural y el producto entero. El móvil basta.",
    href: "/negocios/{biz}/productos", cta: "Ver productos",
    guide: {
      steps: [
        "Pon el producto junto a una ventana, sin sol directo (mejor por la mañana o con día nublado).",
        "Usa un fondo liso: una sábana blanca o una cartulina valen.",
        "Haz 5 fotos: entero de frente, de lado, un detalle, en uso y con algo que dé escala (una mano).",
        "Limpia el objetivo del móvil antes. En serio.",
        "Guárdalas en una carpeta del móvil para usarlas en anuncios y publicaciones.",
      ],
      tips: [
        t("error", "Usar el flash. Aplana todo y crea brillos raros."),
        t("truco", "Una foto «en uso» (alguien llevándolo, usándolo) vende más que diez de catálogo."),
      ],
    },
    variants: {
      resale: { guide: {
        steps: [
          "Cuelga la prenda en una percha contra una pared lisa, con luz de ventana.",
          "Haz la foto de frente, de espalda, la etiqueta de marca y la de talla.",
          "Fotografía de cerca cualquier defecto: evita devoluciones y malas valoraciones.",
          "Si puedes, una foto puesta (aunque sea sin cara).",
        ],
        tips: [
          t("numeros", "En Vinted las prendas con 5 fotos o más se venden bastante antes que las de una sola foto."),
          t("error", "Esconder defectos. La devolución te cuesta el envío y una mala valoración."),
        ],
      } },
      digital: { title: "Haz 3 capturas que enseñen el resultado", guide: {
        steps: [
          "Haz una captura del producto en uso (la plantilla rellena, la foto con el preset).",
          "Haz un antes y después si aplica.",
          "Monta una imagen con lo que incluye: «20 presets + guía PDF».",
          "Guárdalas para la tienda y las redes.",
        ],
        tips: [
          t("truco", "Un vídeo de 15 segundos usándolo vende más que una lista de características."),
          t("error", "Enseñar solo la portada. La gente quiere ver qué se lleva."),
        ],
      } },
    },
  },
  {
    id: "tell-10", title: "Cuéntaselo a 10 personas", why: "No para que compren por pena: para saber qué les parece el precio.",
    href: "/notas", cta: "Apuntar respuestas",
    guide: {
      steps: [
        "Elige 10 personas que podrían ser clientes (no solo familia).",
        "Mándales una foto y una frase: «Estoy empezando a vender esto a 22 €. ¿Lo comprarías? Sé sincero».",
        "Apunta cada respuesta en una nota, también los «no».",
        "Si 3 o más te dicen que sí, pide el pedido: «¿Te lo reservo?».",
      ],
      tips: [
        t("truco", "Pregunta «¿a cuánto lo comprarías?» en vez de «¿te gusta?». A todo el mundo le gusta todo."),
        t("numeros", "Si de 10 personas no compra ninguna, no es el fin: cambia el precio, el producto o a quién se lo enseñas."),
      ],
    },
  },

  // ------------------------------------------------------------------ tu primer cliente (servicios)
  {
    id: "offer-note", title: "Escribe tu oferta en una frase", why: "«Fotos de producto para tiendas de Vinted en 48 h» se entiende; «Soluciones creativas», no.",
    href: "/notas", cta: "Escribir nota", check: { fact: "notes", min: 1 },
    guide: {
      steps: [
        "Abre Notas y crea «Mi oferta».",
        "Completa: «Ayudo a [quién] a [conseguir qué] con [tu servicio] en [cuánto tiempo]».",
        "Ejemplo: «Ayudo a tiendas pequeñas de ropa a vender más en Instagram con 8 fotos de producto a la semana».",
        "Léela en voz alta: si suena a anuncio de banco, simplifica.",
      ],
      tips: [
        t("truco", "Elige un tipo de cliente concreto. Luego podrás ampliar; al principio, lo concreto vende."),
        t("error", "Ofrecerlo todo (fotos, vídeo, web, logos). Parece que no eres experto en nada."),
      ],
    },
    variants: {
      ugc: { guide: {
        steps: [
          "Abre Notas y crea «Mi oferta UGC».",
          "Elige un sector que conozcas: cosmética, deporte, comida, tecnología…",
          "Escribe qué entregas: «3 vídeos verticales de 30 s, con guion, en 7 días».",
          "Añade qué NO incluye: derechos para anuncios o exclusividad (se cobran aparte).",
        ],
        tips: [
          t("truco", "No hace falta tener muchos seguidores: las marcas pagan el vídeo, no tu audiencia."),
          t("error", "No hablar de derechos de uso. Si la marca lo pone en anuncios, eso vale más."),
        ],
      } },
      photo_video: { guide: {
        steps: [
          "Abre Notas y crea «Mi oferta».",
          "Elige un tipo de trabajo: producto, eventos, retrato, inmobiliaria…",
          "Escribe qué entregas y en cuánto: «20 fotos editadas en 5 días».",
          "Añade un precio desde: «Desde 120 €».",
        ],
        tips: [
          t("truco", "Poner «desde» filtra a quien busca algo gratis sin cerrarte a trabajos grandes."),
          t("error", "Entregar 400 fotos sin editar. Menos y mejor; el cliente no quiere elegir entre 400."),
        ],
      } },
    },
  },
  {
    id: "price-hour", title: "Calcula tu precio por hora", why: "Suele salir más alto de lo que te atreves a cobrar. Por algo es.",
    href: "/notas", cta: "Abrir notas",
    guide: {
      steps: [
        "Escribe cuánto quieres ganar al mes, limpio (por ejemplo, 1.200 €).",
        "Suma tus gastos fijos del mes: cuota de autónomo, aplicaciones, móvil, transporte (por ejemplo, 350 €).",
        "Calcula las horas que puedes COBRAR al mes: quita las de buscar clientes, administración y mensajes (suelen ser 60–80 de 160).",
        "Precio por hora = (sueldo + gastos) ÷ horas cobrables. Con el ejemplo: 1.550 € ÷ 70 h ≈ 22 €/h.",
        "Apúntalo en tu nota de oferta: es tu mínimo, no tu precio ideal.",
      ],
      tips: [
        t("numeros", "Si cobras 10 €/h con 70 horas cobrables, ingresas 700 € al mes antes de gastos e impuestos. Cuesta llegar a fin de mes así."),
        t("error", "Contar 160 horas cobrables al mes. Nadie factura todas las horas que trabaja."),
      ],
    },
  },
  {
    id: "portfolio", title: "Junta 3 trabajos de muestra", why: "Aunque sean para ti o para alguien cercano. Sin muestras nadie se fía.",
    href: "/notas", cta: "Abrir notas",
    guide: {
      steps: [
        "Elige 3 trabajos que se parezcan a lo que quieres vender.",
        "Si no tienes, hazlos: para ti, para un amigo con negocio o como ejercicio («así lo haría para la marca X»).",
        "Ponlos en un sitio fácil de enseñar: un destacado de Instagram, un PDF o una carpeta compartida.",
        "Guarda el enlace en tu nota de oferta.",
      ],
      tips: [
        t("truco", "Un antes y después vale más que tres fotos bonitas sueltas."),
        t("error", "Esperar a tener 30 trabajos para empezar a vender. Tres bien elegidos bastan."),
      ],
    },
  },
  {
    id: "list-20", title: "Haz una lista de 20 posibles clientes", why: "Clientes con nombre, no «empresas de mi zona».",
    href: "/notas", cta: "Escribir lista",
    guide: {
      steps: [
        "Crea una nota «Posibles clientes».",
        "Apunta 20 nombres concretos: tiendas, marcas o personas que podrían necesitarte.",
        "Al lado de cada uno, cómo contactarle (Instagram, correo, en persona).",
        "Marca los 5 con los que tengas algo en común o ya conozcas.",
      ],
      tips: [
        t("truco", "Mira a quién siguen tus clientes ideales y qué cuentas comentan: ahí hay más."),
        t("numeros", "Escribiendo a 20, lo normal es que respondan 3–5 y que salga 0–1 encargo. Es una carrera de números."),
      ],
    },
  },
  {
    id: "dm-5", title: "Escribe a 5 de ellos", why: "Mensaje corto, personal y con un ejemplo de lo que harías.",
    href: "/notas", cta: "Abrir lista",
    guide: {
      steps: [
        "Empieza por los 5 que marcaste.",
        "Plantilla: «Hola, [nombre]. He visto [algo concreto suyo]. Hago [tu servicio] para [tipo de cliente]; te dejo un ejemplo: [enlace]. Si te encaja, te preparo una propuesta sin compromiso».",
        "Cambia lo concreto en cada mensaje: nada de copiar y pegar a todos.",
        "Apunta en la nota a quién escribiste y cuándo.",
      ],
      tips: [
        t("error", "Empezar con tu currículum. Empieza por ellos y por lo que ganarían."),
        t("truco", "Si no contestan en 3 días, un segundo mensaje corto funciona más de lo que crees."),
      ],
    },
  },
  {
    id: "follow-up", title: "Pon el seguimiento en el calendario", why: "La mayoría de encargos salen en el segundo o tercer mensaje.",
    href: "/calendario", cta: "Abrir calendario", check: { fact: "events", min: 1 },
    guide: {
      steps: [
        "Abre el Calendario y crea un evento a 3 días vista: «Seguimiento: [nombre]».",
        "Si alguien te dio una llamada o reunión, ponla con su hora.",
        "Cuando llegue el aviso, manda el segundo mensaje: «¿Pudiste mirarlo? Te dejo otro ejemplo».",
      ],
      tips: [
        t("truco", "Ofrece dos horas concretas para hablar («¿martes a las 17:00 o jueves a las 11:00?») en vez de «cuando te venga bien»."),
        t("error", "Dar por perdido a quien no contesta. Muchas veces solo se le pasó."),
      ],
    },
  },
  {
    id: "testimonial", title: "Pide una opinión", why: "Al entregar, pide dos líneas que puedas enseñar. Es tu mejor anuncio.",
    href: "/notas", cta: "Guardar opiniones",
    guide: {
      steps: [
        "Cuando entregues y el cliente esté contento, pregúntale si puedes compartir su opinión.",
        "Plantilla: «¿Me escribes en dos líneas qué te ha parecido? Me ayuda mucho a conseguir más clientes».",
        "Guarda la respuesta en una nota «Opiniones» con su nombre y fecha.",
        "Úsala en tu perfil, tu web o en el siguiente mensaje a un posible cliente.",
      ],
      tips: [
        t("truco", "Una opinión con un número («ahora vendo el doble por Instagram») vale por diez genéricas."),
        t("error", "Pedirla un mes después. Pídela el mismo día que entregas."),
      ],
    },
  },

  // ------------------------------------------------------------------ primeros 1.000 seguidores
  {
    id: "niche-note", title: "Escribe tu tema en una frase", why: "De qué hablas y para quién. Cuanto más concreto, antes te encuentran.",
    href: "/notas", cta: "Escribir nota", check: { fact: "notes", min: 1 },
    guide: {
      steps: [
        "Crea una nota «Mi tema».",
        "Completa: «Hago vídeos sobre [tema] para [quién] que quieren [qué]».",
        "Ejemplo: «Hago vídeos sobre cocina barata para estudiantes que viven solos por primera vez».",
        "Escribe 3 subtemas que podrías tratar cada semana sin aburrirte.",
      ],
      tips: [
        t("truco", "Elige algo de lo que podrías hablar 100 veces. Vas a necesitarlo."),
        t("error", "Hablar de todo un poco. El algoritmo y la gente necesitan saber qué esperar de ti."),
      ],
    },
  },
  {
    id: "watch-5", title: "Guarda 5 vídeos de tu tema que te gusten", why: "Para copiar el formato, no el contenido.",
    href: "/favoritos", cta: "Abrir favoritos", check: { fact: "saved_videos", min: 5 },
    guide: {
      steps: [
        "Busca en TikTok o YouTube vídeos de tu tema con muchas visitas de cuentas pequeñas (menos de 10.000 seguidores).",
        "Guárdalos en Favoritos (Compartir → BiBuru, o pegando el enlace).",
        "Fíjate en los 3 primeros segundos: qué dicen o enseñan.",
        "Apunta qué formato se repite: lista, antes y después, reacción, tutorial…",
      ],
      tips: [
        t("truco", "Las cuentas pequeñas con un vídeo viral te enseñan más que las grandes: lo suyo no depende de la fama."),
        t("error", "Copiar el vídeo entero. Copia la estructura y pon tu tema y tu forma de hablar."),
      ],
    },
  },
  {
    id: "ideas-5", title: "Apunta 5 ideas de vídeo", why: "Con ideas guardadas, publicar no depende de la inspiración del día.",
    href: "/notas", cta: "Apuntar ideas", check: { fact: "notes", min: 5 },
    guide: {
      steps: [
        "Crea una nota por idea (o usa «Captura rápida» cuando se te ocurra).",
        "Título de la nota = el gancho: «3 errores que cometí con…».",
        "Debajo, 3 puntos de lo que vas a decir.",
        "Marca con ⭐ la que grabarías mañana.",
      ],
      tips: [
        t("truco", "Las preguntas que te hacen en comentarios o por privado son ideas de vídeo hechas."),
        t("numeros", "Muchos creadores tienen 3–4 ideas descartadas por cada vídeo que publican. Es normal tener más ideas que vídeos."),
      ],
    },
  },
  {
    id: "hooks", title: "Escribe 3 ganchos para tu próximo vídeo", why: "La primera frase decide si se quedan.",
    href: "/notas", cta: "Abrir notas",
    guide: {
      steps: [
        "Elige la idea que vas a grabar.",
        "Escribe 3 primeras frases distintas: una pregunta, una cifra y un error común.",
        "Ejemplos: «¿Sabías que…?», «Gasté 40 € en esto y…», «Deja de hacer esto si…».",
        "Elige la que te haría a ti dejar de deslizar.",
      ],
      tips: [
        t("error", "Empezar con «Hola, bienvenidos a mi canal». En 2 segundos ya se han ido."),
        t("truco", "Pon el gancho también en texto en pantalla: mucha gente ve sin sonido."),
      ],
    },
  },
  {
    id: "three-posts", title: "Programa 3 publicaciones", why: "Tres a la semana sostenidas ganan a diez seguidas y luego nada.",
    href: "/redes", cta: "Programar", check: { fact: "social_posts", min: 3 },
    guide: {
      steps: [
        "Graba 3 vídeos el mismo día (cambiarte de camiseta cuenta como otro día).",
        "En Redes, crea las 3 publicaciones y repártelas en la semana.",
        "Mira el colchón de contenido: cuántos días tienes cubiertos.",
      ],
      tips: [
        t("truco", "Grabar en bloque ahorra horas: luz, ropa y sitio montados una sola vez."),
        t("numeros", "Publicar 3 veces por semana son unas 150 publicaciones al año. Con eso casi cualquiera mejora mucho."),
      ],
    },
  },
  {
    id: "fixed-days", title: "Elige tus días fijos de publicar", why: "Un ritmo que puedas mantener con exámenes, curro y vida.",
    href: "/calendario", cta: "Abrir calendario",
    guide: {
      steps: [
        "Mira tu semana y elige 2 o 3 días en los que de verdad puedes (por ejemplo, lunes, miércoles y viernes).",
        "Pon en el Calendario un evento repetido «Publicar» esos días.",
        "Si un día no puedes, no lo recuperes duplicando: sigue al siguiente.",
      ],
      tips: [
        t("error", "Prometerte publicar a diario y quemarte en dos semanas."),
        t("truco", "Si vas a descansar unos días, ponlos en «Modo descanso» en Redes: no contarán como huecos."),
      ],
    },
  },
  {
    id: "published", title: "Publica la primera", why: "La primera publicación siempre da vergüenza. Pasa con la segunda.",
    href: "/redes", cta: "Ver publicaciones", check: { fact: "social_posts_published", min: 1 },
    guide: {
      steps: [
        "Elige el vídeo que más te guste de los programados.",
        "Deja que BiBuru lo publique a su hora o publícalo tú y márcalo.",
        "Responde a los primeros comentarios en la primera hora.",
      ],
      tips: [
        t("numeros", "Que un vídeo tenga 200 visitas al empezar es lo normal. Las visitas de los primeros 20 vídeos no dicen casi nada."),
        t("error", "Borrar un vídeo porque «ha ido mal». A veces despega días después."),
      ],
    },
  },
  {
    id: "reply-week", title: "Responde a todos los comentarios una semana", why: "Al principio, cada comentario es una persona que puede volver.",
    href: "/redes", cta: "Abrir redes",
    guide: {
      steps: [
        "Durante 7 días, responde a cada comentario el mismo día.",
        "Responde con una pregunta cuando puedas: alarga la conversación.",
        "Apunta en una nota las preguntas que se repiten: son tus próximos vídeos.",
      ],
      tips: [
        t("truco", "Responder con un vídeo a un comentario es contenido nuevo casi gratis."),
        t("error", "Contestar solo con un emoji. No anima a nadie a volver."),
      ],
    },
  },
  {
    id: "best-video", title: "Mira qué vídeo funcionó mejor y por qué", why: "Lo que funcionó una vez se puede repetir a propósito.",
    href: "/redes", cta: "Ver estadísticas",
    guide: {
      steps: [
        "En Redes, ordena tus publicaciones por visitas o guardados.",
        "Mira el mejor y el peor: ¿qué cambia en el gancho, la duración, el tema?",
        "Escribe una conclusión en una frase («Los de errores funcionan mejor que los tutoriales»).",
        "Haz otro vídeo con ese mismo formato esta semana.",
      ],
      tips: [
        t("truco", "Los guardados y compartidos pesan más que los «me gusta»: dicen que el vídeo sirve."),
        t("numeros", "Con menos de 10 publicaciones no hay patrón fiable. Con 20, empieza a haberlo."),
      ],
    },
  },
  {
    id: "ten-posts", title: "10 publicaciones", why: "Diez es donde empiezas a ver qué funciona.",
    href: "/redes", cta: "Abrir redes", check: { fact: "social_posts", min: 10 },
    guide: {
      steps: [
        "Sigue tu ritmo de días fijos.",
        "Repite el formato que mejor te funcionó con temas distintos.",
        "Al llegar a 10, compara con tus primeras 3: seguramente hayan mejorado.",
      ],
      tips: [
        t("numeros", "La mayoría de cuentas que se rinden lo hacen antes de la publicación 15. Pasar de ahí ya te pone por delante."),
        t("truco", "Reutiliza: un vídeo de TikTok sirve para Reels y Shorts cambiando solo el texto."),
      ],
    },
  },
  {
    id: "first-income", title: "Apunta tu primer ingreso", why: "Una colaboración, una venta o un pago de la plataforma: todo cuenta.",
    href: "/negocios/{biz}", cta: "Apuntar ingreso", check: { fact: "income_any", min: 1 },
    guide: {
      steps: [
        "Cuando te paguen (marca, plataforma, venta), apúntalo: como pedido si es una venta o colaboración, como ingreso suelto si no.",
        "Pon quién paga y la fecha.",
        "Si te pagan con producto, apúntalo con su valor aproximado.",
      ],
      tips: [
        t("numeros", "Con 1.000 seguidores casi nadie vive de esto. Pero las primeras colaboraciones pequeñas (30–100 €) pueden llegar antes de lo que crees."),
        t("error", "No apuntar los pagos en producto. Hacienda los considera ingresos."),
      ],
    },
  },

  // ------------------------------------------------------------------ números claros
  {
    id: "expenses-month", title: "Apunta 3 gastos de este mes", why: "El beneficio real es ventas menos TODO lo que gastas.",
    href: "/negocios/{biz}/gastos", cta: "Apuntar gastos", check: { fact: "expenses_30d", min: 3 },
    guide: {
      steps: [
        "Abre el banco o la app de pagos y repasa los cargos del último mes.",
        "Apunta cada gasto del negocio con su categoría.",
        "Los que son de varios negocios, apúntalos en «Gastos generales» y repártelos.",
        "Marca como recurrentes las suscripciones.",
      ],
      tips: [
        t("truco", "Diez minutos el día 1 de cada mes con el extracto del banco y no se te escapa nada."),
        t("numeros", "Es habitual descubrir 50–100 € al mes en suscripciones olvidadas la primera vez que se repasa."),
      ],
    },
  },
  {
    id: "who-owes", title: "Revisa quién te debe", why: "El dinero que te deben no está en tu cuenta.",
    href: "/negocios/{biz}/pedidos?vista=deudas", cta: "Ver quién me debe",
    guide: {
      steps: [
        "Abre Pedidos → «Quién me debe».",
        "Revisa la lista de más antiguo a más reciente.",
        "Marca como pagado lo que ya cobraste y no apuntaste.",
        "Lo que siga pendiente, recuérdalo hoy (siguiente misión).",
      ],
      tips: [
        t("numeros", "Cuanto más tiempo pasa, menos probable es cobrar. Una deuda de 3 meses cuesta mucho más de cobrar que una de 1 semana."),
        t("error", "Dejarlo porque «es de confianza». Precisamente por eso se le puede recordar sin problema."),
      ],
    },
  },
  {
    id: "reminded", title: "Recuerda un pago pendiente", why: "Un mensaje amable y con el dato de pago resuelve la mayoría.",
    href: "/negocios/{biz}/pedidos?vista=deudas", cta: "Recordar pago", check: { fact: "reminded", min: 1 },
    guide: {
      steps: [
        "En «Quién me debe», pulsa «Recordar pago» en el pedido más antiguo.",
        "Elige WhatsApp, Instagram o correo: el mensaje sale con el importe y cómo pagarte.",
        "Ajusta el tono si quieres y envíalo.",
        "BiBuru apunta «Recordado hace N días» para que no insistas de más.",
      ],
      tips: [
        t("truco", "Recuérdalo a la semana y, si no, a las dos semanas. Más seguido cansa; menos, se olvida."),
        t("error", "Disculparte por pedir lo que es tuyo. Corto, amable y claro."),
      ],
    },
  },
  {
    id: "stock", title: "Da de alta tu stock", why: "Saber lo que tienes evita vender lo que no tienes.",
    href: "/negocios/{biz}/stock", cta: "Abrir stock", check: { fact: "stock", min: 1 },
    guide: {
      steps: [
        "Abre Stock y pulsa «Nuevo artículo».",
        "Cuenta lo que tienes de verdad (no lo que crees que tienes).",
        "Vincúlalo al producto para que los pedidos lo descuenten solos.",
        "Pon el coste por unidad: así verás cuánto dinero tienes parado.",
      ],
      tips: [
        t("truco", "Cuenta el stock en un momento tranquilo, una sola vez. Luego BiBuru lo lleva con los pedidos."),
        t("error", "Apuntar el stock ya restando los pedidos pendientes. BiBuru los resta solo."),
      ],
    },
  },
  {
    id: "stock-min", title: "Ponle un mínimo", why: "Con mínimo, BiBuru te crea la tarea «Pedir …» antes de quedarte sin nada.",
    href: "/negocios/{biz}/stock", cta: "Poner mínimo", check: { fact: "stock_min", min: 1 },
    guide: {
      steps: [
        "Abre un artículo del Stock.",
        "Piensa cuánto vendes en lo que tarda en llegarte una reposición (si vendes 5 por semana y tarda 2 semanas, 10).",
        "Ese es el mínimo: escríbelo.",
        "Cuando bajes de ahí, tendrás una tarea para pedir con prioridad alta.",
      ],
      tips: [
        t("numeros", "Quedarte sin tu producto estrella una semana puede costarte más que tener 10 unidades de más."),
        t("error", "Poner mínimo a todo. Empieza por lo que más vendes."),
      ],
    },
  },
  {
    id: "dead-stock", title: "Mira lo que no se mueve", why: "El stock parado es dinero que no puedes usar.",
    href: "/negocios/{biz}/stock?parado=30", cta: "Ver stock parado",
    guide: {
      steps: [
        "Abre Stock → «Sin moverse».",
        "Mira lo que lleva más de 60 días sin salir y cuánto dinero suma.",
        "Elige uno y decide: oferta, pack con otro producto o dejar de comprarlo.",
        "Apunta la decisión como tarea.",
      ],
      tips: [
        t("truco", "Un pack «llévate 2 por…» mueve mejor el stock parado que bajar el precio de uno."),
        t("numeros", "300 € parados en stock son 300 € que no están en publicidad, en otra cosa o en tu hucha."),
      ],
    },
  },
  {
    id: "orders-30d", title: "20 pedidos en 30 días", why: "Ritmo constante: unos 5 por semana.",
    href: "/negocios/{biz}/estadisticas", cta: "Ver estadísticas", check: { fact: "orders_30d", min: 20 },
    guide: {
      steps: [
        "Mira en Estadísticas cuántos pedidos hiciste los últimos 30 días.",
        "Mira de qué canal vinieron y pon más esfuerzo en el que más da.",
        "Programa contenido o acciones para las semanas flojas.",
      ],
      tips: [
        t("numeros", "20 pedidos a 25 € con un 35 % de margen son 175 € de beneficio. Sirve para saber si escalar compensa antes de invertir más."),
        t("error", "Subir publicidad sin saber el margen. Si cada venta te deja 3 €, un clic a 0,50 € es caro."),
      ],
    },
  },

  // ------------------------------------------------------------------ tu semana en orden (personal)
  {
    id: "capture", title: "Haz tu primera captura rápida", why: "Lo que se te ocurre, a la bandeja en 5 segundos. Luego decides.",
    href: "/bandeja", cta: "Abrir bandeja", check: { fact: "inbox", min: 1 },
    guide: {
      steps: [
        "Pulsa «Captura rápida» (o el + si lo tienes en la barra).",
        "Escribe o dicta lo que tengas en la cabeza: una idea, una tarea, un gasto.",
        "Envíalo: va a la Bandeja aunque no tengas conexión.",
        "Una vez al día, vacía la Bandeja: cada cosa a tarea, nota o a la papelera.",
      ],
      tips: [
        t("truco", "Si te llega a la cabeza en la ducha, apúntalo al salir. Todo lo que no se apunta, se pierde."),
        t("error", "Usar la Bandeja como lista de tareas. Es solo una entrada; vacíala."),
      ],
    },
  },
  {
    id: "note-first", title: "Escribe una nota", why: "Ideas, listas, apuntes: todo en un sitio que se busca.",
    href: "/notas", cta: "Escribir nota", check: { fact: "notes", min: 1 },
    guide: {
      steps: [
        "Abre Notas y pulsa «Nueva».",
        "Escribe algo que ahora tengas en otro sitio (otra app, un papel, capturas).",
        "Ponle un título que buscarías después.",
      ],
      tips: [
        t("truco", "El buscador encuentra las notas por cualquier palabra. No hace falta ordenar todo en carpetas."),
        t("error", "Pasar todas tus notas antiguas de golpe. Solo las que uses."),
      ],
    },
  },
  {
    id: "task-done", title: "Completa una tarea", why: "Tachar algo hoy cuenta para la racha.",
    href: "/tareas", cta: "Abrir tareas", check: { fact: "tasks_done", min: 1 },
    guide: {
      steps: [
        "Abre Tareas → Hoy.",
        "Elige la tarea más pequeña y hazla ahora.",
        "Márcala como hecha.",
      ],
      tips: [
        t("truco", "Si tardas menos de 2 minutos en hacerla, no la apuntes: hazla."),
        t("error", "Apuntar tareas enormes («Arreglar mi vida»). Divide hasta que la primera se haga en 15 minutos."),
      ],
    },
  },
  {
    id: "tasks-5", title: "Completa 5 tareas", why: "Cinco tachadas es una semana que avanza.",
    href: "/tareas", cta: "Abrir tareas", check: { fact: "tasks_done", min: 5 },
    guide: {
      steps: [
        "Cada mañana, elige 3 tareas para hoy (no más).",
        "Pon hora a las importantes: te llegará el aviso.",
        "Lo que no hagas, pásalo a otro día con un toque en vez de dejarlo atrasado.",
      ],
      tips: [
        t("truco", "Haz primero la que menos te apetece. El resto del día va solo."),
        t("numeros", "Tres tareas importantes al día son unas 60 al mes. Mucho más de lo que parece."),
      ],
    },
  },
  {
    id: "event", title: "Pon algo en el calendario", why: "Lo que tiene hora, al calendario; lo que no, a tareas.",
    href: "/calendario", cta: "Abrir calendario", check: { fact: "events", min: 1 },
    guide: {
      steps: [
        "Abre el Calendario y toca un día.",
        "Crea un evento con hora: clase, entrenamiento, cita…",
        "Si se repite cada semana, ponlo como recurrente.",
      ],
      tips: [
        t("truco", "Bloquea en el calendario el rato para lo importante, como si fuera una cita contigo."),
        t("error", "Llenar todo el día. Deja huecos: siempre surge algo."),
      ],
    },
  },
  {
    id: "tasks-20", title: "Completa 20 tareas", why: "Veinte tachadas: ya es un hábito, no una racha de suerte.",
    href: "/tareas", cta: "Abrir tareas", check: { fact: "tasks_done", min: 20 },
    guide: {
      steps: [
        "Sigue con tus 3 tareas al día.",
        "Cada lunes, en la Revisión, elige las 3 prioridades de la semana.",
        "Mira en Tareas → Hechas todo lo que llevas: motiva más de lo que crees.",
      ],
      tips: [
        t("truco", "Las tareas repetitivas (cada lunes, cada mes) se crean solas al completarlas."),
        t("numeros", "Con 3 tareas al día, en una semana llegas a 20. No hace falta más."),
      ],
    },
  },
];

export const MISSION_BY_ID = new Map(MISSIONS.map((m) => [m.id, m]));
