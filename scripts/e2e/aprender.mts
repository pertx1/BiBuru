// Aprender + tutorial con Buru en la app real (cuenta que no es del dueño: up.sh con OWNER_EMAILS=dueno@example.com).
// Uso: USER_ID=<uuid> OUT=<carpeta> npx tsx scripts/e2e/aprender.mts
// Recorre: tutorial (3 pasos y Esc), camino, una lección entera (un fallo a propósito que vuelve al final), pantalla final,
// muro de pago, repaso y «Más». Guarda capturas de móvil (390×844, x2) y comprueba la base de datos.
import { chromium, type Page } from "playwright-core";
import { mkdirSync } from "node:fs";
import pg from "pg";
import { sessionCookie } from "./session.mjs";
import { LESSON_INDEX } from "../../src/lib/learn/content/index";
import type { Exercise } from "../../src/lib/learn/types";

const USER = process.env.USER_ID!;
const OUT = process.env.OUT ?? "/tmp/aprender";
const BASE = "http://localhost:3100";
mkdirSync(OUT, { recursive: true });
const db = new pg.Client({ connectionString: "postgres://postgres:postgres@localhost:5432/biburu_test" });
await db.connect();
const ok = (cond: unknown, msg: string) => { if (!cond) { console.error("✗", msg); process.exitCode = 1; } else console.log("✓", msg); };

// Datos: negocio de reventa, «Vendo» en la bienvenida y el tutorial sin hacer.
const ws = (await db.query("select default_workspace_id as ws from profiles where user_id=$1", [USER])).rows[0].ws;
await db.query("delete from learn_progress where user_id=$1", [USER]);
await db.query("update profiles set onboarding = jsonb_build_object('start','sell') where user_id=$1", [USER]);
let biz = (await db.query("select id from businesses where workspace_id=$1 and not is_general and not archived order by sort_order, created_at limit 1", [ws])).rows[0]?.id;
if (!biz) biz = (await db.query("insert into businesses (workspace_id,user_id,name,kind) values ($1,$2,'Mi tienda','resale') returning id", [ws, USER])).rows[0].id;
else await db.query("update businesses set kind='resale' where id=$1", [biz]);

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", colorScheme: "light", reducedMotion: "reduce" });
await ctx.addCookies([sessionCookie(USER)]);
const page = await ctx.newPage();
const shot = (name: string) => page.screenshot({ path: `${OUT}/${name}.png` });
const noHScroll = async (where: string) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `sin scroll horizontal en ${where}`);

// ---------------------------------------------------------------- tutorial
await page.goto(BASE + "/", { waitUntil: "networkidle" });
const bubble = page.getByRole("dialog", { name: "Hola, soy Buru" });
await bubble.waitFor({ timeout: 10000 });
await page.waitForTimeout(400);
await shot("08-tutorial-1-hola");
await page.getByRole("button", { name: "Siguiente" }).click();
await page.waitForURL(`**/negocios/${biz}/pedidos`, { timeout: 15000 });
await page.getByRole("dialog", { name: "Apunta tu primer pedido" }).waitFor();
await page.waitForTimeout(900);
await shot("09-tutorial-2-pedido");
ok(await page.locator(".tour-hole").count() === 1, "el paso 2 señala un elemento real (hueco)");
await page.getByRole("button", { name: "Siguiente" }).click();
await page.getByRole("dialog", { name: "Así ves quién te debe" }).waitFor();
await page.waitForTimeout(900);
await shot("10-tutorial-3-deben");
const step = (await db.query("select onboarding->>'tour_step' as s from profiles where user_id=$1", [USER])).rows[0].s;
ok(step === "2", `se guarda el paso (${step})`);
// Foco atrapado: Tab no sale del globo.
await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Tab");
ok(await page.evaluate(() => !!document.activeElement?.closest("[role=dialog]")), "el foco se queda en el globo");
await page.keyboard.press("Escape");
await page.waitForTimeout(500);
ok(await page.locator(".tour-bubble").count() === 0, "Esc cierra el tutorial");
await page.waitForTimeout(500);
const done = (await db.query("select onboarding->>'tour_done' as d, onboarding->>'start' as s from profiles where user_id=$1", [USER])).rows[0];
ok(done.d === "true" && done.s === "sell", "tutorial hecho y lo demás del onboarding intacto");

// ---------------------------------------------------------------- camino
await page.goto(BASE + "/aprender", { waitUntil: "networkidle" });
await page.waitForTimeout(400);
await shot("01-camino");
await noHScroll("el camino");
const first = page.locator('[data-tour="learn-first"]');
ok(await first.getAttribute("href") === "/aprender/tienda-1", "curso recomendado por el tipo (reventa → Vender) y su primera lección abierta");
ok(await page.getByRole("link", { name: /con el plan Básico/ }).count() > 0, "el resto con candado de pago (plan gratis)");

// ---------------------------------------------------------------- lección
const lesson = LESSON_INDEX.get("tienda-1")!.lesson;
await first.click();
await page.getByRole("progressbar", { name: "Progreso de la lección" }).waitFor();
await page.waitForTimeout(300);
await shot("02-leccion");
await noHScroll("la lección");

function keyText(e: Exercise): string {
  switch (e.kind) {
    case "choice": case "order": case "match": case "calc": return e.prompt;
    case "truefalse": return e.statement;
    case "scenario": return e.scenario;
    case "fill": return e.before;
  }
}
async function current(p: Page): Promise<Exercise> {
  const text = await p.locator("[role=dialog]").innerText();
  const hit = lesson.exercises.find((e) => text.includes(keyText(e)));
  if (!hit) throw new Error("No encuentro el ejercicio en pantalla");
  return hit;
}
const opt = (name: string) => page.getByRole("radio", { name, exact: true });
async function answer(e: Exercise, wrong = false) {
  switch (e.kind) {
    case "choice": case "fill": case "scenario": await opt(e.options[wrong ? (e.answer + 1) % e.options.length : e.answer]).click(); break;
    case "truefalse": await opt(e.answer !== wrong ? "Verdadero" : "Falso").click(); break;
    case "order": for (const s of e.steps) await page.getByRole("button", { name: s, exact: true }).click(); break;
    case "calc": await page.locator("input[inputmode=decimal]").fill(wrong ? "999" : String(e.answer).replace(".", ",")); break;
    case "match":
      for (const [l, r] of e.pairs) { await page.getByRole("button", { name: l, exact: true }).click(); await page.getByRole("button", { name: r, exact: true }).click(); }
      return;
  }
  await page.getByRole("button", { name: "Comprobar" }).click();
}
let failedOnce = false, shotOk = false, rounds = 0;
while (rounds++ < 30) {
  if (await page.getByText("¡Lección completada!").count()) break;
  if (await page.getByText("Guardando…").count()) { await page.waitForTimeout(300); continue; }
  const e = await current(page);
  const makeWrong = !failedOnce && (e.kind === "choice" || e.kind === "truefalse");
  await answer(e, makeWrong);
  if (makeWrong) {
    failedOnce = true;
    await page.getByText("Lo repasamos al final de la lección.").waitFor();
    await page.waitForTimeout(500);
    await shot("04-fallo");
    await page.getByRole("button", { name: "Entendido" }).click();
  } else {
    await page.getByRole("button", { name: "Continuar" }).waitFor();
    if (!shotOk) { await page.waitForTimeout(450); await shot("03-acierto"); shotOk = true; }
    await page.getByRole("button", { name: "Continuar" }).click();
  }
  await page.waitForTimeout(150);
}
await page.getByText("¡Lección completada!").waitFor({ timeout: 15000 });
await page.waitForTimeout(800);
await shot("05-final");
ok(await page.getByText("+10").count() === 1, "XP de la lección (10, con un fallo)");
ok(await page.getByText(/1 ejercicio irá a tu repaso/).count() === 1, "el fallo va al repaso");
const row = (await db.query("select xp, lessons, days, review from learn_progress where user_id=$1", [USER])).rows[0];
ok(row?.xp === 10 && row.lessons["tienda-1"] && Object.keys(row.review).length === 1 && Object.values(row.days).includes(10), "progreso guardado (XP, lección, día y repaso)");
await page.getByRole("button", { name: "Continuar" }).click();
await page.waitForURL("**/aprender", { timeout: 10000 });
await page.waitForTimeout(600);
await shot("06-camino-despues");
ok((await page.locator(".ln-node.is-done").count()) === 1, "la lección sale hecha en el camino");
// La lección cuenta para la racha de la Ruta.
ok(await page.getByText("1 día", { exact: false }).first().count() > 0, "racha de 1 día tras la lección");

// ---------------------------------------------------------------- muro de pago y repaso
await page.goto(BASE + "/aprender/tienda-2", { waitUntil: "domcontentloaded" });
await page.getByRole("link", { name: /Ver el plan Básico/ }).waitFor({ timeout: 20000 }).catch(() => {});
await page.waitForTimeout(800);
await shot("07-muro-de-pago");
ok(await page.getByRole("link", { name: /Ver el plan Básico/ }).count() === 1, "muro de pago en una lección de pago");
await db.query("update learn_progress set review = (select jsonb_object_agg(k, jsonb_build_object('b',1,'d',current_date::text)) from jsonb_object_keys(review) k) where user_id=$1", [USER]);
await page.goto(BASE + "/aprender", { waitUntil: "domcontentloaded" });
await page.locator(".ln-node").first().waitFor({ timeout: 20000 });
ok(await page.getByRole("link", { name: /Repasar fallos \(1\)/ }).count() === 1, "botón de repaso con lo que toca hoy");
await page.goto(BASE + "/aprender/repaso", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
await shot("11-repaso");
await page.goto(BASE + "/mas", { waitUntil: "domcontentloaded" });
await page.getByRole("link", { name: "Aprender" }).first().waitFor({ timeout: 20000 }).catch(() => {});
ok(await page.getByRole("link", { name: "Aprender" }).count() > 0, "Aprender en «Más»");
await page.waitForTimeout(500);
await shot("12-mas");

await browser.close();
await db.end();
console.log(process.exitCode ? "FALLOS" : "OK");
