/**
 * «Escribir con IA» en una publicación (plan Max, `aiScripts`): instrucciones y limpieza del resultado. Puro, sin Zod.
 * texto = el texto (caption) listo para pegar; guion = guion de un vídeo corto para grabar (gancho, partes, cierre).
 */
export type WriteKind = "texto" | "guion";
export const WRITE_IDEA_MAX = 600;

export function writerPrompt(kind: WriteKind, o: { business?: string | null; network?: "instagram" | "tiktok" | null }): string {
  const base = [
    "Eres el asistente de contenido de BiBuru para gente que vende o crea en redes en España. Escribe en español de España, cercano, sin palabrería ni promesas exageradas, y sin inventar datos (precios, cifras, testimonios).",
    o.business ? `Negocio: ${o.business}.` : "",
    o.network ? `Red: ${o.network === "tiktok" ? "TikTok" : "Instagram"}.` : "",
  ];
  const what = kind === "texto"
    ? "Escribe el TEXTO de la publicación: primera línea que enganche, 2–4 frases cortas, una llamada a la acción y, al final, 3–6 hashtags relevantes. Máximo 900 caracteres. Solo el texto, sin comillas ni explicaciones."
    : "Escribe el GUION de un vídeo vertical de 20–40 segundos: «Gancho (0–3 s):», luego 3–5 tomas numeradas con lo que se ve y lo que se dice, y «Cierre:» con una llamada a la acción. Frases cortas para decir a cámara. Solo el guion.";
  return [...base, what].filter(Boolean).join("\n");
}

/** Recorta, quita comillas o bloques de código que envuelvan la respuesta y limita el largo. */
export function cleanWritten(kind: WriteKind, text: string): string {
  let t = text.trim().replace(/^```[a-z]*\n?|```$/g, "").trim();
  if (/^["«“][^]*["»”]$/.test(t)) t = t.slice(1, -1).trim();
  return t.slice(0, kind === "texto" ? 2200 : 5000);
}
