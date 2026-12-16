import "server-only";
import { cleanWritten, writerPrompt, WRITE_IDEA_MAX, type WriteKind } from "@/lib/social/ai-writer";
import { runAi, type AiContext } from "./run";

/** Texto o guion de una publicación a partir de la idea. Pasa por `runAi` (`feature = 'script'`, presupuesto y límites). */
export async function writePost(ctx: AiContext, kind: WriteKind, idea: string, o: { business?: string | null; network?: "instagram" | "tiktok" | null } = {}): Promise<string> {
  const res = await runAi(ctx, "script", {
    model: ctx.models.fast, system: writerPrompt(kind, o), thinking: "low", temperature: 0.8, maxOutputTokens: kind === "texto" ? 500 : 900,
    contents: [{ role: "user", parts: [{ text: `Idea: ${idea.trim().slice(0, WRITE_IDEA_MAX)}` }] }],
  }, { estimatedMicros: 2_000 });
  const out = cleanWritten(kind, res.text);
  if (!out) throw new Error("Respuesta vacía");
  return out;
}
