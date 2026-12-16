import { describe, expect, it } from "vitest";
import { fakeProvider } from "./fake";
import { extractOrderFromChat } from "./paste-order";
import type { AiContext } from "./run";
import { matchProduct, normalizePaste, trimChat, PASTE_MAX_CHARS, type PasteCatalog } from "@/lib/orders/paste";

/** Cliente mínimo en memoria para runAi (presupuesto, límite y registro de uso). */
function fakeDb(spentMicros = 0) {
  const usage: Record<string, unknown>[] = [];
  const rpc = async (name: string) => name === "ai_spend" ? { data: spentMicros ? [{ feature: "chat", calls: 1, input_tokens: 1, output_tokens: 1, cost_micros: spentMicros }] : [], error: null } : { data: 0, error: null };
  const from = () => ({
    insert: (row: Record<string, unknown>) => ({ select: () => ({ single: async () => { usage.push({ ...row }); return { data: { id: String(usage.length - 1) }, error: null }; } }) }),
    update: (patch: Record<string, unknown>) => ({ eq: async (_c: string, id: string) => { Object.assign(usage[Number(id)], patch); return { error: null }; } }),
    select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  });
  return { db: { rpc, from } as unknown as AiContext["supabase"], usage };
}

const catalog: PasteCatalog = {
  products: [
    { id: "p1", name: "Camiseta Luna", price_cents: 2200, cost_cents: 800 },
    { id: "p2", name: "Sudadera Sol", price_cents: 3900, cost_cents: 1500 },
  ],
  designs: ["Luna", "Sol"], channels: ["WhatsApp", "Instagram"],
};
const chat = `[10:02] Marta: Hola! Quiero la camiseta luna en M y dos sudaderas sol talla L
[10:03] Yo: Perfecto, 22 € la camiseta y 39 € cada sudadera
[10:05] Marta: Ya te he hecho el bizum. Envíalo a C/ Mayor 3, 28001 Madrid. Mi móvil 612 345 678`;
const answer = { customer: "Marta", phone: "612 345 678", channel: "whatsapp", address: "C/ Mayor 3, 28001 Madrid", paid: true,
  items: [{ product: "Camiseta Luna", size: "m", quantity: 1, unit_price_eur: 22 }, { product: "sudadera sol", size: "L", quantity: 2, unit_price_eur: 0 }, { product: "Taza", quantity: 1 }] };

describe("pegar el chat → pedido", () => {
  it("rellena cliente, contacto, canal, líneas con el catálogo, dirección y «ya pagó»; avisa de lo que falta", async () => {
    const { db, usage } = fakeDb();
    const provider = fakeProvider(() => ({ text: JSON.stringify(answer) }));
    const r = await extractOrderFromChat({ supabase: db, workspaceId: "w", userId: "u", timezone: "Europe/Madrid", budgetCents: 1000, provider, models: { fast: "f", video: "v" }, sleep: async () => {}, globalSpend: async () => 0 }, chat, catalog);
    expect(r.fields).toEqual({ customer: "Marta", channel: "WhatsApp", customer_phone: "612 345 678", customer_instagram: "", customer_email: "", notes: "Dirección: C/ Mayor 3, 28001 Madrid" });
    expect(r.lines).toEqual([
      { product_id: "p1", product_name: "Camiseta Luna", color: "", size: "M", garment: "", quantity: "1", unit_price: "22,00", unit_cost: "8,00" },
      { product_id: "p2", product_name: "Sudadera Sol", color: "", size: "L", garment: "", quantity: "2", unit_price: "39,00", unit_cost: "15,00" },
      { product_id: null, product_name: "Taza", color: "", size: "", garment: "", quantity: "1", unit_price: "", unit_cost: "" },
    ]);
    expect(r.paid).toBe(true);
    expect(r.warnings).toEqual(["«Taza» no está en tu catálogo.", "Falta el precio de «Taza»."]);
    // Pasa por runAi: queda registrado con su función y el catálogo va en las instrucciones.
    expect(usage[0]).toMatchObject({ feature: "paste_order", ok: true });
    expect(provider.requests[0].system).toContain("Camiseta Luna | Sudadera Sol");
    expect(JSON.stringify(provider.requests[0].contents)).toContain("Ya te he hecho el bizum");
  });

  it("sin presupuesto no llama al modelo", async () => {
    const { db } = fakeDb(10_000_000);
    const provider = fakeProvider(() => ({ text: "{}" }));
    await expect(extractOrderFromChat({ supabase: db, workspaceId: "w", userId: "u", timezone: "Europe/Madrid", budgetCents: 1000, provider, models: { fast: "f", video: "v" }, globalSpend: async () => 0 }, chat, catalog)).rejects.toMatchObject({ reason: "blocked" });
    expect(provider.requests).toHaveLength(0);
  });

  it("respuesta rara o vacía: nunca rompe y avisa", () => {
    expect(normalizePaste(null, catalog)).toMatchObject({ lines: [], paid: false, warnings: [expect.stringContaining("No he encontrado productos")] });
    expect(normalizePaste({ items: [{ product: "Camiseta Luna", quantity: "x" }], instagram: "@marta.ok", email: "no", paid: "sí" }, catalog))
      .toMatchObject({ fields: { customer_instagram: "@marta.ok", customer_email: "" }, lines: [{ quantity: "1", unit_price: "22,00" }], paid: false });
  });

  it("empareja productos con el catálogo solo si no hay duda", () => {
    expect(matchProduct("camiseta luna", catalog.products)?.id).toBe("p1");
    expect(matchProduct("la sudadera sol negra", catalog.products)?.id).toBe("p2");
    expect(matchProduct("algo", catalog.products)).toBeNull();
  });

  it("un chat muy largo se recorta por el principio (lo último es lo que cuenta)", () => {
    const long = `${"a".repeat(PASTE_MAX_CHARS)}FINAL`;
    expect(trimChat(long).endsWith("FINAL")).toBe(true);
    expect(trimChat(long)).toHaveLength(PASTE_MAX_CHARS);
  });
});
