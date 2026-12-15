/**
 * Catálogo del onboarding (sin Zod: lo importan componentes de cliente). Textos en español; ids en inglés.
 * Ver docs/PLAN-ONBOARDING.md.
 */

export const USE_CASES = [
  { id: "products", label: "Vendo productos", hint: "Ropa, artesanía, tienda online o física" },
  { id: "services", label: "Ofrezco servicios", hint: "Clases, diseño, reparaciones, encargos" },
  { id: "content", label: "Creo contenido", hint: "TikTok, Instagram, YouTube" },
  { id: "clients", label: "Llevo varias marcas o clientes", hint: "Agencia, community manager, freelance" },
  { id: "personal", label: "Organizarme yo", hint: "Tareas, notas, ideas y mi dinero" },
] as const;
export type UseCase = (typeof USE_CASES)[number]["id"];

/**
 * Primera pregunta tras el nombre (enfoque «Gana dinero en redes, aunque empieces hoy»): de dónde parte.
 * Se guarda en `profiles.onboarding.start` (jsonb, sin columna) y preselecciona uso, etapa, ruta, barra e Inicio (`plan.ts`).
 * `next`: lo que Buru promete en una línea al elegirla.
 */
export const STARTS = [
  { id: "sell", label: "Vendo", hint: "Ropa, reventa, encargos…", next: "Te pongo delante tus pedidos, cobros y stock." },
  { id: "create", label: "Creo contenido", hint: "TikTok, Instagram, YouTube", next: "Te pongo delante tu contenido y tus redes." },
  { id: "both", label: "Las dos", hint: "Vendo y publico", next: "Pedidos y contenido, a la par." },
  { id: "zero", label: "Empiezo de cero", hint: "Aún no vendo ni publico", next: "Te guío paso a paso: misiones cortas y una racha." },
] as const;
export type StartPoint = (typeof STARTS)[number]["id"];
export const START_IDS = STARTS.map((s) => s.id) as StartPoint[];

/** `prep`: lo que Buru deja preparado en ese punto (se enseña en el carrusel del camino). */
export const STAGES = [
  { id: "idea", label: "Tengo una idea", hint: "Aún no he empezado", prep: ["Primeros pasos para arrancar", "Notas para tus ideas", "Un objetivo pequeño y alcanzable"] },
  { id: "starting", label: "Estoy empezando", hint: "Primeras ventas o primeros vídeos", prep: ["Pedidos sencillos, sin lío", "Gastos para ver lo que ganas", "Tareas con aviso a su hora"] },
  { id: "growing", label: "Ya funciona", hint: "Vendo o publico cada semana", prep: ["Quién te debe y qué falta en stock", "Beneficio real cada mes", "Una revisión rápida cada semana"] },
  { id: "several", label: "Llevo varias cosas a la vez", hint: "Más de un negocio, marca o canal", prep: ["Un perfil para cada negocio", "Gastos repartidos entre ellos", "Todo junto en un solo Inicio"] },
] as const;
export type Stage = (typeof STAGES)[number]["id"];

/** Frases de «¿Te identificas con esto?»: deciden los primeros pasos y qué destaca Inicio. */
/** `said` y `fix`: la pausa «Ya te entiendo» devuelve cada «Sí» como solución. */
export const STATEMENTS = [
  { id: "scattered", text: "Apunto las cosas en mil sitios y luego no las encuentro.", said: "Lo apunto en mil sitios", fix: "Todo a una bandeja" },
  { id: "money", text: "No sé exactamente cuánto gano cada mes.", said: "No sé lo que gano", fix: "Beneficio real cada mes" },
  { id: "debts", text: "Se me olvida quién me debe dinero.", said: "Se me olvida cobrar", fix: "Lista de quién te debe" },
  { id: "content", text: "Quiero publicar más, pero no sé qué ni cuándo.", said: "No sé qué publicar", fix: "Calendario de contenido" },
] as const;
export type StatementId = (typeof STATEMENTS)[number]["id"];

export const MODULES = [
  { id: "sales", label: "Ventas", hint: "Pedidos, clientes y quién te debe" },
  { id: "stock", label: "Stock", hint: "Lo que tienes y avisos para pedir a tiempo" },
  { id: "expenses", label: "Gastos", hint: "Lo que gastas y el beneficio real" },
  { id: "content", label: "Contenido", hint: "Ideas, guiones y calendario de publicaciones" },
  { id: "social", label: "Redes", hint: "Seguidores y publicaciones de Instagram y TikTok" },
  { id: "goals", label: "Objetivos", hint: "Una meta clara y cuánto te falta" },
  { id: "production", label: "Producción", hint: "Diseños, bolsa de impresión y reglas" },
] as const;
export type ModuleId = (typeof MODULES)[number]["id"];
/** Producción solo la enciende el dueño (isOwner): el onboarding no la ofrece. */
export const OFFERED_MODULES = MODULES.filter((m) => m.id !== "production");

/**
 * `icon` es uno de BUSINESS_ICONS (lo guarda el negocio). «Otra cosa» va siempre la última (ocupa toda la fila).
 * `family` decide el orden de la barra inferior y la disposición de Inicio (ver `plan.ts`).
 */
export const KINDS = [
  { id: "online_shop", label: "Tienda online", hint: "Vendes por web o redes", icon: "shopping-bag", family: "shop", modules: ["sales", "stock", "expenses", "content", "social", "goals"] },
  { id: "local_shop", label: "Tienda física", hint: "Local, mercadillos o ferias", icon: "store", family: "shop", modules: ["sales", "stock", "expenses", "social", "goals"] },
  { id: "custom_apparel", label: "Ropa personalizada", hint: "Camisetas, sudaderas, DTF", icon: "shirt", family: "shop", modules: ["sales", "stock", "production", "expenses", "content", "social", "goals"] },
  { id: "resale", label: "Reventa", hint: "Vinted, Wallapop, sneakers, vintage", icon: "repeat", family: "shop", modules: ["sales", "stock", "expenses", "social", "goals"] },
  { id: "digital", label: "Productos digitales", hint: "Plantillas, presets, guías, cursos", icon: "download", family: "shop", modules: ["sales", "expenses", "content", "social", "goals"] },
  { id: "custom_made", label: "Personalización", hint: "Zapatillas custom, láser, 3D, bordado", icon: "wand", family: "shop", modules: ["sales", "stock", "expenses", "content", "social", "goals"] },
  { id: "services", label: "Servicios", hint: "Trabajas por encargo o por horas", icon: "briefcase", family: "services", modules: ["sales", "expenses", "goals"] },
  { id: "photo_video", label: "Foto y vídeo", hint: "Eventos, producto, sesiones", icon: "aperture", family: "services", modules: ["sales", "expenses", "content", "goals"] },
  { id: "creator", label: "Creador de contenido", hint: "Vives de tus vídeos y colaboraciones", icon: "camera", family: "content", modules: ["expenses", "content", "social", "goals"] },
  { id: "ugc", label: "Creador UGC", hint: "Contenido para marcas sin ser influencer", icon: "video", family: "content", modules: ["sales", "expenses", "content", "goals"] },
  { id: "personal_brand", label: "Marca personal", hint: "Tu nombre es la marca", icon: "sparkles", family: "content", modules: ["content", "social", "goals"] },
  { id: "agency", label: "Agencia o clientes", hint: "Llevas las redes o el negocio de otros", icon: "palette", family: "services", modules: ["sales", "expenses", "content", "social", "goals"] },
  { id: "other", label: "Otra cosa", hint: "Lo ajustas tú a tu manera", icon: "briefcase", family: "services", modules: ["sales", "expenses", "goals"] },
] as const;
export type Kind = (typeof KINDS)[number]["id"];
export type KindFamily = (typeof KINDS)[number]["family"];

/** «Ropa personalizada»: si estampa (DTF, serigrafía → Producción) o compra el stock ya hecho (sin Producción). */
export const APPAREL_MODES = [
  { id: "print", label: "Estampo yo", hint: "DTF, serigrafía o vinilo" },
  { id: "stock", label: "Compro el stock hecho", hint: "Llega listo para vender" },
] as const;
export type ApparelMode = (typeof APPAREL_MODES)[number]["id"];
export const APPAREL_MODE_IDS = APPAREL_MODES.map((m) => m.id) as ApparelMode[];

/** Edad (rangos). `undisclosed` = «Prefiero no decirlo» (saltar la pregunta deja null). */
export const AGE_RANGES = [
  { id: "under_16", label: "Menos de 16" },
  { id: "16_17", label: "16–17" },
  { id: "18_24", label: "18–24" },
  { id: "25_34", label: "25–34" },
  { id: "35_plus", label: "35 o más" },
  { id: "undisclosed", label: "Prefiero no decirlo" },
] as const;
export type AgeRange = (typeof AGE_RANGES)[number]["id"];
export const AGE_RANGE_IDS = AGE_RANGES.map((a) => a.id) as AgeRange[];

/** «¿Por dónde nos conociste?». «Otro» admite un texto corto (≤ 80). */
export const HEARD_FROM = [
  { id: "tiktok", label: "TikTok" },
  { id: "instagram", label: "Instagram" },
  { id: "youtube", label: "YouTube" },
  { id: "friend", label: "Un amigo" },
  { id: "google", label: "Buscando en Google" },
  { id: "other", label: "Otro" },
] as const;
export type HeardFrom = (typeof HEARD_FROM)[number]["id"];
export const HEARD_FROM_IDS = HEARD_FROM.map((h) => h.id) as HeardFrom[];
export const HEARD_OTHER_MAX = 80;

/** Qué avisar (paso de avisos): cada uno es un interruptor que ya existe en el perfil. `preview`: cómo llega. */
export const ALERTS = [
  { id: "digest", label: "Tu día", hint: "Resumen cada mañana", preview: "3 tareas para hoy, 2 pedidos sin hacer y 1 persona te debe 40,00 €." },
  { id: "tasks", label: "Tareas a su hora", hint: "Cuando toca cada tarea con aviso", preview: "Recoger el pedido de Ane · ahora" },
  { id: "overdue", label: "Lo que se queda atrás", hint: "Tareas atrasadas, una vez al día", preview: "Tienes 2 tareas atrasadas. ¿Las pasamos a hoy?" },
  { id: "social", label: "Redes", hint: "Si una publicación falla o queda en borrador", preview: "Tu vídeo de TikTok está en la bandeja de borradores." },
] as const;
export type AlertId = (typeof ALERTS)[number]["id"];
export const ALERT_IDS = ALERTS.map((a) => a.id) as AlertId[];

/** Red del objetivo de seguidores (solo cambia el título del objetivo). */
export const GOAL_NETWORKS = [
  { id: "tiktok", label: "TikTok" },
  { id: "instagram", label: "Instagram" },
  { id: "youtube", label: "YouTube" },
] as const;
export type GoalNetwork = (typeof GOAL_NETWORKS)[number]["id"];
export const GOAL_NETWORK_IDS = GOAL_NETWORKS.map((g) => g.id) as GoalNetwork[];

export const KIND_IDS = KINDS.map((k) => k.id) as Kind[];
export const MODULE_IDS = MODULES.map((m) => m.id) as ModuleId[];
export const USE_CASE_IDS = USE_CASES.map((u) => u.id) as UseCase[];
export const STAGE_IDS = STAGES.map((s) => s.id) as Stage[];
export const STATEMENT_IDS = STATEMENTS.map((s) => s.id) as StatementId[];

/** Colores de perfil (claros y legibles con texto blanco encima). */
export const PROFILE_COLORS = ["#1951fc", "#0ea5e9", "#0b8a63", "#d97706", "#e11d48", "#7c3aed", "#0f172a"] as const;
