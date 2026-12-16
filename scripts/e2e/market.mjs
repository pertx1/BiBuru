// Tablón de marcas y link in bio de punta a punta, con capturas móviles (390×844, 2x).
// Uso (con la app levantada por up.sh y OWNER_EMAILS=dueno@example.com). Pone el modo «prelanzamiento» (planes aplicados, sin comisión):
//   psql … -f scripts/e2e/market-seed.sql && SHOTS=<carpeta> node scripts/e2e/market.mjs
import { chromium } from "playwright-core";
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { sessionCookie } from "./session.mjs";
import { setLaunchMode } from "./launch-mode.mjs";

const base = process.env.BASE ?? "http://localhost:3100";
const shots = process.env.SHOTS ?? "/tmp/market-shots";
mkdirSync(shots, { recursive: true });
setLaunchMode("prelaunch");
const sql = (q) => execSync(`psql -h localhost -U postgres -d biburu_test -Atc "${q.replace(/"/g, '\\"')}"`, { env: { ...process.env, PGPASSWORD: "postgres" } }).toString().trim();
// Sin el tutorial de Buru (lleva a Inicio en la primera visita y tapa las pantallas).
sql(`update profiles set onboarding = coalesce(onboarding, '{}'::jsonb) || '{"tour_done": true}'::jsonb`);
const uid = (email) => sql(`select id from auth.users where email='${email}'`);
const fail = (m) => { console.error("FALLO:", m); process.exitCode = 1; };
const ok = (c, m) => (c ? console.log("ok:", m) : fail(m));

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
async function as(email) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid" });
  if (email) await ctx.addCookies([sessionCookie(uid(email), email)]);
  return ctx.newPage();
}
let n = 0;
async function shot(page, name, path, { full = true } = {}) {
  if (path) await page.goto(base + path, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  // Recorre la página para que aparezca lo que entra al hacer scroll ([data-reveal] de las landings).
  if (full) await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
  await page.waitForTimeout(400);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) fail(`${name}: desplazamiento horizontal de ${overflow}px`);
  const file = `${shots}/${String(++n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: file, fullPage: full });
  console.log("captura", file);
}

// ---- Creadora (yo, plan gratis): tablón, detalle con muro de pago, solicitudes, ficha.
const yo = await as("yo@example.com");
await shot(yo, "tablon", "/ofertas");
ok(await yo.getByText("Vídeo probando nuestra crema de día").count() > 0, "el tablón enseña la oferta abierta de una marca aprobada");
const o1 = sql("select id from brand_offers where title like 'Vídeo probando%'");
const o3 = sql("select id from brand_offers where title like 'Reel en TikTok%'");
await shot(yo, "oferta-cumples", `/ofertas/${o1}`);
ok(await yo.getByText(/Cumples los requisitos/).count() > 0, "«Cumples los requisitos» con lo declarado");
ok(await yo.getByText(/Apúntate y consigue precio fundador|En la lista: nº/).count() > 0, "plan gratis: el muro de pago sale al solicitar (prelanzamiento: «Apúntate»)");
await shot(yo, "oferta-te-falta", `/ofertas/${o3}`);
ok(await yo.getByText(/Te falta/).count() > 0, "«Te falta…» en una oferta que no cumple");
await shot(yo, "solicitudes", "/ofertas/solicitudes");
ok(await yo.getByText("Aceptada").count() > 0, "la solicitud aceptada sale con su estado");
await shot(yo, "ficha", "/ofertas/ficha");
await shot(yo, "soy-marca-vacio", "/ofertas/marca");
await shot(yo, "nueva-marca", "/ofertas/marca/nueva");
await shot(yo, "ajustes-marca", "/ajustes#marca", { full: false });
await yo.goto(base + "/ofertas/moderar", { waitUntil: "load" });
// notFound() tras empezar el streaming puede responder 200: se comprueba que no enseña la cola.
ok(await yo.getByText("Taller Norte").count() === 0, "moderar: quien no es el dueño no ve la cola");

// Link in bio (editor) y su página pública en Gratis: activa, con «Hecho con biburu» (desde que la bio es gratis).
await shot(yo, "bio-editor", "/bio");
await shot(yo, "bio-gratis", "/@ana");
ok(await yo.locator('a[href="/conoce"]', { hasText: "Hecho con" }).count() === 1, "plan Gratis: /@ana activa con «Hecho con biburu»");

// ---- Marca aprobada: sus ofertas y las solicitudes; acepta a Marta.
const mk = await as("marca@example.com");
await shot(mk, "marca-ofertas", "/ofertas/marca");
await shot(mk, "marca-solicitudes", `/ofertas/marca/${o1}`);
await mk.getByRole("button", { name: "Aceptar" }).first().click();
await mk.waitForTimeout(1500);
ok(sql(`select status from brand_offer_applications where offer_id='${o1}'`) === "accepted", "la marca acepta la solicitud");
ok(sql(`select count(*) from brand_deals d join brand_offer_applications a on a.deal_ref = 'brand_deals:' || d.id where a.offer_id='${o1}' and d.status='aceptada'`) === "1", "aceptar crea la colaboración en el espacio de la creadora");
await shot(mk, "marca-aceptada", null);
await shot(mk, "nueva-oferta", "/ofertas/marca/nueva");

// ---- Dueño: moderación y su link in bio activo.
const du = await as("dueno@example.com");
await shot(du, "moderar", "/ofertas/moderar");
await du.getByRole("button", { name: "Aprobar" }).first().click();
await du.waitForTimeout(1500);
ok(sql("select status from brand_profiles where name='Taller Norte'") === "approved", "el dueño aprueba la marca pendiente");

// ---- Público (sin sesión): /marcas, /@tiendaclara, kit, clic y formulario.
const pub = await as(null);
await shot(pub, "marcas-landing", "/marcas");
await shot(pub, "bio-publica", "/@tiendaclara");
ok(await pub.getByText("Camiseta «Ola»").count() > 0, "la página pública activa enseña sus productos");
const href = await pub.locator('a[href*="/api/bio/clic"]').first().getAttribute("href");
const r = await fetch(base + href, { redirect: "manual" });
ok(r.status === 302 && /^https:\/\//.test(r.headers.get("location") ?? ""), "el clic redirige al enlace guardado");
ok(Number(sql("select coalesce(sum(clicks),0) from bio_clicks")) >= 1, "el clic se cuenta");
const evil = await fetch(`${base}/api/bio/clic?s=tiendaclara&l=00000000-0000-0000-0000-000000000000`, { redirect: "manual" });
ok(!(evil.headers.get("location") ?? "").startsWith("https://evil"), "sin redirección abierta");
await pub.waitForTimeout(3200);
await pub.fill('input[name="name"]', "Laura de Lumen");
await pub.fill('input[name="email"]', "laura@lumen.example.com");
await pub.fill('textarea[name="message"]', "Queremos proponerte una colaboración para la colección de verano.");
await pub.getByRole("button", { name: "Enviar propuesta" }).click();
await pub.getByText("Enviado").waitFor({ timeout: 8000 }).catch(() => {});
ok(Number(sql("select count(*) from bio_inquiries")) === 1, "«Trabaja conmigo» guarda la propuesta");
ok(sql("select status from brand_deals where brand = 'Laura de Lumen'") === "propuesta", "«Trabaja conmigo» crea una colaboración en «propuesta»");
await shot(pub, "bio-enviado", null, { full: false });
const hp = await fetch(base + "/api/bio/contacto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: "tiendaclara", t: Date.now() - 10000, name: "Bot", email: "b@b.es", message: "spam spam spam", web: "http://x" }) });
ok(hp.ok && Number(sql("select count(*) from bio_inquiries")) === 1, "el honeypot se descarta en silencio");
await shot(pub, "kit", "/@tiendaclara/kit");
const og = await fetch(base + "/u/tiendaclara/opengraph-image");
ok(og.ok && (og.headers.get("content-type") ?? "").startsWith("image/"), "imagen para compartir de la página");
await shot(du, "bio-editor-dueno", "/bio");

await browser.close();
