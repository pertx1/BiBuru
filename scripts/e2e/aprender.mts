// Aprender + tutorial con Buru en la app real (cuenta que no es del dueño: up.sh con OWNER_EMAILS=dueno@example.com).
// Uso: USER_ID=<uuid> OUT=<carpeta> npx tsx scripts/e2e/aprender.mts
// Recorre: tutorial (3 pasos y Esc), camino, una lección entera (un fallo a propósito que vuelve al final), pantalla final,
// muro de pago, repaso y «Más». Guarda capturas de móvil (390×844, x2) y comprueba la base de datos.
// Vidas: con LIVE=1 pone el modo «prelanzamiento» (planes aplicados sin Stripe → plan Gratis → 5 vidas): fallo = −1,
// sin vidas, cuenta atrás, repaso que devuelve una. Sin LIVE pone «Todo incluido» (off): vidas ilimitadas (∞) y un fallo no resta.
import { chromium, type Page } from "playwright-core";
import { mkdirSync } from "node:fs";
import pg from "pg";
import { sessionCookie } from "./session.mjs";
import { setLaunchMode } from "./launch-mode.mjs";
import { EXERCISE_BY_ID, LESSON_INDEX } from "../../src/lib/learn/content/index";
import type { Exercise } from "../../src/lib/learn/types";

const USER = process.env.USER_ID!;
const OUT = process.env.OUT ?? "/tmp/aprender";
const LIVE = process.env.LIVE === "1";
const DB = process.env.DB_URL ?? "postgres://postgres:postgres@localhost:5432/biburu_test";
const BASE = "http://localhost:3100";
mkdirSync(OUT, { recursive: true });
setLaunchMode(LIVE ? "prelaunch" : "off");
const db = new pg.Client({ connectionString: DB });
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
if (LIVE) ok(await page.getByRole("link", { name: /con el plan Básico/ }).count() > 0, "el resto con candado de pago (plan gratis)");
else ok(await page.getByRole("link", { name: /con el plan Básico/ }).count() === 0, "facturación apagada: sin candados de pago");

// ---------------------------------------------------------------- lección
const lesson = LESSON_INDEX.get("tienda-1")!.lesson;
const ALL = [...EXERCISE_BY_ID.values()].map((x) => x.exercise);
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
  const hit = lesson.exercises.find((e) => text.includes(keyText(e)))
    ?? ALL.filter((e) => text.includes(keyText(e))).sort((a, b) => keyText(b).length - keyText(a).length)[0];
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
const heartsRow = async () => (await db.query("select hearts, hearts_at from learn_progress where user_id=$1", [USER])).rows[0];
if (LIVE) ok((await heartsRow()).hearts === 4 && (await heartsRow()).hearts_at, "plan Gratis: el fallo ha restado una vida (5 → 4) y empieza la recarga");
else ok((await heartsRow()).hearts === 5, "facturación apagada: vidas ilimitadas, el fallo no resta");
await page.getByRole("button", { name: "Continuar" }).click();
await page.waitForURL("**/aprender", { timeout: 10000 });
await page.waitForTimeout(600);
await shot("06-camino-despues");
ok((await page.locator(".ln-node.is-done").count()) === 1, "la lección sale hecha en el camino");
ok(await page.getByText(LIVE ? "4 vidas de 5" : "Vidas ilimitadas").count() === 1, LIVE ? "indicador de vidas en el camino (4)" : "indicador ∞ en el camino");
// La lección cuenta para la racha de la Ruta.
ok(await page.getByText("1 día", { exact: false }).first().count() > 0, "racha de 1 día tras la lección");

// ---------------------------------------------------------------- muro de pago y repaso
await page.goto(BASE + "/aprender/tienda-2", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
if (LIVE) {
  await shot("07-muro-de-pago");
  ok(await page.getByText(/Apúntate y consigue precio fundador|En la lista: nº/).count() >= 1, "muro de pago en una lección de pago (prelanzamiento: «Apúntate» o su puesto)");
} else ok(await page.getByRole("progressbar", { name: "Progreso de la lección" }).count() === 1, "facturación apagada: la lección 2 se abre sin muro");

// ---------------------------------------------------------------- vidas (solo con la facturación encendida)
if (LIVE) {
  await db.query("update learn_progress set hearts = 1, hearts_at = now() - interval '1 hour' where user_id=$1", [USER]);
  await page.goto(BASE + "/aprender/tienda-1", { waitUntil: "domcontentloaded" });
  await page.getByRole("progressbar", { name: "Progreso de la lección" }).waitFor({ timeout: 20000 });
  ok(await page.getByText("1 vida de 5").count() === 1, "la lección enseña las vidas (1)");
  let lostShot = false;
  for (let k = 0; k < 12 && !lostShot; k++) {
    const e = await current(page);
    const wrong = e.kind === "choice" || e.kind === "truefalse";
    await answer(e, wrong);
    if (wrong) {
      await page.getByText("−1 vida").waitFor();
      await page.waitForTimeout(250);
      await shot("13-vida-perdida");
      lostShot = true;
      await page.getByRole("button", { name: "Entendido" }).click();
    } else { await page.getByRole("button", { name: "Continuar" }).click(); await page.waitForTimeout(150); }
  }
  await page.getByRole("heading", { name: /Te has quedado sin vidas/ }).waitFor({ timeout: 10000 });
  await page.waitForTimeout(500);
  await shot("14-sin-vidas-en-la-leccion");
  await page.waitForTimeout(800);
  ok((await heartsRow()).hearts === 0, "el servidor ha restado la última vida (0)");
  // Abrir una lección sin vidas: la pantalla de «sin vidas», con la cuenta atrás de la hora del servidor (~4 h).
  await page.goto(BASE + "/aprender/tienda-1", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: /Te has quedado sin vidas/ }).waitFor({ timeout: 20000 });
  await page.waitForTimeout(600);
  await shot("15-sin-vidas");
  await noHScroll("sin vidas");
  ok(await page.getByText(/La próxima llega en 3 h 5\d min|La próxima llega en 4 h/).count() === 1, "cuenta atrás hasta la siguiente vida (≈4 h)");
  ok(await page.getByRole("link", { name: "Repasar para ganar una vida" }).count() === 1, "botón «Repasar para ganar una vida»");
  ok(await page.getByRole("link", { name: /Vidas ilimitadas/ }).count() === 1, "muro «Vidas ilimitadas»");
  // Terminar una lección sin vidas tampoco vale (comprobación del servidor): ver camino.
  await page.goto(BASE + "/aprender", { waitUntil: "domcontentloaded" });
  await page.locator(".ln-node").first().waitFor({ timeout: 20000 });
  ok(await page.getByText(/otra en/).count() === 1, "el camino dice cuándo llega la siguiente vida");
  await page.waitForTimeout(400);
  await shot("16-camino-sin-vidas");
  // Repaso sin fallos → +1 vida.
  await db.query("update learn_progress set review = (select coalesce(jsonb_object_agg(k, jsonb_build_object('b',1,'d',current_date::text)), '{}'::jsonb) from jsonb_object_keys(review) k) where user_id=$1", [USER]);
  await page.goto(BASE + "/aprender/repaso", { waitUntil: "domcontentloaded" });
  await page.getByRole("progressbar", { name: "Progreso de la lección" }).waitFor({ timeout: 20000 });
  for (let k = 0; k < 15; k++) {
    if (await page.getByText("¡Repaso hecho!").count()) break;
    if (await page.getByText("Guardando…").count()) { await page.waitForTimeout(300); continue; }
    await answer(await current(page));
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.waitForTimeout(150);
  }
  await page.getByText("¡Repaso hecho!").waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
  await shot("17-vida-ganada");
  ok(await page.getByText(/\+1 vida · tienes 1 de 5/).count() === 1, "el repaso sin fallos devuelve una vida");
  ok((await heartsRow()).hearts === 1, "vida guardada en la base de datos (1)");
  // Sin nada que repasar y con vidas por debajo de 5: práctica con lo ya visto.
  await page.goto(BASE + "/aprender/repaso", { waitUntil: "domcontentloaded" });
  await page.getByRole("progressbar", { name: "Progreso de la lección" }).waitFor({ timeout: 20000 });
  ok(await page.getByRole("dialog", { name: "Practicar para ganar una vida" }).count() === 1, "práctica para ganar una vida cuando no toca repasar");
  await page.waitForTimeout(300);
  await shot("18-practicar");
}
await db.query("update learn_progress set hearts = 5, hearts_at = null, review = (select jsonb_object_agg(k, jsonb_build_object('b',1,'d',current_date::text)) from jsonb_object_keys(review) k) where user_id=$1", [USER]);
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
