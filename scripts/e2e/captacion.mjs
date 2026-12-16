// Captación: importar pedidos (Shopify y genérico), calculadoras, /tiendas, /centros (formulario), embudo y capturas.
// Uso (con scripts/e2e/up.sh levantado): USER_ID=<uuid> BIZ=<uuid> [SHOTS=<carpeta>] node scripts/e2e/captacion.mjs
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { sessionCookie } from "./session.mjs";

const base = "http://localhost:3100";
const { BIZ, USER_ID } = process.env;
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const sql = (q) => execFileSync("psql", ["-h", "localhost", "-U", "postgres", "-d", "biburu_test", "-Atc", q], { env: { ...process.env, PGPASSWORD: "postgres" } }).toString().trim();
const ok = (cond, msg) => { if (!cond) { console.error("FALLO:", msg); process.exit(1); } console.log("OK", msg); };
let n = 0;
const shot = async (page, name, full = false) => { if (shots) await page.screenshot({ path: `${shots}/${String(++n).padStart(2, "0")}-${name}.png`, fullPage: full }); };

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES" });
const page = await ctx.newPage();

// ------------------------------------------------------------------ landings sin sesión + embudo
sql("truncate funnel_events, leads");
await page.goto(`${base}/conoce?utm_source=TikTok&utm_campaign=bio`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
ok(sql("select source from funnel_events where event='landing_view' limit 1") === "tiktok", "visita con utm_source=tiktok");
ok(await page.getByRole("link", { name: /Ver BiBuru para tiendas/ }).isVisible().catch(() => false) || (await page.getByText("¿Tienes tienda online?").count()) > 0, "/conoce enlaza a /tiendas");
const cta = await page.locator('a[href*="modo=crear"]').first().getAttribute("href");
ok(cta.includes("utm_campaign=conoce") && cta.includes("utm_medium=landing"), "CTA con UTM");

await page.goto(`${base}/tiendas`, { waitUntil: "networkidle" });
ok(await page.getByRole("heading", { level: 1 }).textContent().then((t) => t.includes("Tu tienda")), "/tiendas se ve");
await shot(page, "tiendas-hero");
await shot(page, "tiendas-completa", true);
await page.locator('a[href*="utm_campaign=tiendas"]').first().click({ noWaitAfter: true }).catch(() => {});
await page.waitForTimeout(1200);
ok(Number(sql("select count(*) from funnel_events where event='signup_click'")) >= 1, "clic en «Crear cuenta» medido");
ok(sql("select distinct source from funnel_events") === "tiktok", "atribución al primer contacto (tiktok) en todo");

await page.goto(`${base}/login?modo=crear`, { waitUntil: "networkidle" });
await page.getByRole("tab", { name: /Crear cuenta/ }).click().catch(() => {});
const fa = await page.locator('input[name="fa"]').first().inputValue().catch(() => "");
ok(/^[0-9a-f-]{36}$/.test(fa), "el registro lleva el id anónimo");

// Test: empezar y terminar.
await page.goto(`${base}/test`, { waitUntil: "networkidle" });
for (let i = 0; i < 6; i++) { await page.locator("main button").filter({ hasNotText: "Atrás" }).first().click(); await page.waitForTimeout(250); }
await page.waitForURL(/\?r=/, { timeout: 15000 });
await page.waitForTimeout(800);
ok(sql("select string_agg(event, ',' order by event) from funnel_events where event like 'test_%'") === "test_done,test_start", "test empezado y terminado");

// Calculadoras.
await page.goto(`${base}/calculadoras`, { waitUntil: "networkidle" });
await shot(page, "calculadoras");
await page.goto(`${base}/calculadoras/beneficio?p=30&c=10&e=4&m=0,5&canal=etsy&meta=500`, { waitUntil: "networkidle" });
ok((await page.locator("#res-t + p").textContent()).includes("12,05"), "beneficio por venta: 30 − 10 − 4 − 0,50 − 3,45 = 12,05 €");
ok((await page.getByText(/necesitas 42 ventas/).count()) === 1, "ventas para 500 €/mes");
await shot(page, "calc-beneficio");
await page.locator("#p").fill("40");
await page.waitForTimeout(600);
ok(page.url().includes("p=40"), "la URL sigue a los datos (compartible)");
await page.goto(`${base}/calculadoras/precio?c=8&e=3&canal=wallapop&margen=30`, { waitUntil: "networkidle" });
ok(/\d/.test(await page.locator("#res-t + p").textContent()), "precio de venta calculado");
await shot(page, "calc-precio");
await page.goto(`${base}/calculadoras/precio-colaboracion?red=instagram&formato=reel&seg=12000&inter=4&derechos=ads30`, { waitUntil: "networkidle" });
ok((await page.locator("#res-t + p").textContent()).includes("–"), "rango de colaboración");
ok((await page.getByRole("link", { name: /Hootsuite/ }).count()) === 1 && (await page.getByRole("link", { name: /Billo/ }).count()) === 1, "fuentes citadas");
await shot(page, "calc-colaboracion");
await shot(page, "calc-colaboracion-completa", true);

// Centros: formulario con honeypot y espera mínima.
await page.goto(`${base}/centros`, { waitUntil: "networkidle" });
await shot(page, "centros");
await page.locator("#center").fill("IES de Ejemplo");
await page.locator("#contact").fill("Ana");
await page.locator("#email").fill("ana@ies-ejemplo.es");
await page.locator("#students").fill("60");
await page.locator("#pide-informacion").scrollIntoViewIfNeeded();
await page.waitForTimeout(3200);
await shot(page, "centros-formulario");
await page.getByRole("button", { name: "Pedir información" }).click();
await page.getByText("¡Recibido!").waitFor({ timeout: 10000 });
ok(sql("select center_name || '|' || email || '|' || students || '|' || coalesce(source,'') from leads") === "IES de Ejemplo|ana@ies-ejemplo.es|60|tiktok", "solicitud guardada (con su fuente)");
await shot(page, "centros-recibido");

// ------------------------------------------------------------------ app: importar pedidos
await ctx.addCookies([sessionCookie(USER_ID)]);
const before = Number(sql(`select count(*) from orders where business_id='${BIZ}'`));
await page.goto(`${base}/negocios/${BIZ}/pedidos`, { waitUntil: "networkidle" });
ok(await page.getByRole("link", { name: "Importar" }).isVisible(), "Pedidos › Importar");
await page.getByRole("link", { name: "Importar" }).click();
await page.waitForURL(/importar/);
await page.waitForLoadState("networkidle");
await shot(page, "importar");
const fixtures = resolve("src/lib/orders/import/fixtures");
await page.locator('input[type="file"]').setInputFiles(`${fixtures}/shopify-orders.csv`);
await page.getByText("4 pedidos para importar").waitFor({ timeout: 10000 });
ok((await page.locator("#imp-channel").inputValue()) === "Shopify", "canal Shopify por defecto");
await shot(page, "importar-vista-previa");
await page.getByRole("button", { name: "Importar 4 pedidos" }).click();
await page.getByText("importados").first().waitFor({ timeout: 20000 });
await shot(page, "importar-hecho");
ok(Number(sql(`select count(*) from orders where business_id='${BIZ}'`)) === before + 4, "4 pedidos creados");
ok(sql(`select total_cents || '|' || paid_cents || '|' || status from orders where business_id='${BIZ}' and order_number='#1001'`) === "4995|4995|enviado", "#1001: total, cobrado y estado");
ok(sql(`select due_cents from orders where business_id='${BIZ}' and order_number='#1004'`) === "6050", "#1004 debe lo pendiente");
ok(sql(`select count(*) from orders where business_id='${BIZ}' and external_id like 'imp:%' and channel='Shopify'`) === "4", "external_id y canal");
// Otra vez el mismo archivo: nada nuevo.
await page.getByRole("button", { name: "Importar otro archivo" }).click();
await page.locator('input[type="file"]').setInputFiles(`${fixtures}/shopify-orders.csv`);
await page.getByText("Nada nuevo que importar").waitFor({ timeout: 10000 });
ok((await page.getByText("4 ya estaban importados").count()) === 1, "duplicados detectados");
// CSV genérico con mapeo.
await page.getByRole("button", { name: "Elegir otro archivo" }).click();
await page.locator('input[type="file"]').setInputFiles(`${fixtures}/generico.csv`);
await page.getByText("¿Qué es cada columna?").waitFor();
await shot(page, "importar-columnas", true);
await page.getByRole("button", { name: "Ver vista previa" }).click();
await page.getByText("3 pedidos para importar").waitFor({ timeout: 10000 });
ok((await page.getByText(/2 filas no se pueden leer/).count()) === 1, "filas malas avisadas");
await page.locator("#imp-channel").fill("Instagram");
await page.getByRole("button", { name: "Importar 3 pedidos" }).click();
await page.getByText("importados").first().waitFor({ timeout: 20000 });
ok(Number(sql(`select count(*) from orders where business_id='${BIZ}'`)) === before + 7, "3 más del CSV genérico");
ok(Number(sql(`select count(*) from stock_movements where order_id in (select id from orders where external_id like 'imp:%')`)) === 0, "lo importado no descuenta stock");

// Embudo (cuenta del dueño en este entorno).
await page.goto(`${base}/embudo`, { waitUntil: "networkidle" });
ok((await page.getByRole("heading", { name: "Embudo" }).count()) === 1, "panel «Embudo»");
ok((await page.getByRole("row", { name: /tiktok/ }).count()) >= 1, "fila de la fuente tiktok");
await shot(page, "embudo", true);

await browser.close();
console.log("Captación: todo bien.");
