import { describe, expect, it } from "vitest";
import { channelBreakdown } from "./channels";

describe("channelBreakdown", () => {
  it("agrupa por canal sin distinguir mayúsculas, resta coste y comisión y salta los cancelados", () => {
    const r = channelBreakdown([
      { channel: "Web", status: "enviado", total_cents: 10000, cost_cents: 3000, fee_cents: 500 },
      { channel: " web ", status: "sin_hacer", total_cents: 5000, cost_cents: 1000 },
      { channel: "Instagram", status: "enviado", total_cents: 4000, cost_cents: 1000, fee_cents: null },
      { channel: "Instagram", status: "cancelado", total_cents: 9999, cost_cents: 1 },
      { channel: null, status: "en_casa", total_cents: 1000, cost_cents: 0 },
    ]);
    expect(r.map((x) => x.channel)).toEqual(["Web", "Instagram", "Sin canal"]);
    expect(r[0]).toMatchObject({ orders: 2, salesCents: 15000, costCents: 4500, profitCents: 10500, marginPct: 70 });
    expect(r[1]).toMatchObject({ orders: 1, salesCents: 4000, profitCents: 3000, marginPct: 75 });
    expect(r[2].marginPct).toBe(100);
  });
  it("sin ventas no hay margen", () => {
    expect(channelBreakdown([{ channel: "Regalo", status: "enviado", total_cents: 0, cost_cents: 500 }])[0].marginPct).toBeNull();
    expect(channelBreakdown([])).toEqual([]);
  });
});
