import { describe, expect, it } from "vitest";
import { cleanPath, cleanUtm, isAnonId, signupHref, sourceFromReferrer, summarize } from "./events";

describe("embudo", () => {
  it("limpia UTM, rutas y fuentes sin guardar datos", () => {
    expect(cleanUtm(" TikTok Bio ")).toBe("tiktok-bio");
    expect(cleanUtm("")).toBeNull();
    expect(cleanUtm("a".repeat(80))).toHaveLength(40);
    expect(cleanPath("/vende?email=x@y.com#a")).toBe("/vende");
    expect(sourceFromReferrer("https://www.tiktok.com/@alguien/video/1", "biburu.app")).toBe("tiktok");
    expect(sourceFromReferrer("https://l.instagram.com/?u=x", "biburu.app")).toBe("instagram");
    expect(sourceFromReferrer("https://www.google.es/", "biburu.app")).toBe("google");
    expect(sourceFromReferrer("https://biburu.app/conoce", "biburu.app")).toBe("directo");
    expect(sourceFromReferrer("", "biburu.app")).toBe("directo");
    expect(sourceFromReferrer("no es url", "biburu.app")).toBe("directo");
    expect(isAnonId("00000000-0000-4000-8000-00000000000a")).toBe(true);
    expect(isAnonId("x")).toBe(false);
  });
  it("CTA con UTM", () => {
    expect(signupHref("tiendas", "hero")).toBe("/login?modo=crear&utm_source=biburu&utm_medium=landing&utm_campaign=tiendas&utm_content=hero");
  });
  it("resume por paso, fuente y día", () => {
    const s = summarize([
      { day: "2026-12-15", source: "tiktok", event: "landing_view", people: 10 },
      { day: "2026-12-16", source: "tiktok", event: "landing_view", people: 30 },
      { day: "2026-12-16", source: "directo", event: "landing_view", people: 10 },
      { day: "2026-12-16", source: "tiktok", event: "signup", people: 2 },
      { day: "2026-12-16", source: "x", event: "raro", people: 99 },
    ]);
    expect(s.totals.landing_view).toBe(50);
    expect(s.totals.signup).toBe(2);
    expect(s.conversionBp).toBe(400);
    expect(s.sources.map(([k]) => k)).toEqual(["tiktok", "directo"]);
    expect(s.days[0][0]).toBe("2026-12-16");
  });
});
