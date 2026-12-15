import { describe, expect, it } from "vitest";
import { compact, followerDeltas, heatmap, hourClock, wallParts, weekPublishing } from "./insights";
import type { MediaRow } from "./stats";

const m = (posted_at: string, interactions: number): MediaRow => ({ id: posted_at, caption: null, permalink: null, thumbnail_url: null, posted_at, reach: null, views: null, interactions, likes: null, comments: null });

describe("wallParts", () => {
  it("usa la hora de Madrid (invierno = UTC+1)", () => {
    expect(wallParts("2026-12-16T19:30:00Z")).toEqual({ wd: 2, hour: 20, day: "2026-12-16" });
    expect(wallParts("2026-12-13T23:30:00Z")).toEqual({ wd: 0, hour: 0, day: "2026-12-14" });
  });
});

describe("heatmap", () => {
  it("media por casilla y 3 mejores huecos con al menos 2 publicaciones", () => {
    const media = [m("2026-12-16T19:00:00Z", 100), m("2026-12-09T19:10:00Z", 80), m("2026-12-17T17:00:00Z", 30), m("2026-12-10T17:00:00Z", 10), m("2026-12-12T11:00:00Z", 500)];
    const h = heatmap(media);
    const wed20 = h.cells.find((c) => c.wd === 2 && c.bin === 10)!;
    expect(wed20).toMatchObject({ posts: 2, avg: 90 });
    expect(h.max).toBe(500);
    expect(h.best.map((b) => [b.wd, b.bin])).toEqual([[2, 10], [3, 9]]); // el sábado solo tiene 1: no cuenta
    expect(h.best[0].lift).toBe(Math.round(((90 - 144) / 144) * 100));
  });
  it("sin publicaciones: vacío", () => {
    expect(heatmap([])).toMatchObject({ max: 0, best: [], posts: 0 });
  });
});

describe("hourClock", () => {
  it("mejor hora y cuántas veces más que el resto", () => {
    const c = hourClock([m("2026-12-16T18:30:00Z", 90), m("2026-12-15T18:00:00Z", 110), m("2026-12-15T11:00:00Z", 40), m("2026-12-14T11:00:00Z", 60)]);
    expect(c.best).toEqual({ hour: 19, posts: 2, avg: 100 });
    expect(c.ratio).toBe(2);
    expect(c.hours).toHaveLength(24);
  });
  it("sin bastantes datos no elige hora", () => {
    expect(hourClock([m("2026-12-16T18:30:00Z", 90)]).best).toBeNull();
  });
});

describe("weekPublishing", () => {
  it("cuenta por día de pared y elige la mejor", () => {
    const w = weekPublishing([m("2026-12-13T23:30:00Z", 5), m("2026-12-10T10:00:00Z", 50), m("2026-12-01T10:00:00Z", 999)], "2026-12-14");
    expect(w.from).toBe("2026-12-08");
    expect(w.total).toBe(2);
    expect(w.days.find((d) => d.day === "2026-12-13")!.count).toBe(0);
    expect(w.days.find((d) => d.day === "2026-12-14")!.count).toBe(1);
    expect(w.best?.interactions).toBe(50);
    expect(w.empty).toHaveLength(5);
  });
});

describe("followerDeltas", () => {
  it("diferencia con el día anterior; null si falta dato", () => {
    expect(followerDeltas([{ day: "2026-12-01", followers: 100 }, { day: "2026-12-02", followers: 112 }, { day: "2026-12-03", followers: null }, { day: "2026-12-04", followers: 120 }]))
      .toEqual([{ day: "2026-12-01", delta: null }, { day: "2026-12-02", delta: 12 }, { day: "2026-12-03", delta: null }, { day: "2026-12-04", delta: null }]);
  });
});

describe("compact", () => {
  it("formato de las maquetas", () => {
    expect(compact(18_400)).toBe("18,4 mil");
    expect(compact(9870)).toBe("9.870");
    expect(compact(1_250_000)).toBe("1,3 M");
    expect(compact(null)).toBe("—");
  });
});
