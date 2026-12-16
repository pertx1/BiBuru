import "server-only";
import { normalizePaste, pasteJsonSchema, pasteSystemPrompt, trimChat, type PasteCatalog, type PasteResult } from "@/lib/orders/paste";
import { AiError } from "./provider";
import { runAi, type AiContext } from "./run";

/**
 * Conversación pegada → pedido propuesto (sin guardar). Pasa por `runAi` (presupuesto, límite por minuto y registro en
 * `ai_usage` con `feature = 'paste_order'`). Lanza `AiBlockedError` / `AiError` como cualquier llamada a la IA.
 */
export async function extractOrderFromChat(ctx: AiContext, chat: string, catalog: PasteCatalog): Promise<PasteResult> {
  const text = trimChat(chat);
  const res = await runAi(ctx, "paste_order", {
    model: ctx.models.fast, system: pasteSystemPrompt(catalog), jsonSchema: pasteJsonSchema, thinking: "low",
    contents: [{ role: "user", parts: [{ text: `Conversación:\n"""\n${text}\n"""` }] }], temperature: 0.1, maxOutputTokens: 1200,
  }, { estimatedMicros: 2_000 });
  let raw: unknown;
  try { raw = JSON.parse(res.text); } catch { throw new AiError("La IA no ha devuelto un pedido legible. Prueba otra vez."); }
  return normalizePaste(raw, catalog);
}
