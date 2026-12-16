// Capturas para las landings públicas (/conoce, /empieza, /vende, /crea) con los datos de ejemplo de seed-demo.sql.
// Uso (con la app local levantada con OWNER_EMAILS=dueno@example.com, para ver la versión que ve una cuenta nueva):
//   psql -v uid=$USER_ID -f scripts/demo/seed-demo.sql
//   USER_ID=<uuid> BIZ=<id de «Armario Vintage»> node scripts/demo/landing-shots.mjs
// La tarjeta «Mis números» (tarjeta-mis-numeros.webp) sale de scripts/demo/ruta-cards.tsx (formato post, solo %).
// Escribe PNG en /tmp/conoce (o $OUT); luego `python3 scripts/demo/to-webp.py` los pasa a public/conoce/*.webp.
//
// Encuadre (v2): nada de pantallas enteras con huecos. Dos tipos de recorte, siempre en claro y a 2x:
//  - «pantalla»: la página se desplaza hasta lo importante (`anchor`) y se recorta un trozo de pantalla de móvil (390 × `h`),
//    sin la barra inferior ni el botón flotante (van dentro del marco de móvil hecho con CSS en la landing);
//  - «tarjeta»: solo la tarjeta que lo demuestra (la racha, el colchón, los canales), con un margen de fondo alrededor.
import { chromium } from "playwright-core";
import crypto from "node:crypto";
import { mkdirSync } from "node:fs";

const SECRET = "super-secret-jwt-token-with-at-least-32-characters-long";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const claims = { sub: process.env.USER_ID, role: "authenticated", aud: "authenticated", email: "yo@example.com", exp: now + 3600, iat: now };
const h = b64({ alg: "HS256", typ: "JWT" }), p = b64(claims);
const jwt = `${h}.${p}.${crypto.createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url")}`;
const session = { access_token: jwt, refresh_token: "r", expires_at: now + 3600, expires_in: 3600, token_type: "bearer", user: { id: claims.sub, email: claims.email, aud: "authenticated", role: "authenticated" } };
const cookie = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");

const biz = process.env.BIZ;
const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
/** [nombre, ruta, tipo, ancla (texto o RegExp), alto del recorte de pantalla] */
const shots = [
  ["movil-pedidos", `/negocios/${biz}/pedidos`, "screen", /pedidos? (sin hacer )?por/, 760],
  ["movil-deudas", `/negocios/${biz}/pedidos?vista=deudas`, "screen", "¿Quién me", 760],
  ["movil-stock", `/negocios/${biz}/stock`, "screen", "Pedir ya", 760],
  ["movil-redes", "/redes", "screen", /diciembre|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre/i, 760],
  ["movil-ruta", "/ruta", "screen", "Tu ruta", 760],
  ["movil-mision", "/ruta/payment-note", "screen", "Tu ruta", 760],
  ["movil-redes-stats", "/redes?vista=estadisticas", "screen", "Seguidores en todas tus redes", 450],
  ["tarjeta-racha", "/ruta", "card", "Tu racha"],
  ["tarjeta-colchon", "/redes", "card", "Colchón de"],
  ["tarjeta-canales", `/negocios/${biz}/estadisticas`, "card", "¿Dónde ganas más?"],
];
const only = process.env.ONLY?.split(",");
const OUT = process.env.OUT ?? "/tmp/conoce";
// COLOR=dark captura en Noche (por defecto, claro). La app sigue al sistema; además se fija el tema de next-themes.
const COLOR = process.env.COLOR === "dark" ? "dark" : "light";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
for (const [name, path, kind, anchor, height] of shots) {
  if (only && !only.includes(name)) continue;
  const vp = kind === "desktop" ? DESKTOP : MOBILE;
  const ctx = await browser.newContext({ viewport: vp, locale: "es-ES", timezoneId: "Europe/Madrid", colorScheme: COLOR, deviceScaleFactor: 2, reducedMotion: "reduce" });
  await ctx.addCookies([{ name: "sb-localhost-auth-token", value: cookie, domain: "localhost", path: "/" }]);
  if (COLOR === "dark") await ctx.addInitScript(() => { try { localStorage.setItem("theme", "dark"); } catch {} });
  const page = await ctx.newPage();
  await page.goto("http://localhost:3100" + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  // Fuera lo flotante (barra inferior, botón «Nuevo pedido», avisos) y la cabecera pegada: el marco lo pone la landing.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el);
      if (cs.position === "fixed") el.style.setProperty("display", "none", "important");
      else if (cs.position === "sticky") el.style.setProperty("position", "static", "important");
    }
  });
  // Las tarjetas se buscan por su título (un texto suelto puede coincidir antes en otra parte de la página).
  const loc = !anchor ? null : kind === "card" ? page.getByRole("heading", { name: anchor }).first() : page.getByText(anchor).first();
  if (kind === "screen") {
    await loc.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 20));
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: 0, y: 0, width: vp.width, height } });
  } else if (kind === "card") {
    const card = loc.locator("xpath=ancestor::*[self::section or contains(@class,'rounded-xl') or contains(@class,'rounded-2xl')][1]");
    await card.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    const b = await card.boundingBox();
    const pad = 14;
    await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: Math.min(vp.width, b.width + pad * 2), height: b.height + pad * 2 } });
  } else {
    // Escritorio sin la barra lateral (240 px + márgenes): las cifras se leen mejor.
    await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: 264, y: 0, width: vp.width - 264, height: vp.height } });
  }
  await ctx.close();
  console.log("OK", name);
}
await browser.close();
