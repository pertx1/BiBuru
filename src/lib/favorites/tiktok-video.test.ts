import { describe, expect, it } from "vitest";
import { fetchTiktokInfo, isTiktokVideoUrl, parseOembed } from "./tiktok-video";

const PAGE = "https://www.tiktok.com/@akerra/video/7234567890123456789";

function fakeFetch(handler: (url: string) => Response) {
  const calls: string[] = [];
  const f = (async (input: string | URL) => { calls.push(String(input)); return handler(String(input)); }) as typeof fetch;
  return { f, calls };
}

describe("TikTok por la vía oficial (oEmbed)", () => {
  it("solo enlaces de vídeo de tiktok.com", () => {
    expect(isTiktokVideoUrl(PAGE)).toBe(true);
    expect(isTiktokVideoUrl("https://vm.tiktok.com/ZMabc/")).toBe(false);
    expect(isTiktokVideoUrl("https://www.tikwm.com/video/1")).toBe(false);
    expect(isTiktokVideoUrl("http://www.tiktok.com/@a/video/1")).toBe(false);
    expect(isTiktokVideoUrl("https://tiktok.com.evil.com/@a/video/1")).toBe(false);
  });

  it("lee título, autor y portada", () => {
    expect(parseOembed({ title: " Cómo doblar camisetas ", author_unique_id: "akerra", author_name: "AKERRA", thumbnail_url: "https://p16-sign.tiktokcdn.com/c.jpg" }))
      .toEqual({ title: "Cómo doblar camisetas", author: "akerra", cover: "https://p16-sign.tiktokcdn.com/c.jpg" });
    expect(parseOembed({ author_name: "AKERRA", thumbnail_url: "http://inseguro/c.jpg" })).toEqual({ title: null, author: "AKERRA", cover: null });
    expect(parseOembed({})).toBeNull();
    expect(parseOembed(null)).toBeNull();
  });

  it("llama solo al oEmbed de TikTok, sin seguir redirecciones", async () => {
    const { f, calls } = fakeFetch(() => Response.json({ title: "Hola", author_unique_id: "akerra" }));
    expect(await fetchTiktokInfo(PAGE, { f })).toEqual({ title: "Hola", author: "akerra", cover: null });
    expect(calls).toEqual([`https://www.tiktok.com/oembed?url=${encodeURIComponent(PAGE)}`]);
  });

  it("null si el vídeo es privado o no existe, y no llama con enlaces que no son de TikTok", async () => {
    const { f, calls } = fakeFetch(() => new Response("no", { status: 400 }));
    expect(await fetchTiktokInfo(PAGE, { f })).toBeNull();
    expect(await fetchTiktokInfo("https://example.com/video/1", { f })).toBeNull();
    expect(calls).toHaveLength(1);
  });
});
