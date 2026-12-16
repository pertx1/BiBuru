import { describe, expect, it } from "vitest";
import { collabRange, engagementFactor, tierFor } from "./collab";
import { CALC_CHANNELS, centsToField, channelById, parseCount, parseMoney, parsePercent, toQuery } from "./common";
import { nicePrice, priceFor } from "./price";
import { computeProfit } from "./profit";

const base = { costCents: 0, shippingCents: 0, packagingCents: 0, adsCents: 0, feePercentBp: 0, feeFixedCents: 0 };

describe("comunes", () => {
  it("lee importes, porcentajes y números como los escribe la gente", () => {
    expect(parseMoney("12,50")).toBe(1250);
    expect(parseMoney("12.5 €")).toBe(1250);
    expect(parseMoney("")).toBe(0);
    expect(parseMoney("abc")).toBeNull();
    expect(parseMoney("-3")).toBeNull();
    expect(parsePercent("2,1 %")).toBe(210);
    expect(parsePercent("101")).toBeNull();
    expect(parsePercent("45", 5000)).toBe(4500);
    expect(parsePercent("101", 5000)).toBeNull();
    expect(parseCount("12.000")).toBe(12000);
    expect(parseCount("1,5")).toBeNull();
    expect(centsToField(1250)).toBe("12,50");
    expect(centsToField(1200)).toBe("12");
    expect(toQuery({ p: "12", c: "", n: 0, x: null })).toBe("p=12");
  });
  it("los canales salen de las sugerencias de la app", () => {
    expect(channelById("shopify")).toMatchObject({ percent_bp: 210, fixed_cents: 25 });
    expect(channelById("etsy")).toMatchObject({ percent_bp: 1050, fixed_cents: 30 });
    expect(CALC_CHANNELS.map((c) => c.id)).toEqual(["vinted", "wallapop", "etsy", "shopify", "instagram", "paypal", "otro"]);
  });
});

describe("beneficio por venta", () => {
  it("resta coste, envío, comisión, embalaje y anuncios", () => {
    const r = computeProfit({ priceCents: 3000, costCents: 1000, shippingCents: 400, packagingCents: 50, adsCents: 200, feePercentBp: 1050, feeFixedCents: 30, goalCents: 50000 });
    expect(r.feeCents).toBe(345); // 10,5 % de 30 € = 3,15 € + 0,30 €
    expect(r.profitCents).toBe(3000 - 1000 - 400 - 50 - 200 - 345);
    expect(r.marginBp).toBe(Math.round((1005 * 10000) / 3000));
    expect(r.salesForGoal).toBe(Math.ceil(50000 / 1005));
  });
  it("sin beneficio no hay ventas para el objetivo", () => {
    const r = computeProfit({ priceCents: 1000, costCents: 1200, shippingCents: 0, packagingCents: 0, adsCents: 0, feePercentBp: 0, feeFixedCents: 0, goalCents: 10000 });
    expect(r.profitCents).toBe(-200);
    expect(r.salesForGoal).toBeNull();
    expect(computeProfit({ ...base, priceCents: 0, goalCents: 0 }).marginBp).toBeNull();
  });
});

describe("a cuánto vendo", () => {
  it("el precio cumple el margen tras la comisión, y es el mínimo", () => {
    const i = { ...base, costCents: 1000, shippingCents: 300, feePercentBp: 210, feeFixedCents: 25, mode: "margin" as const, marginBp: 3000, profitCents: 0 };
    const r = priceFor(i);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.profitCents * 10000).toBeGreaterThanOrEqual(3000 * r.priceCents);
    const less = priceFor({ ...i }); // determinista
    expect(less).toEqual(r);
    // Un céntimo menos ya no llega.
    const fee = Math.floor(((r.priceCents - 1) * 210 + 5000) / 10000) + 25;
    expect((r.priceCents - 1 - fee - 1300) * 10000).toBeLessThan(3000 * (r.priceCents - 1));
    expect(r.niceCents).toBeGreaterThanOrEqual(r.priceCents);
  });
  it("con beneficio fijo", () => {
    const r = priceFor({ ...base, costCents: 800, feePercentBp: 1000, mode: "profit", marginBp: 0, profitCents: 500 });
    expect(r).toMatchObject({ ok: true, priceCents: 1444 }); // 14,44 − 1,44 (10 %) − 8 = 5,00
  });
  it("imposible si comisión + margen llegan al 100 %", () => {
    expect(priceFor({ ...base, costCents: 100, feePercentBp: 5000, mode: "margin", marginBp: 5000, profitCents: 0 }).ok).toBe(false);
    expect(priceFor({ ...base, mode: "profit", marginBp: 0, profitCents: 0 }).ok).toBe(false);
  });
  it("precio bonito", () => {
    expect(nicePrice(2341)).toBe(2390);
    expect(nicePrice(2395)).toBe(2490);
    expect(nicePrice(2390)).toBe(2390);
  });
});

describe("precio de una colaboración", () => {
  it("100 € por cada 10.000 seguidores con interacción normal y foto", () => {
    const r = collabRange({ network: "instagram", format: "post", followers: 10000, engagementBp: 300, usage: "none", ugcLevel: "standard" });
    expect(r.lowCents).toBe(7500);
    expect(r.highCents).toBe(12500);
    expect(r.tier?.id).toBe("micro");
    expect(r.steps.length).toBeGreaterThan(2);
  });
  it("la interacción ajusta entre ×0,5 y ×2", () => {
    expect(engagementFactor(600)).toBe(2);
    expect(engagementFactor(3000)).toBe(2);
    expect(engagementFactor(30)).toBe(0.5);
    expect(engagementFactor(0)).toBe(1);
  });
  it("mínimo por publicación y aviso con pocas cuentas", () => {
    const r = collabRange({ network: "tiktok", format: "story", followers: 500, engagementBp: 0, usage: "none", ugcLevel: "standard" });
    expect(r.lowCents).toBe(1500);
    expect(r.highCents).toBe(2500);
    expect(r.notes.length).toBe(1);
    expect(tierFor(500)).toBeNull();
  });
  it("UGC no depende de los seguidores y los derechos suman", () => {
    const a = collabRange({ network: "instagram", format: "ugc", followers: 0, engagementBp: 0, usage: "none", ugcLevel: "standard" });
    expect([a.lowCents, a.highCents]).toEqual([20000, 40000]);
    const b = collabRange({ network: "instagram", format: "ugc", followers: 999999, engagementBp: 0, usage: "ads30", ugcLevel: "standard" });
    expect([b.lowCents, b.highCents]).toEqual([23000, 52000]);
    expect(b.tier).toBeNull();
  });
});
