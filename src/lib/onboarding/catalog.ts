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

/** `icon` es uno de BUSINESS_ICONS (lo guarda el negocio). */
export const KINDS = [
  { id: "online_shop", label: "Tienda online", hint: "Vendes por web o redes", icon: "shopping-bag", modules: ["sales", "stock", "expenses", "content", "social", "goals"] },
  { id: "local_shop", label: "Tienda física", hint: "Local, mercadillos o ferias", icon: "store", modules: ["sales", "stock", "expenses", "social", "goals"] },
  { id: "custom_apparel", label: "Ropa personalizada", hint: "Camisetas, sudaderas, DTF", icon: "shirt", modules: ["sales", "stock", "production", "expenses", "content", "social", "goals"] },
  { id: "services", label: "Servicios", hint: "Trabajas por encargo o por horas", icon: "briefcase", modules: ["sales", "expenses", "goals"] },
  { id: "creator", label: "Creador de contenido", hint: "Vives de tus vídeos y colaboraciones", icon: "camera", modules: ["expenses", "content", "social", "goals"] },
  { id: "personal_brand", label: "Marca personal", hint: "Tu nombre es la marca", icon: "sparkles", modules: ["content", "social", "goals"] },
  { id: "agency", label: "Agencia o clientes", hint: "Llevas las redes o el negocio de otros", icon: "palette", modules: ["sales", "expenses", "content", "social", "goals"] },
  { id: "other", label: "Otra cosa", hint: "Lo ajustas tú a tu manera", icon: "briefcase", modules: ["sales", "expenses", "goals"] },
] as const;
export type Kind = (typeof KINDS)[number]["id"];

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
