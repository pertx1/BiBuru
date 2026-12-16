import { describe, expect, it } from "vitest";
import { fakeProvider } from "./fake";
import { writePost } from "./post-writer";
import type { AiContext } from "./run";
import { cleanWritten, writerPrompt } from "@/lib/social/ai-writer";

function fakeDb() {
  const usage: Record<string, unknown>[] = [];
  const rpc = async (name: string) => (name === "ai_spend" ? { data: [], error: null } : { data: 0, error: null });
  const from = () => ({
    insert: (row: Record<string, unknown>) => ({ select: () => ({ single: async () => { usage.push({ ...row }); return { data: { id: String(usage.length - 1) }, error: null }; } }) }),
    update: (patch: Record<string, unknown>) => ({ eq: async (_c: string, id: string) => { Object.assign(usage[Number(id)], patch); return { error: null }; } }),
    select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  });
  return { db: { rpc, from } as unknown as AiContext["supabase"], usage };
}

describe("escribir con IA (texto y guion)", () => {
  it("pasa por runAi con feature script y limpia la respuesta", async () => {
    const { db, usage } = fakeDb();
    const provider = fakeProvider(() => ({ text: "```\n«Nueva colección 🌙 ¿Cuál te llevas?»\n```" }));
    const out = await writePost({ supabase: db, workspaceId: "w", userId: "u", timezone: "Europe/Madrid", budgetCents: 1000, provider, models: { fast: "f", video: "v" }, globalSpend: async () => 0 }, "texto", "colección luna", { business: "Tienda Luna", network: "instagram" });
    expect(out).toBe("Nueva colección 🌙 ¿Cuál te llevas?");
    expect(usage[0]).toMatchObject({ feature: "script", ok: true });
    expect(provider.requests[0].system).toContain("Tienda Luna");
    expect(provider.requests[0].system).toContain("TEXTO");
  });
  it("el guion pide gancho, tomas y cierre; nada de inventar cifras", () => {
    expect(writerPrompt("guion", {})).toMatch(/Gancho[^]*Cierre/);
    expect(writerPrompt("texto", {})).toContain("sin inventar datos");
    expect(cleanWritten("texto", "x".repeat(3000))).toHaveLength(2200);
  });
});
