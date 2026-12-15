// Imágenes para compartir (Open Graph, 1200 × 630) de las landings: titular + capturas reales en marco de móvil.
// Uso: node scripts/demo/og-images.mjs  (después de to-webp.py). Escribe src/app/<ruta>/opengraph-image.jpg, que Next enlaza solo.
// No necesita la app levantada: monta una página HTML con las capturas de public/conoce y las letras de @fontsource.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

const root = resolve(".");
const f = (p) => "file://" + resolve(root, p);
const PAGES = [
  { route: "conoce", kicker: "Empieza · Vende · Crea", title: "Gana dinero en redes, aunque empieces hoy.", line: "Tus pedidos, tu contenido y tu dinero en un sitio.", shots: ["movil-ruta", "movil-pedidos", "movil-redes"] },
  { route: "empieza", kicker: "Empieza", title: "Día 1 de tu primer negocio.", line: "Una ruta de misiones paso a paso, aunque partas de cero.", shots: ["movil-mision", "movil-ruta"] },
  { route: "vende", kicker: "Vende", title: "40 pedidos en 4 chats. Cero dudas.", line: "Pedidos, quién te debe, stock y comisiones en un sitio.", shots: ["movil-deudas", "movil-pedidos"] },
  { route: "crea", kicker: "Crea", title: "Publica cada día sin quemarte.", line: "Calendario, colchón de contenido y qué funcionó.", shots: ["movil-redes-stats", "movil-redes"] },
  { route: "test", kicker: "Test de 1 minuto", title: "¿Qué negocio de redes te va?", line: "Seis preguntas y tu ruta para empezar.", shots: ["movil-ruta", "movil-mision"] },
];

const html = (p) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: FD; src: url(${f("node_modules/@fontsource-variable/funnel-display/files/funnel-display-latin-wght-normal.woff2")}); font-weight: 300 800; }
@font-face { font-family: FS; src: url(${f("node_modules/@fontsource-variable/funnel-sans/files/funnel-sans-latin-wght-normal.woff2")}); font-weight: 300 800; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; overflow: hidden; font-family: FS; color: #0a1a4a;
  background: radial-gradient(60% 70% at 0% 0%, #d2e3ff, transparent 70%), radial-gradient(55% 80% at 100% 100%, #5cc8ff, transparent 70%), radial-gradient(40% 50% at 80% 10%, #8fb0ff, transparent 70%), #bcd5ff; }
.text { position: absolute; left: 72px; top: 64px; width: 560px; }
.brand { display: flex; align-items: center; gap: 12px; font: 600 30px FD; }
.brand img { width: 48px; height: 48px; }
.kicker { display: inline-block; margin-top: 44px; padding: 6px 16px; border-radius: 999px; background: rgb(255 255 255 / .55); color: #1546e0; font: 500 24px FS; }
h1 { margin-top: 20px; font: 600 64px/1 FD; letter-spacing: -0.03em; }
p { margin-top: 22px; font: 400 28px/1.3 FS; color: #3d4d7a; }
.key { display: inline-block; margin-top: 30px; padding: 14px 28px; border-radius: 999px; color: #fff; font: 600 24px FS; background: linear-gradient(180deg, #3781fc, #1951fc); box-shadow: 0 14px 30px -12px rgb(25 81 252 / .7); }
.phones { position: absolute; right: 40px; top: 60px; width: 470px; height: 620px; }
.phone { position: absolute; width: 260px; padding: 6px; border-radius: 34px; background: linear-gradient(160deg, #fff, #d6e4ff);
  box-shadow: 0 40px 70px -28px rgb(25 81 252 / .6), 0 16px 30px -18px rgb(10 26 74 / .35); }
.phone img { display: block; width: 100%; border-radius: 28px; }
.phone.a { right: 10px; top: 0; transform: rotate(4deg); z-index: 2; }
.phone.b { right: 210px; top: 50px; transform: rotate(-6deg); opacity: .95; }
.phone.c { right: 330px; top: 110px; transform: rotate(-12deg); opacity: .9; width: 220px; }
</style></head><body>
<div class="text">
  <div class="brand"><img src="${f("public/brand/buru-128.webp")}">biburu</div>
  <span class="kicker">${p.kicker}</span>
  <h1>${p.title}</h1>
  <p>${p.line}</p>
  <span class="key">Crear cuenta gratis</span>
</div>
<div class="phones">${p.shots.map((s, i) => `<div class="phone ${["a", "b", "c"][i]}"><img src="${f(`public/conoce/${s}.webp`)}"></div>`).reverse().join("")}</div>
</body></html>`;

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--allow-file-access-from-files"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const p of PAGES) {
  // Desde un archivo (no setContent): así la página puede cargar las imágenes y letras locales con file://.
  const tmp = `${tmpdir()}/biburu-og-${p.route}.html`;
  writeFileSync(tmp, html(p));
  await page.goto("file://" + tmp, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  mkdirSync(`src/app/${p.route}`, { recursive: true });
  await page.screenshot({ path: `src/app/${p.route}/opengraph-image.jpg`, type: "jpeg", quality: 84 });
  console.log("OK", p.route);
}
await browser.close();
