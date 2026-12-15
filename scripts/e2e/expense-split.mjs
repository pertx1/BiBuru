// Gastos generales repartidos por porcentajes entre negocios: formulario, lista de cada negocio, cifras y CSV.
// Uso: USER_ID=<uuid> node scripts/e2e/expense-split.mjs  (con scripts/e2e/up.sh levantado)
import pg from "pg";
import { chromium } from "playwright-core";
import { sessionCookie } from "./session.mjs";

const base = "http://localhost:3100";
const db = new pg.Client({ connectionString: "postgres://postgres:postgres@localhost:5432/biburu_test" });
await db.connect();
const q = async (s, p) => (await db.query(s, p)).rows;
const ok = (cond, msg) => { if (!cond) { console.error("FALLO:", msg); process.exit(1); } console.log("OK", msg); };
const U = process.env.USER_ID;
const ws = (await q("select default_workspace_id id from profiles where user_id=$1", [U]))[0].id;
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
await q("delete from businesses where workspace_id=$1 and name in ('Gastos generales','Akerra e2e','Oholtza e2e')", [ws]);
const mk = async (name, general = false) => (await q("insert into businesses (workspace_id,user_id,name,is_general) values ($1,$2,$3,$4) returning id", [ws, U, name, general]))[0].id;
const gen = await mk("Gastos generales", true), ak = await mk("Akerra e2e"), oh = await mk("Oholtza e2e");
const totals = async (biz) => Number((await q("select expense_cents from stats_totals($1,$2,$2,$3)", [ws, today, biz]))[0].expense_cents);

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "es-ES" });
await ctx.addCookies([sessionCookie(U)]);
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(e.message));

// 1) Gasto nuevo en «Gastos generales»: sale ya repartido a partes iguales entre los demás.
await page.goto(`${base}/negocios/${gen}/gastos`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Nuevo gasto" }).click();
await page.locator("#e-amount").fill("100");
await page.locator("#e-concept").fill("Alquiler local");
ok(await page.getByLabel("Repartir entre negocios").isChecked(), "en Gastos generales el reparto viene activado");
ok((await page.getByLabel("Porcentaje de Akerra e2e", { exact: true }).inputValue()) === "50" && (await page.getByLabel("Porcentaje de Oholtza e2e", { exact: true }).inputValue()) === "50", "a partes iguales entre los otros negocios");
// 2) 70 / 25 → no suma 100: avisa y no guarda.
await page.getByLabel("Porcentaje de Akerra e2e", { exact: true }).fill("70");
await page.getByLabel("Porcentaje de Oholtza e2e", { exact: true }).fill("25");
ok(await page.getByText("El reparto suma 95 %: tiene que sumar 100 %.").first().isVisible(), "avisa si no suma 100 %");
await page.getByLabel("Porcentaje de Oholtza e2e", { exact: true }).fill("30");
ok(await page.getByText("Total 100 %").isVisible(), "total 100 %");
await page.screenshot({ path: process.env.SHOT ?? "/tmp/expense-split.png" });
await page.getByRole("button", { name: "Guardar gasto" }).click();
await page.waitForTimeout(1500);
const e = (await q("select id from expenses where workspace_id=$1 and concept='Alquiler local'", [ws]))[0];
const splits = await q("select business_id, percent_bp from expense_splits where expense_id=$1 order by percent_bp desc", [e.id]);
ok(splits.length === 2 && splits[0].business_id === ak && splits[0].percent_bp === 7000 && splits[1].percent_bp === 3000, "guardado: Akerra 70 %, Oholtza 30 %");

// 3) Cifras: cada negocio su parte; Gastos generales 0; el total, 100 €.
ok(await totals(ak) === 7000 && await totals(oh) === 3000 && await totals(gen) === 0, `cifras: Akerra 70 €, Oholtza 30 €, Gastos generales 0 €`);

// 4) En la lista de Akerra sale su parte, y se puede abrir y editar desde ahí sin moverlo de negocio.
await page.goto(`${base}/negocios/${ak}/gastos`, { waitUntil: "networkidle" });
ok(await page.getByText(/−70,00\s€/).last().isVisible() && await page.getByText(/70 % de 100,00\s€.*de Gastos generales/).isVisible(), "Akerra ve su parte (70 € de 100 €)");
await page.getByText("Alquiler local").click();
await page.getByLabel("Porcentaje de Akerra e2e", { exact: true }).waitFor();
await page.getByRole("button", { name: "A partes iguales" }).click();
await page.getByRole("button", { name: "Guardar gasto" }).click();
await page.waitForTimeout(1500);
ok((await q("select business_id from expenses where id=$1", [e.id]))[0].business_id === gen, "editarlo desde Akerra no lo cambia de negocio");
ok(await totals(ak) === 5000 && await totals(oh) === 5000, "«A partes iguales» deja 50 / 50");

// 5) CSV de Oholtza con su parte; quitar el reparto lo devuelve entero a Gastos generales.
const csv = await page.evaluate(async (b) => (await fetch(`/api/export/gastos?negocio=${b}`)).text(), oh);
ok(/Alquiler local \(50 % de 100,00\s€\)/.test(csv) && csv.includes("50,00"), "CSV de Oholtza con su parte");
await page.goto(`${base}/negocios/${gen}/gastos`, { waitUntil: "networkidle" });
await page.getByText("Alquiler local").click();
await page.getByLabel("Repartir entre negocios").uncheck();
await page.getByRole("button", { name: "Guardar gasto" }).click();
await page.waitForTimeout(1500);
ok(await totals(gen) === 10000 && await totals(ak) === 0, "sin reparto vuelve a contar entero en Gastos generales");
ok(errors.length === 0, `sin errores de JavaScript ${errors.join(" | ")}`);
ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "sin scroll horizontal");
await q("delete from businesses where id in ($1,$2,$3)", [gen, ak, oh]);
await browser.close(); await db.end();
