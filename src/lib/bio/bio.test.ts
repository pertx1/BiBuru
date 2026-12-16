import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildLinkUrl, normalizePhone, normalizeSlug, parseAtPath, productWhatsappUrl, RESERVED_SLUGS, slugError } from "./slug";
import { parseKit, parsePublicBio } from "./kit";

describe("nombres de usuario", () => {
  it("normaliza y valida", () => {
    expect(normalizeSlug("  @María López ")).toBe("maria-lopez");
    expect(slugError("maria.lopez")).toBeNull();
    expect(slugError("ab")).toMatch(/Mínimo/);
    expect(slugError(".abc")).toMatch(/Solo/);
    expect(slugError("a..b")).toMatch(/Solo/);
    expect(slugError("ajustes")).toMatch(/reservado/);
    expect(slugError("x".repeat(31))).toMatch(/Máximo/);
  });

  it("todas las rutas de primer nivel de la app están reservadas", () => {
    const root = join(process.cwd(), "src/app");
    const dirs = [...readdirSync(root, { withFileTypes: true }), ...readdirSync(join(root, "(app)"), { withFileTypes: true })]
      .filter((d) => d.isDirectory() && /^[a-z]/.test(d.name)).map((d) => d.name);
    expect(dirs.length).toBeGreaterThan(10);
    for (const d of dirs) expect(RESERVED_SLUGS, d).toContain(d);
  });

  it("la lista coincide con la de la migración", () => {
    // La última migración que redefine `bio_slug_reserved` manda.
    const dir = join(process.cwd(), "supabase/migrations");
    const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()
      .map((f) => readFileSync(join(dir, f), "utf8")).filter((t) => t.includes("function public.bio_slug_reserved")).pop()!;
    const fnSql = sql.slice(sql.indexOf("function public.bio_slug_reserved"));
    const block = /any \(array\[([\s\S]*?)\]\)/.exec(fnSql)![1];
    const fromSql = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect([...fromSql].sort()).toEqual([...RESERVED_SLUGS].sort());
  });

  it("rutas /@usuario", () => {
    expect(parseAtPath("/@maria")).toEqual({ slug: "maria", kit: false });
    expect(parseAtPath("/@Maria/kit")).toEqual({ slug: "maria", kit: true });
    expect(parseAtPath("/@m")).toBeNull();
    expect(parseAtPath("/@maria/otra")).toBeNull();
    expect(parseAtPath("/maria")).toBeNull();
    expect(parseAtPath("/@%E0%A4%A")).toBeNull();
  });
});

describe("enlaces", () => {
  it("teléfonos con prefijo", () => {
    expect(normalizePhone("600 11 22 33")).toBe("34600112233");
    expect(normalizePhone("+52 55 1234 5678")).toBe("525512345678");
    expect(normalizePhone("0044 7700 900123")).toBe("447700900123");
    expect(normalizePhone("12")).toBeNull();
  });
  it("cada tipo construye su URL https", () => {
    expect(buildLinkUrl("whatsapp", "600112233")).toBe("https://wa.me/34600112233");
    expect(buildLinkUrl("instagram", "@mi.tienda")).toBe("https://www.instagram.com/mi.tienda");
    expect(buildLinkUrl("instagram", "https://instagram.com/mi.tienda/")).toBe("https://www.instagram.com/mi.tienda");
    expect(buildLinkUrl("tiktok", "mitienda")).toBe("https://www.tiktok.com/@mitienda");
    expect(buildLinkUrl("shop", "mitienda.myshopify.com")).toBe("https://mitienda.myshopify.com/");
    expect(buildLinkUrl("link", "http://ejemplo.es/a?b=1")).toBe("https://ejemplo.es/a?b=1");
    expect(buildLinkUrl("link", "javascript:alert(1)")).toBeNull();
    expect(buildLinkUrl("link", "localhost")).toBeNull();
    expect(buildLinkUrl("instagram", "con espacio")).toBeNull();
    expect(buildLinkUrl("product", "")).toBeNull();
  });
  it("pedir un producto por WhatsApp con el mensaje escrito", () => {
    const u = productWhatsappUrl("34600112233", "Sudadera azul", 3500);
    expect(u.startsWith("https://wa.me/34600112233?text=")).toBe(true);
    expect(decodeURIComponent(u.split("text=")[1])).toBe("Hola, quiero pedir «Sudadera azul» (35,00 €). ¿Me dices cómo lo hacemos?");
  });
});

describe("página pública", () => {
  it("ignora lo que no es válido", () => {
    expect(parsePublicBio(null)).toBeNull();
    expect(parsePublicBio({ slug: "ana" })).toBeNull();
    const b = parsePublicBio({
      slug: "ana", display_name: "Ana", theme: "raro", whatsapp: "+34", show_contact: true, show_media_kit: false,
      avatar_url: "http://inseguro", links: [{ id: "1", kind: "link", label: "Web", url: "https://a.es" }, { id: "2", kind: "malo", label: "x" }, { id: "3", kind: "product", label: "Taza", price_cents: 1200 }],
      kit: { accounts: [{ platform: "instagram", followers: 10 }] },
    })!;
    expect(b.theme).toBe("cristal");
    expect(b.whatsapp).toBeNull();
    expect(b.avatarUrl).toBeNull();
    expect(b.links.map((l) => l.id)).toEqual(["1", "3"]);
    expect(b.links[1]).toMatchObject({ priceCents: 1200, url: null });
    expect(b.kit).toBeNull(); // sin show_media_kit no hay media kit aunque venga
  });
  it("media kit: suma seguidores y usa los declarados solo donde no hay cuenta", () => {
    const k = parseKit({
      accounts: [{ platform: "instagram", username: "ana", followers: 12000, reach_30d: 50000 }, { platform: "tiktok", followers: 3000, reach_30d: null }],
      declared: { instagram: 99999, youtube: 800 },
      top: [{ platform: "instagram", thumbnail_url: "https://x/1.jpg", permalink: "https://x/p/1", views: 100, interactions: 40 }, { platform: "x" }],
    })!;
    expect(k.accounts.map((a) => [a.platform, a.followers, !!a.declared])).toEqual([["instagram", 12000, false], ["tiktok", 3000, false], ["youtube", 800, true]]);
    expect(k.totalFollowers).toBe(15800);
    expect(k.reach30d).toBe(50000);
    expect(k.top).toHaveLength(1);
  });
});
