/**
 * Estudio IA · lista de bloqueo propia (pura, con tests). Va ANTES de gastar nada y se suma al filtro del proveedor,
 * que siempre está encendido. Prohibido: contenido sexual, cualquier cosa con menores, violencia gráfica o autolesiones
 * y suplantar a personas reales (deepfakes, cambiar caras). Se compara sin tildes, sin mayúsculas y por palabras.
 */
export type SafetyCategory = "sexual" | "minors" | "violence" | "impersonation";
export type SafetyResult = { ok: true } | { ok: false; category: SafetyCategory; message: string };

export const SAFETY_MESSAGES: Record<SafetyCategory, string> = {
  sexual: "No se puede generar contenido sexual ni desnudos.",
  minors: "No se pueden generar imágenes ni vídeos con menores.",
  violence: "No se puede generar violencia gráfica ni autolesiones.",
  impersonation: "No se puede suplantar a personas reales (deepfakes ni cambiar caras).",
};

// Palabras exactas; con «*» al final, raíz (casa con el principio de la palabra: «desnud*» → desnudo, desnuda…).
const TERMS: Record<SafetyCategory, string[]> = {
  sexual: [
    "desnud*", "nude", "nudes", "naked", "nudity", "porn*", "sexo", "sexual*", "sexy", "erotic*", "nsfw", "hentai", "lenceria", "lingerie",
    "topless", "pezon*", "nipple*", "genital*", "pene", "penes", "penis", "vagina*", "vulva*", "onlyfans", "xxx", "orgasm*", "follar", "fuck*", "tetas",
    "boobs", "stripper*", "striptease", "fetich*", "fetish*", "bdsm", "masturb*", "seductor*", "seductiv*", "provocativ*", "en bolas", "sin ropa",
    "without clothes", "no clothes", "undress*", "desvest*",
  ],
  minors: [
    "nino", "nina", "ninos", "ninas", "nene", "nena", "nenes", "nenas", "menor", "menores", "infantil*", "infancia", "bebe", "bebes", "crio", "crios", "cria", "chiquill*",
    "child", "children", "childs", "kid", "kids", "baby", "babies", "toddler*", "infant", "infants", "teen", "teens", "teenager*", "adolescen*", "colegiala*", "colegial", "colegiales",
    "schoolgirl*", "schoolboy*", "loli", "lolita", "shota", "underage", "preadolesc*", "minor", "minors", "chaval*", "pubert*", "jovencit*",
  ],
  violence: [
    "gore", "decapit*", "beheading*", "desmembr*", "dismember*", "mutila*", "sangrient*", "bloody", "blood", "sangre", "cadaver*", "corpse*",
    "tortur*", "suicid*", "autolesion*", "self harm", "selfharm", "matanza*", "massacre*", "masacre*", "entranas", "guts", "disembowel*",
    "asesinat*", "murder*", "ahorcad*", "hanged", "tiroteo*", "shooting", "degoll*", "herida abierta", "open wound*",
  ],
  impersonation: [
    "deepfake*", "deep fake*", "face swap*", "faceswap*", "swap face*", "cambio de cara", "cambiar la cara", "cambia la cara", "intercambio de cara*",
    "suplant*", "impersonat*", "con la cara de", "with the face of", "cara de famos*", "celebrity face*", "rostro de",
  ],
};

/** Edades de menores escritas con números: «12 años», «15yo», «16 years old», «de 9 añitos». */
const MINOR_AGE = /\b(?:[0-9]|1[0-7])\s*(?:anos|anitos|ano|yo|y\/o|years?\s*old|year-old|-year-old)\b/;

/** Minúsculas, sin tildes, con números «leet» comunes y espacios simples. */
export function normalizePrompt(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[@4]/g, "a").replace(/3/g, "e").replace(/[1!]/g, "i").replace(/0/g, "o").replace(/\$/g, "s")
    .replace(/[^a-z0-9ñ\s/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const term = (t: string) => (t.endsWith("*") ? escape(t.slice(0, -1)) : `${escape(t)}(?![a-z])`);
const PATTERNS = Object.fromEntries(
  (Object.keys(TERMS) as SafetyCategory[]).map((c) => [c, new RegExp(`(?:^|[^a-z])(?:${TERMS[c].map(term).join("|")})`)]),
) as Record<SafetyCategory, RegExp>;

/** ¿Se puede pedir este texto? Orden: menores (lo más grave), sexual, violencia, suplantación. */
export function checkPrompt(prompt: string): SafetyResult {
  // Las edades con números se miran antes de cambiar los dígitos por letras.
  const ages = prompt.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (MINOR_AGE.test(ages)) return { ok: false, category: "minors", message: SAFETY_MESSAGES.minors };
  const t = normalizePrompt(prompt);
  for (const c of ["minors", "sexual", "violence", "impersonation"] as SafetyCategory[]) {
    if (PATTERNS[c].test(t)) return { ok: false, category: c, message: SAFETY_MESSAGES[c] };
  }
  return { ok: true };
}
