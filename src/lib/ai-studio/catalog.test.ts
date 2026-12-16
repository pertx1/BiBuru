import { describe, expect, it } from "vitest";
import { acceptsReference, buildFalInput, endpointFor, modelUsable, needsReference, parseFalOutput, sniffMime, type StudioModel } from "./catalog";
import { topupFacts } from "./topup-core";

const base: StudioModel = {
  id: "m", kind: "image", label: "M", description: "", style: "flux", endpoint: "fal-ai/flux/schnell", endpointI2v: null, unit: "megapixel",
  usdMicroPerUnit: 3000, creditsPerUnit: null, durations: [], aspects: ["9:16", "1:1", "16:9"], active: true, sort: 0, priceCheckedOn: null, priceSource: null, note: null,
};
const req = { prompt: " Una taza ", aspect: "9:16" as const, duration: null, refUrl: null };

describe("modelos", () => {
  it("solo se usan los activos, con precio y con formato de petición comprobado", () => {
    expect(modelUsable(base)).toBe(true);
    expect(modelUsable({ ...base, active: false })).toBe(false);
    expect(modelUsable({ ...base, usdMicroPerUnit: null })).toBe(false);
    expect(modelUsable({ ...base, style: "ideogram" })).toBe(false);
    expect(modelUsable({ ...base, kind: "video", durations: [] })).toBe(false);
  });
  it("imagen → vídeo: Wan solo desde imagen; Kling de las dos formas", () => {
    const wan = { ...base, kind: "video" as const, style: "wan" as const, endpoint: null, endpointI2v: "alibaba/wan-3.0/image-to-video", durations: [5] };
    expect(needsReference(wan)).toBe(true);
    expect(acceptsReference(wan)).toBe(true);
    const kling = { ...base, kind: "video" as const, style: "kling" as const, endpoint: "t2v", endpointI2v: "i2v", durations: [5, 10] };
    expect(needsReference(kling)).toBe(false);
    expect(endpointFor(kling, true)).toBe("i2v");
    expect(endpointFor(kling, false)).toBe("t2v");
    expect(acceptsReference(base)).toBe(false);
  });
});

describe("petición a fal.ai: filtro de seguridad siempre encendido", () => {
  it("imágenes", () => {
    expect(buildFalInput(base, req)).toEqual({ prompt: "Una taza", image_size: "portrait_16_9", num_images: 1, enable_safety_checker: true });
    expect(buildFalInput({ ...base, style: "nano" }, { ...req, aspect: "1:1" })).toMatchObject({ aspect_ratio: "1:1", safety_tolerance: "1", output_format: "jpeg" });
    expect(buildFalInput({ ...base, style: "seedream" }, req)).toMatchObject({ image_size: { width: 1440, height: 2560 }, enable_safety_checker: true });
  });
  it("vídeos: duración en el formato de cada modelo y la foto en su campo", () => {
    const v = { ...base, kind: "video" as const, durations: [5, 10] };
    expect(buildFalInput({ ...v, style: "kling" }, { ...req, duration: 10 })).toMatchObject({ duration: "10", aspect_ratio: "9:16", generate_audio: false, enable_safety_checker: true });
    expect(buildFalInput({ ...v, style: "kling" }, { ...req, duration: 5, refUrl: "https://x/ref.jpg" })).toMatchObject({ start_image_url: "https://x/ref.jpg", duration: "5" });
    expect(buildFalInput({ ...v, style: "veo" }, { ...req, duration: 6, aspect: "1:1" })).toMatchObject({ duration: "6s", aspect_ratio: "9:16", safety_tolerance: "1" });
    expect(buildFalInput({ ...v, style: "minimax" }, { ...req, duration: 6, refUrl: "https://x/r.jpg" })).toMatchObject({ image_url: "https://x/r.jpg", duration: 6, enable_safety_checker: true });
    expect(buildFalInput({ ...v, style: "wan" }, { ...req, duration: 5, refUrl: "https://x/r.jpg" })).toMatchObject({ start_image_url: "https://x/r.jpg", enable_safety_checker: true });
  });
});

describe("respuesta de fal.ai", () => {
  it("primera imagen, vídeo, rechazo por seguridad y vacío", () => {
    expect(parseFalOutput("image", { images: [{ url: "https://v3.fal.media/a.jpg", content_type: "image/jpeg" }] })).toEqual({ url: "https://v3.fal.media/a.jpg", mime: "image/jpeg" });
    expect(parseFalOutput("video", { video: { url: "https://v3.fal.media/a.mp4" } })).toEqual({ url: "https://v3.fal.media/a.mp4", mime: "video/mp4" });
    expect(parseFalOutput("image", { images: [{ url: "x" }], has_nsfw_concepts: [true] })).toEqual({ blocked: true });
    expect(parseFalOutput("image", {})).toHaveProperty("error");
  });
  it("tipo de archivo por los bytes", () => {
    expect(sniffMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffMime(new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]))).toBe("video/mp4");
    expect(sniffMime(new TextEncoder().encode("<html>"))).toBeNull();
  });
});

describe("recarga desde el webhook", () => {
  const s = { object: "checkout.session", id: "cs_1", client_reference_id: "6f1c2a3b-1111-4222-8333-444455556666", amount_total: 499, payment_status: "paid", metadata: { kind: "studio_topup", credits: "265", pack_cents: "499" } };
  it("lee la sesión pagada", () => {
    expect(topupFacts(s)).toEqual({ session: "cs_1", userId: s.client_reference_id, credits: 265, packCents: 499, amount: 499, paid: true });
  });
  it("no paga si falta dinero, si no está pagada o si no es una recarga", () => {
    expect(topupFacts({ ...s, amount_total: 300 })?.paid).toBe(false);
    expect(topupFacts({ ...s, payment_status: "unpaid" })?.paid).toBe(false);
    expect(topupFacts({ ...s, metadata: { ...s.metadata, kind: "market_fee" } })).toBeNull();
    expect(topupFacts({ ...s, metadata: { ...s.metadata, credits: "-5" } })).toBeNull();
    expect(topupFacts({ ...s, client_reference_id: "x", metadata: { ...s.metadata } })).toBeNull();
  });
});
