"use server";

import { z } from "zod";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { getContext } from "@/lib/context";
import { geminiProvider, getModelNames, hasGeminiKey } from "@/lib/ai/gemini";
import { writePost } from "@/lib/ai/post-writer";
import { AiBlockedError, getAiContext } from "@/lib/ai/run";
import { WRITE_IDEA_MAX } from "@/lib/social/ai-writer";

const input = z.object({
  kind: z.enum(["texto", "guion"]),
  idea: z.string().trim().min(3, "Cuéntale en una frase de qué va.").max(WRITE_IDEA_MAX),
  businessId: z.uuid().nullable().optional(),
  network: z.enum(["instagram", "tiktok"]).nullable().optional(),
});

/** «Escribir con IA» en una publicación (Max, `aiScripts`). Devuelve el texto; la persona lo revisa antes de guardar. */
export async function writePostWithAi(raw: z.input<typeof input>): Promise<{ ok: true; text: string } | { ok: false; error: string; paywall?: boolean }> {
  if (!(await getEntitlements()).can("aiScripts")) return { ok: false, paywall: true, error: "Tu plan no incluye escribir con IA." };
  const p = input.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  if (!hasGeminiKey()) return { ok: false, error: "La IA no está configurada ahora mismo." };
  const { supabase, workspaceId } = await getContext();
  const biz = p.data.businessId ? (await supabase.from("businesses").select("name").eq("id", p.data.businessId).eq("workspace_id", workspaceId).maybeSingle()).data : null;
  try {
    const ctx = await getAiContext(geminiProvider(), getModelNames());
    return { ok: true, text: await writePost(ctx, p.data.kind, p.data.idea, { business: biz?.name ?? null, network: p.data.network ?? null }) };
  } catch (e) {
    if (e instanceof AiBlockedError) return { ok: false, error: e.message };
    console.error("[redes] escribir con IA:", e instanceof Error ? e.message : e);
    return { ok: false, error: "La IA no ha podido escribirlo ahora. Prueba otra vez en un momento." };
  }
}
