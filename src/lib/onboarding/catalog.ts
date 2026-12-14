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

export const STAGES = [
  { id: "idea", label: "Tengo una idea", hint: "Aún no he empezado" },
  { id: "starting", label: "Estoy empezando", hint: "Primeras ventas o primeros vídeos" },
  { id: "growing", label: "Ya funciona", hint: "Vendo o publico cada semana" },
  { id: "several", label: "Llevo varias cosas a la vez", hint: "Más de un negocio, marca o canal" },
] as const;
export type Stage = (typeof STAGES)[number]["id"];

/** Frases de «¿Te identificas con esto?»: deciden los primeros pasos y qué destaca Inicio. */
export const STATEMENTS = [
  { id: "scattered", text: "Apunto las cosas en mil sitios y luego no las encuentro." },
  { id: "money", text: "No sé exactamente cuánto gano cada mes." },
  { id: "debts", text: "Se me olvida quién me debe dinero." },
  { id: "content", text: "Quiero publicar más, pero no sé qué ni cuándo." },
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

export const KIND_IDS = KINDS.map((k) => k.id) as Kind[];
export const MODULE_IDS = MODULES.map((m) => m.id) as ModuleId[];
export const USE_CASE_IDS = USE_CASES.map((u) => u.id) as UseCase[];
export const STAGE_IDS = STAGES.map((s) => s.id) as Stage[];
export const STATEMENT_IDS = STATEMENTS.map((s) => s.id) as StatementId[];

/** Colores de perfil (claros y legibles con texto blanco encima). */
export const PROFILE_COLORS = ["#1951fc", "#0ea5e9", "#0b8a63", "#d97706", "#e11d48", "#7c3aed", "#0f172a"] as const;
