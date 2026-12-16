import { describe, expect, it } from "vitest";
import { checkRequirements, formatFollowers, mergeFollowers, minAgeOf, missingText, type CreatorFacts, type OfferRequirements } from "./requirements";

const offer = (o: Partial<OfferRequirements> = {}): OfferRequirements => ({ networks: ["instagram"], min_followers: {}, country: null, city: null, niches: [], min_age: 18, ...o });
const creator = (c: Partial<CreatorFacts> = {}): CreatorFacts => ({ followers: { instagram: 5000 }, synced: ["instagram"], country: "España", city: "Valencia", niches: ["Moda"], ageRange: "18_24", ...c });

describe("requisitos de una oferta", () => {
  it("cumple sin requisitos extra", () => {
    expect(checkRequirements(offer(), creator())).toEqual({ ok: true, missing: [] });
  });
  it("seguidores: basta una red que llegue; dice cuántos faltan en la más cercana", () => {
    const o = offer({ networks: ["instagram", "tiktok"], min_followers: { instagram: 10000, tiktok: 2000 } });
    expect(checkRequirements(o, creator({ followers: { instagram: 5000, tiktok: 2500 } })).ok).toBe(true);
    expect(checkRequirements(o, creator({ followers: { instagram: 9000, tiktok: 500 } })).missing).toEqual(["1.000 seguidores más en Instagram"]);
    expect(checkRequirements(offer({ networks: ["tiktok"] }), creator()).missing).toEqual(["una cuenta de TikTok"]);
    expect(checkRequirements(offer({ networks: ["tiktok"], min_followers: { tiktok: 20000 } }), creator()).missing).toEqual(["20 mil seguidores en TikTok"]);
  });
  it("zona sin acentos ni mayúsculas", () => {
    expect(checkRequirements(offer({ country: "espana", city: "VALENCIA" }), creator()).ok).toBe(true);
    expect(checkRequirements(offer({ city: "Madrid" }), creator()).missing).toEqual(["estar en Madrid"]);
    expect(checkRequirements(offer({ country: "España" }), creator({ country: null })).missing).toEqual(["decir tu país"]);
  });
  it("nichos: al menos uno en común", () => {
    expect(checkRequirements(offer({ niches: ["Belleza", "moda"] }), creator()).ok).toBe(true);
    expect(checkRequirements(offer({ niches: ["Gaming"] }), creator()).missing).toEqual(["un nicho de Gaming"]);
  });
  it("edad por tramos (sin edad dicha, falta decirla)", () => {
    expect(minAgeOf("16_17")).toBe(16);
    expect(checkRequirements(offer({ min_age: 16 }), creator({ ageRange: "16_17" })).ok).toBe(true);
    expect(checkRequirements(offer({ min_age: 18 }), creator({ ageRange: "16_17" })).missing).toEqual(["tener 18 años o más"]);
    expect(checkRequirements(offer({ min_age: 16 }), creator({ ageRange: "under_16" })).ok).toBe(false);
    expect(checkRequirements(offer(), creator({ ageRange: "undisclosed" })).missing).toEqual(["decir tu edad"]);
    expect(checkRequirements(offer({ min_age: 30 }), creator({ ageRange: "25_34" })).ok).toBe(false);
  });
  it("texto y cifras", () => {
    expect(missingText(["a", "b", "c"])).toBe("Te falta a, b y c");
    expect(missingText([])).toBe("");
    expect(formatFollowers(950)).toBe("950");
    expect(formatFollowers(12500)).toBe("12,5 mil");
    expect(formatFollowers(1_250_000)).toBe("1,3 M");
  });
  it("lo conectado manda sobre lo declarado", () => {
    expect(mergeFollowers({ instagram: 100 }, { instagram: 9000, tiktok: 300, youtube: "x" })).toEqual({ followers: { instagram: 100, tiktok: 300 }, synced: ["instagram"] });
  });
});
