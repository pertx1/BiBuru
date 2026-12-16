import { afterEach, describe, expect, it, vi } from "vitest";
import { falProvider, isQueueUrl, isResultUrl } from "./provider";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("fal.ai: solo se habla con su cola y su CDN (anti-SSRF)", () => {
  it("URLs de la cola", () => {
    expect(isQueueUrl("https://queue.fal.run/fal-ai/flux/requests/abc/status")).toBe(true);
    expect(isQueueUrl("https://evil.example/fal-ai/flux")).toBe(false);
    expect(isQueueUrl("https://user:pw@queue.fal.run/x")).toBe(false);
  });
  it("resultados solo del CDN de fal.ai", () => {
    expect(isResultUrl("https://v3.fal.media/files/a.jpg", null)).toBe(true);
    expect(isResultUrl("https://fal.media/files/a.jpg", null)).toBe(true);
    expect(isResultUrl("https://storage.googleapis.com/falserverless/a.png", null)).toBe(true);
    expect(isResultUrl("https://storage.googleapis.com/otro/a.png", null)).toBe(false);
    expect(isResultUrl("http://v3.fal.media/a.jpg", null)).toBe(false);
    expect(isResultUrl("https://fal.media.evil.com/a.jpg", null)).toBe(false);
    expect(isResultUrl("http://localhost:9900/files/a.jpg", "http://localhost:9900")).toBe(true);
  });
  it("sin FAL_KEY no está configurado y no llama a nadie", async () => {
    vi.stubEnv("FAL_KEY", "");
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect(falProvider.configured()).toBe(false);
    await expect(falProvider.submit("fal-ai/flux/schnell", {})).rejects.toThrow(/no está configurado/);
    expect(f).not.toHaveBeenCalled();
  });
  it("envía con la clave en la cabecera y rechaza URLs de estado de otro sitio", async () => {
    vi.stubEnv("FAL_KEY", "k-test");
    const f = vi.fn(async () => new Response(JSON.stringify({ request_id: "r1", status_url: "https://evil.example/s", response_url: "https://queue.fal.run/r" }), { status: 200 }));
    vi.stubGlobal("fetch", f);
    await expect(falProvider.submit("fal-ai/flux/schnell", { prompt: "x" })).rejects.toThrow(/inesperada/);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://queue.fal.run/fal-ai/flux/schnell");
    expect((init.headers as Record<string, string>).Authorization).toBe("Key k-test");
  });
  it("un 422 por contenido cuenta como rechazo por seguridad", async () => {
    vi.stubEnv("FAL_KEY", "k-test");
    const f = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: "COMPLETED" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: [{ type: "content_policy_violation" }] }), { status: 422 }));
    vi.stubGlobal("fetch", f);
    const r = await falProvider.poll({ statusUrl: "https://queue.fal.run/a/requests/1/status", responseUrl: "https://queue.fal.run/a/requests/1" }, "image");
    expect(r).toEqual({ state: "failed", error: "El proveedor lo rechazó por seguridad", blocked: true });
  });
  it("rechaza resultados de otros sitios antes de descargar", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    await expect(falProvider.download("https://169.254.169.254/latest")).rejects.toThrow(/no permitido/);
    expect(f).not.toHaveBeenCalled();
  });
});
