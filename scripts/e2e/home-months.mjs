// Inicio: el gráfico de meses va desde el principio (mínimo 6) y enseña el total del periodo.
// Uso: USER_ID=<uuid> node scripts/e2e/home-months.mjs  (con scripts/e2e/up.sh levantado)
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
await q("delete from businesses where workspace_id=$1", [ws]);
await q("delete from user_ui_prefs where user_id=$1", [U]);
const biz = (await q("insert into businesses (workspace_id,user_id,name) values ($1,$2,'Meses SL') returning id", [ws, U]))[0].id;
// Un pedido de 100 € al mes durante 14 meses (el primero hace 13 meses).
for (let i = 0; i < 14; i++) await q("insert into orders (workspace_id,user_id,business_id,order_date,status,customer) values ($1,$2,$3,(date_trunc('month', current_date) - make_interval(months => $4))::date + 4,'enviado','x') returning id", [ws, U, biz, i])
  .then(async ([o]) => q("insert into order_items (workspace_id,user_id,order_id,product_name,quantity,unit_price_cents) values ($1,$2,$3,'P',1,10000)", [ws, U, o.id]));
await q("insert into expenses (workspace_id,user_id,business_id,expense_date,amount_cents,concept) values ($1,$2,$3,current_date,2000,'x')", [ws, U, biz]);

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "es-ES" });
await ctx.addCookies([sessionCookie(U)]);
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.goto(base, { waitUntil: "networkidle" });
const section = page.getByRole("region", { name: "Resumen financiero" });
await section.waitFor({ timeout: 15000 });
const text = (await section.innerText()).replace(/\s+/g, " ");
ok(/Desde [a-z]+ de \d{4} \(14 meses\)/.test(text), `título desde el primer mes: ${text.match(/Desde[^·)]*\)/)?.[0]}`);
ok(/Ingresos 1400,00 € Gastos 20,00 € Beneficio 1380,00 €/.test(text.replace(/\./g, "")), "total del periodo del gráfico");
await section.screenshot({ path: process.env.SHOT ?? "/tmp/home-months.png" });
ok(errors.length === 0, `sin errores de JavaScript ${errors.join(" | ")}`);
await q("delete from businesses where id=$1", [biz]);
await browser.close(); await db.end();
