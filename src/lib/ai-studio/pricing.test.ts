import { describe, expect, it } from "vitest";
import { modelFromRow, type StudioModel } from "./catalog";
import {
  billableUnits, creditsPerUnit, creditsText, creditsToCents, DEFAULT_STUDIO_SETTINGS as S, eurosText, generationQuote, monthlyGiftKey, packQuote, packQuotes,
  settingsFromRow, stripeFeeCents, unitCostEurMicro, vatCents, withinGlobalCap,
} from "./pricing";

const model = (o: Partial<StudioModel>): StudioModel => ({
  id: "m", kind: "image", label: "M", description: "", style: "nano", endpoint: "fal-ai/x", endpointI2v: null, unit: "image",
  usdMicroPerUnit: 39_800, creditsPerUnit: null, durations: [], aspects: ["9:16", "1:1", "16:9"], active: true, sort: 0,
  priceCheckedOn: "2026-12-16", priceSource: null, note: null, ...o,
});

describe("packs: beneficio neto de 1–2 € por recarga", () => {
  it("IVA y Stripe de un pack de 4,99 €", () => {
    expect(vatCents(499, S)).toBe(87);          // 4,99 − 4,99/1,21
    expect(stripeFeeCents(499, S)).toBe(33);    // 1,5 % (7,5 → 8) + 25
  });
  it("los tres packs por defecto quedan entre 1 y 2 € y siguen ≥ 1 € si el proveedor sube un 5 %", () => {
    const qs = packQuotes(S);
    expect(qs.map((q) => [q.priceCents, q.credits])).toEqual([[499, 265], [999, 653], [1999, 1425]]);
    for (const q of qs) {
      expect(q.profitCents).toBeGreaterThanOrEqual(100);
      expect(q.profitCents).toBeLessThanOrEqual(200);
      expect(q.worstProfitCents).toBeGreaterThanOrEqual(100);
      expect(q.netCents).toBe(q.priceCents - q.vatCents - q.feeCents);
    }
  });
  it("un pack grande no pasa de 2 € de beneficio: da más créditos", () => {
    const q = packQuote(9999, S);
    expect(q.profitCents).toBeLessThanOrEqual(200);
    expect(q.profitCents).toBeGreaterThanOrEqual(100);
  });
  it("un pack demasiado pequeño no da créditos (no se ofrece)", () => {
    expect(packQuote(100, S).credits).toBe(0);
    expect(packQuotes({ ...S, packs: [100, 499] }).map((q) => q.priceCents)).toEqual([499]);
  });
  it("con otra comisión o sin IVA cambian los créditos, no el margen buscado", () => {
    const q = packQuote(999, { ...S, vatBp: 0, stripePercentBp: 290, stripeFixedCents: 30 });
    expect(q.profitCents).toBeGreaterThanOrEqual(100);
    expect(q.profitCents).toBeLessThanOrEqual(200);
  });
});

describe("créditos por generación", () => {
  it("coste en € con el tipo de cambio y créditos hacia arriba", () => {
    expect(unitCostEurMicro({ usdMicroPerUnit: 39_800 }, S)).toBe(37_810);
    expect(creditsPerUnit({ usdMicroPerUnit: 39_800, creditsPerUnit: null }, S)).toBe(4);
    expect(creditsPerUnit({ usdMicroPerUnit: 3_000, creditsPerUnit: null }, S)).toBe(1);  // nunca 0
    expect(creditsPerUnit({ usdMicroPerUnit: 70_000, creditsPerUnit: null }, S)).toBe(7);
    expect(creditsPerUnit({ usdMicroPerUnit: 70_000, creditsPerUnit: 9 }, S)).toBe(9);    // fijado por el dueño
  });
  it("vídeo por segundos; FLUX por megapíxel (1:1 son 2 MP)", () => {
    const kling = model({ kind: "video", style: "kling", unit: "second", usdMicroPerUnit: 70_000, durations: [5, 10] });
    expect(billableUnits(kling, "9:16", 10)).toBe(10);
    expect(generationQuote(kling, "9:16", 5, S)).toEqual({ credits: 35, costUsdMicro: 350_000, costEurMicro: 332_500 });
    const flux = model({ style: "flux", unit: "megapixel", usdMicroPerUnit: 3_000 });
    expect(generationQuote(flux, "9:16", null, S).credits).toBe(1);
    expect(generationQuote(flux, "1:1", null, S).credits).toBe(2);
  });
  it("lo que cobra cada pack siempre cubre el coste de lo que se puede generar con él", () => {
    const veo = model({ kind: "video", style: "veo", unit: "second", usdMicroPerUnit: 150_000, durations: [4, 6, 8] });
    for (const q of packQuotes(S)) {
      const gens = Math.floor(q.credits / generationQuote(veo, "9:16", 8, S).credits);
      const cost = gens * generationQuote(veo, "9:16", 8, S).costEurMicro / 10_000;
      expect(q.netCents - cost).toBeGreaterThanOrEqual(100);
    }
  });
  it("equivalencia en € con el pack del medio", () => {
    expect(creditsToCents(653, S)).toBe(999);
    expect(creditsToCents(4, S)).toBe(6);
  });
});

describe("textos, regalos y tope", () => {
  it("euros y créditos en español", () => {
    expect(eurosText(499)).toBe("4,99 €");
    expect(eurosText(123456)).toBe("1.234,56 €");
    expect(creditsText(1)).toBe("1 crédito");
    expect(creditsText(1425)).toBe("1.425 créditos");
  });
  it("clave del regalo mensual y tope global", () => {
    expect(monthlyGiftKey("2026-12-16")).toBe("plan:2026-12");
    expect(withinGlobalCap(49_000_000, 1_000_000, 5000)).toBe(true);
    expect(withinGlobalCap(49_500_000, 600_000, 5000)).toBe(false);
    expect(withinGlobalCap(1e12, 1, null)).toBe(true);
  });
  it("ajustes desde la base de datos: packs válidos, ordenados y sin repetir", () => {
    const s = settingsFromRow({ usd_eur_ppm: 900_000, credit_value_micro: 10_000, stripe_percent_bp: 150, stripe_fixed_cents: 25, vat_bp: 2100, buffer_bp: 500, min_profit_cents: 100, max_profit_cents: 200, packs: [1999, 499, 499, 50] });
    expect(s.packs).toEqual([499, 1999]);
    expect(settingsFromRow(null)).toEqual(S);
  });
  it("fila de modelo: formatos desconocidos fuera y duraciones ordenadas", () => {
    const m = modelFromRow({ id: "x", kind: "video", label: "X", description: "", style: "kling", endpoint: "a/b", endpoint_i2v: null, unit: "second", usd_micro_per_unit: 1, credits_per_unit: null, durations: [10, 5, 99], aspects: ["4:3", "16:9", "9:16"], active: true, sort: 0, price_checked_on: null, price_source: null, note: null });
    expect(m.durations).toEqual([5, 10]);
    expect(m.aspects).toEqual(["9:16", "16:9"]);
  });
});
