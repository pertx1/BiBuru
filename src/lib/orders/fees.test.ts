import { describe, expect, it } from "vitest";
import { channelKey, describeFee, feeFor, feeForOrder, matchFeeRule, parseFeePercent, FEE_SUGGESTIONS } from "./fees";

const rules = [
  { channel: "Wallapop", percent_bp: 1000, fixed_cents: 0 },
  { channel: "Shopify", percent_bp: 210, fixed_cents: 25 },
  { channel: "Tienda web", percent_bp: 150, fixed_cents: 0 },
  { channel: "web", percent_bp: 300, fixed_cents: 0 },
  { channel: "Bizum", percent_bp: 0, fixed_cents: 0 },
];

describe("clave de canal", () => {
  it("sin mayúsculas, sin acentos y con símbolos como espacio (igual que fee_channel_key en SQL)", () => {
    expect(channelKey(" Tienda-WÉB (Shopify) ")).toBe("tienda web shopify");
    expect(channelKey("Señal Ñandú")).toBe("senal nandu");
    expect(channelKey("  ")).toBeNull();
    expect(channelKey(null)).toBeNull();
    expect(channelKey("---")).toBeNull();
  });
});

describe("qué regla aplica", () => {
  it("palabras completas, sin mayúsculas ni acentos; la más larga gana", () => {
    expect(matchFeeRule("wallapop", rules)?.channel).toBe("Wallapop");
    expect(matchFeeRule("WALLAPOP envío", rules)?.channel).toBe("Wallapop");
    expect(matchFeeRule("Tienda web", rules)?.channel).toBe("Tienda web");
    expect(matchFeeRule("Web", rules)?.channel).toBe("web");
    expect(matchFeeRule("Página web", rules)?.channel).toBe("web");
    expect(matchFeeRule("Webshop", rules)).toBeNull(); // no es la palabra «web»
    expect(matchFeeRule("Instagram", rules)).toBeNull();
    expect(matchFeeRule(null, rules)).toBeNull();
  });
});

describe("importe de la comisión", () => {
  it("redondea al céntimo (mitad hacia arriba) y suma el fijo", () => {
    expect(feeFor(1000, { percent_bp: 210, fixed_cents: 25 })).toBe(46); // 21 + 25
    expect(feeFor(1250, { percent_bp: 210, fixed_cents: 25 })).toBe(51); // 26,25 → 26 + 25
    expect(feeFor(50, { percent_bp: 1000, fixed_cents: 0 })).toBe(5);
    expect(feeFor(25, { percent_bp: 1000, fixed_cents: 0 })).toBe(3); // 2,5 → 3
    expect(feeFor(1, { percent_bp: 4999, fixed_cents: 0 })).toBe(0); // 0,4999 → 0
    expect(feeFor(1, { percent_bp: 5000, fixed_cents: 0 })).toBe(1); // 0,5 → 1
  });
  it("nunca más que el total; sin total o sin regla no hay comisión", () => {
    expect(feeFor(20, { percent_bp: 0, fixed_cents: 30 })).toBe(20);
    expect(feeFor(0, { percent_bp: 210, fixed_cents: 25 })).toBe(0);
    expect(feeFor(1000, null)).toBe(0);
    expect(feeForOrder(1000, "Instagram", rules)).toBe(0);
    expect(feeForOrder(1000, "Bizum", rules)).toBe(0);
    expect(feeForOrder(2000, "Wallapop", rules)).toBe(200);
  });
  it("importes grandes sin errores de coma flotante", () => {
    expect(feeFor(100_000_000, { percent_bp: 1050, fixed_cents: 30 })).toBe(10_500_030);
    expect(feeFor(123_456_789, { percent_bp: 333, fixed_cents: 0 })).toBe(4_111_111); // 4.111.111,07
  });
});

describe("textos y entrada", () => {
  it("describe la regla", () => {
    expect(describeFee({ percent_bp: 210, fixed_cents: 25 })).toBe("2,1 % + 0,25 €");
    expect(describeFee({ percent_bp: 0, fixed_cents: 0 })).toBe("0 %");
    expect(describeFee({ percent_bp: 0, fixed_cents: 30 })).toBe("0,30 €");
  });
  it("lee porcentajes de 0 a 50 %", () => {
    expect(parseFeePercent("2,1")).toBe(210);
    expect(parseFeePercent("2.1 %")).toBe(210);
    expect(parseFeePercent("")).toBe(0);
    expect(parseFeePercent("0")).toBe(0);
    expect(parseFeePercent("50")).toBe(5000);
    expect(parseFeePercent("51")).toBeNull();
    expect(parseFeePercent("abc")).toBeNull();
  });
  it("las sugerencias son reglas válidas y distintas", () => {
    const keys = FEE_SUGGESTIONS.map((s) => channelKey(s.channel));
    expect(new Set(keys).size).toBe(keys.length);
    for (const s of FEE_SUGGESTIONS) expect(s.percent_bp).toBeLessThanOrEqual(5000);
  });
});
