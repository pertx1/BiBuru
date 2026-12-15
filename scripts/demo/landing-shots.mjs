// Capturas para la portada pública (/conoce) con los datos de ejemplo de seed-demo.sql.
// Uso (con la app local levantada, ver scripts/e2e/README.md):
//   psql -v uid=$USER_ID -f scripts/demo/seed-demo.sql
//   USER_ID=<uuid> BIZ=<id de «Taller Norte»> node scripts/demo/landing-shots.mjs
// Escribe PNG en /tmp/conoce; luego `python3 scripts/demo/to-webp.py` los pasa a public/conoce/*.webp.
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
const shots = [
  ["escritorio-inicio", "/", { width: 1280, height: 800 }],
  ["escritorio-estadisticas", `/negocios/${biz}/estadisticas?periodo=custom&desde=${new Date(Date.now() - 210 * 864e5).toISOString().slice(0, 8)}01&hasta=${new Date().toISOString().slice(0, 10)}`, { width: 1280, height: 800 }, true],
  ["escritorio-stock", `/negocios/${biz}/stock`, { width: 1280, height: 800 }, true],
  ["movil-inicio", "/", { width: 390, height: 844 }],
  ["movil-tareas", "/tareas", { width: 390, height: 844 }],
  ["movil-pedidos", `/negocios/${biz}/pedidos`, { width: 390, height: 844 }],
  ["movil-ahorro", "/ahorro", { width: 390, height: 844 }],
];
const OUT = process.env.OUT ?? "/tmp/conoce";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
for (const [name, path, vp, noSidebar] of shots) {
  const ctx = await browser.newContext({ viewport: vp, locale: "es-ES", colorScheme: "light", deviceScaleFactor: 2 });
  await ctx.addCookies([{ name: "sb-localhost-auth-token", value: cookie, domain: "localhost", path: "/" }]);
  const page = await ctx.newPage();
  await page.goto("http://localhost:3100" + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  // Sin la barra lateral (240 px + 12 px de margen a cada lado) las cifras se leen mejor en la portada.
  await page.screenshot({ path: `${OUT}/${name}.png`, ...(noSidebar ? { clip: { x: 264, y: 0, width: vp.width - 264, height: vp.height } } : {}) });
  await ctx.close();
  console.log("OK", name);
}
await browser.close();
