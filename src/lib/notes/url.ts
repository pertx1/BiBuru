/** ¿El texto capturado es solo un enlace? (para enviarlo a Favoritos en la Fase 7) */
export function extractUrl(text: string): string | null {
  const m = /^\s*(https?:\/\/[^\s]+)\s*$/i.exec(text);
  return m ? m[1] : null;
}
