// Ahorro en el móvil (390 px): disponible = beneficio neto − ahorro, hucha, ingreso personal, apartar, cifras, widget de Inicio y sin scroll horizontal.
// Uso: USER_ID=<uuid> node scripts/e2e/savings.mjs  (con scripts/e2e/up.sh levantado). SHOT=ruta para la captura del widget.
import pg from "pg";
import { chromium } from "playwright-core";
import { sessionCookie } from "./session.mjs";

const base = "http://localhost:3100";
const db = new pg.Client({ connectionString: "postgres://postgres:postgres@localhost:5432/biburu_test" });
await db.connect();
const q = async (s, p) => (await db.query(s, p)).rows;
const ok = (cond, msg) => { if (!cond) { console.error("FALLO:", msg); process.exit(1); } console.log("OK", msg); };
const sp = (t) => t.replace(/[  ]/g, " ").replace(/\s+/g, " ");
const U = process.env.USER_ID;
const ws = (await q("select default_workspace_id id from profiles where user_id=$1", [U]))[0].id;
for (const t of ["savings_moves", "savings_jars", "personal_movements", "personal_finance"]) await q(`delete from ${t} where user_id=$1`, [U]);
await q("delete from user_ui_prefs where user_id=$1", [U]);
await q("delete from businesses where workspace_id=$1 and name='Akerra Ahorro'", [ws]);
const biz = (await q("insert into businesses (workspace_id,user_id,name) values ($1,$2,'Akerra Ahorro') returning id", [ws, U]))[0].id;
// Beneficio del mes: 400 € de ventas → sugerencia de apartar 200 €.
const [o] = await q("insert into orders (workspace_id,user_id,business_id,order_date,status,customer) values ($1,$2,$3,current_date,'enviado','x') returning id", [ws, U, biz]);
await q("insert into order_items (workspace_id,user_id,order_id,product_name,quantity,unit_price_cents) values ($1,$2,$3,'P',1,40000)", [ws, U, o.id]);
const statsBefore = (await q("select coalesce(sum(income_cents),0)::int i, coalesce(sum(expense_cents),0)::int e from stats_totals($1, date_trunc('month', current_date)::date, current_date)", [ws]))[0];

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", isMobile: true, hasTouch: true });
await ctx.addCookies([sessionCookie(U)]);
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
const noHScroll = async (where) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `sin scroll horizontal en ${where}`);
const main = () => page.locator("main");

await page.goto(`${base}/ahorro`, { waitUntil: "networkidle" });
ok(!/saldo inicial/i.test(await main().innerText()), "no pide saldo inicial (parte del beneficio neto)");
ok(/Puedes apartar 400,00 €/.test(sp(await main().innerText())), "Disponible = beneficio neto de los negocios (400 €)");

// Hucha nueva.
await page.getByRole("button", { name: "Nueva hucha" }).click();
const dlg = page.locator("dialog[open]");
await dlg.getByLabel("Emoji").fill("🎧");
await dlg.getByLabel("Nombre").fill("AirPods Max");
await dlg.getByLabel("Objetivo (€)").fill("306");
await dlg.getByLabel("Fecha objetivo").fill("2027-02-28");
await dlg.getByRole("button", { name: "Crear hucha" }).click();
await page.getByText("AirPods Max", { exact: true }).waitFor();

// Un ingreso personal de 200 € (no viene de los negocios).
await page.getByRole("button", { name: "Apuntar movimiento" }).click();
ok(await dlg.getByRole("radio", { name: "Me pago" }).count() === 0, "ya no hay «Me pago» (está dentro del beneficio)");
await dlg.getByLabel("Importe (€)").fill("200");
await dlg.getByRole("button", { name: "Apuntar ingreso" }).click();
await page.locator("dialog[open]").waitFor({ state: "detached" }).catch(() => {});
await page.getByText("Ingreso personal", { exact: true }).waitFor();

// Apartar más de lo disponible: error. Luego 120 €.
// La hucha abre su detalle (anillo, 079) y desde ahí «Apartar».
await page.getByRole("button", { name: /^AirPods Max/ }).click();
await dlg.getByRole("button", { name: /^Apartar/ }).click();
await page.locator("dialog[open]").getByLabel("Importe (€)").waitFor();
await dlg.getByLabel("Importe (€)").fill("5000");
await dlg.getByRole("button", { name: "Apartar" }).click();
await page.getByText(/Solo tienes .* disponibles/).waitFor();
ok(true, "no deja apartar más de lo disponible");
await dlg.getByLabel("Importe (€)").fill("120");
await dlg.getByRole("button", { name: "Apartar" }).click();
await page.getByText("Apartado a 🎧 AirPods Max").waitFor();
await noHScroll("Ahorro");

const t = sp(await main().innerText());
ok(/Puedes apartar 480,00 €/.test(t), "Disponible = beneficio 400 + ingreso 200 − ahorro 120");
ok(/Beneficio de tus negocios 400,00 €/.test(t), "beneficio neto de los negocios");
ok(/Ya ahorrado 120,00 €/.test(t), "Ahorro = 120");
ok(/120 \/ 306 €/.test(t), "progreso de la hucha en la lista");
ok(/~\d+,\d{2} €\/mes hasta el 28\/02\/2027/.test(t), "€/mes hasta la fecha");
ok(/Te propongo la mitad\.[^]*Apartar 200,00 €/.test(t), "cierre de mes: la mitad del beneficio del mes (la cifra solo en el botón)");
await page.getByRole("button", { name: /^AirPods Max/ }).click();
const jt = sp(await dlg.innerText());
ok(/120,00 € de 306,00 €/.test(jt) && /Faltan 186,00 €/.test(jt), "detalle: anillo y lo que falta");
await page.keyboard.press("Escape");
await page.screenshot({ path: process.env.SHOT_PAGE ?? "/tmp/ahorro-page.png", fullPage: true });

// Desde el aviso de fin de mes: ?apartar=5000 abre «Apartar» con 50,00.
await page.goto(`${base}/ahorro?apartar=5000`, { waitUntil: "networkidle" });
ok((await page.locator("dialog[open]").getByLabel("Importe (€)").inputValue()) === "50,00", "el aviso abre Apartar con la cifra");

// Inicio: el widget.
await page.goto(base, { waitUntil: "networkidle" });
const w = page.locator('a[aria-label="Ahorro: abrir"]');
await w.waitFor({ timeout: 15000 });
const wt = sp(await w.innerText());
ok(/Disponible 480 €/.test(wt) && /120 €/.test(wt), `widget: cifras (${wt})`);
ok(/AirPods Max 🎧 120 € de 306 €/.test(wt), "widget: hucha más próxima");
// El nombre de la hucha puede cortarse con «…» si es largo; las cifras no.
ok(await w.getByText("Disponible", { exact: true }).evaluate((e) => e.scrollWidth <= e.clientWidth), "«Disponible» cabe entero");
for (const el of await w.locator("p:not(:first-child)").all()) ok(await el.evaluate((e) => e.scrollWidth <= e.clientWidth), `cabe sin cortar: «${sp(await el.innerText())}»`);
const box = await w.boundingBox();
ok(box && box.x <= 16 && box.width >= 350 && box.height <= 110, `tres tarjetas finas de lado a lado (${JSON.stringify(box)})`);
ok(await w.locator('[role="progressbar"]').count() === 1, "con la barra de la hucha");
await noHScroll("Inicio");
await w.screenshot({ path: process.env.SHOT ?? "/tmp/ahorro-widget.png" });
await w.click();
await page.waitForURL(/\/ahorro$/);
ok(true, "tocar el widget abre Ahorro");

// No toca las cifras de los negocios.
const statsAfter = (await q("select coalesce(sum(income_cents),0)::int i, coalesce(sum(expense_cents),0)::int e from stats_totals($1, date_trunc('month', current_date)::date, current_date)", [ws]))[0];
ok(JSON.stringify(statsBefore) === JSON.stringify(statsAfter), "las cifras de los negocios no cambian");
ok(errors.length === 0, `sin errores de JavaScript ${errors.join(" | ")}`);
await q("delete from businesses where id=$1", [biz]);
await browser.close(); await db.end();
