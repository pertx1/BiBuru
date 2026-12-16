// Estudio IA de punta a punta con un fal.ai falso y Stripe falso (capturas móviles 390×844, 2x).
// Uso (con flock /tmp/biburu-e2e.lock si hay más agentes):
//   node scripts/e2e/fake-fal.mjs & node scripts/e2e/fake-stripe.mjs &
//   FAL_KEY=fal_e2e AI_STUDIO_TEST_BASE=http://localhost:9900 OWNER_EMAILS=dueno@example.com \
//   STRIPE_SECRET_KEY=sk_test_e2e STRIPE_WEBHOOK_SECRET=whsec_e2e STRIPE_API_TEST_BASE=http://localhost:9800 \
//   STRIPE_PRICE_PRO_MONTH=price_pro_m bash scripts/e2e/up.sh
//   psql … -f scripts/e2e/market-seed.sql   (crea dueno@example.com)
//   SHOTS=<carpeta> node scripts/e2e/ai-studio.mjs
// Recorre: prelanzamiento (recargar = lista de espera), texto prohibido (sin gastar), recarga en lanzado (Checkout + webhook),
// imagen y vídeo hasta «Listo» y a borrador de Redes, un fallo del modelo devuelve los créditos, y el panel del dueño.
import crypto from "node:crypto";
import fs from "node:fs";
import { execSync } from "node:child_process";
import { chromium } from "playwright-core";
import { sessionCookie } from "./session.mjs";
import { setLaunchMode } from "./launch-mode.mjs";

const base = process.env.BASE ?? "http://localhost:3100";
const shots = process.env.SHOTS ?? "/tmp/studio-shots";
const FAKE_STRIPE = "http://localhost:9800";
const FAKE_FAL = "http://localhost:9900";
const WHSEC = "whsec_e2e";
fs.mkdirSync(shots, { recursive: true });
const sql = (q) => execSync(`psql -h localhost -U postgres -d biburu_test -Atc "${q.replace(/"/g, '\\"')}"`, { env: { ...process.env, PGPASSWORD: "postgres" } }).toString().trim();
const uid = (email) => sql(`select id from auth.users where email='${email}'`);
const fail = (m) => { console.error("FALLO:", m); process.exitCode = 1; };
const ok = (c, m) => (c ? console.log("ok:", m) : fail(m));
const balance = (u) => Number(sql(`select coalesce((select balance from studio_wallets where user_id='${u}'), 0)`));

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
async function as(email) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid" });
  await ctx.addCookies([sessionCookie(uid(email), email)]);
  return ctx.newPage();
}
let n = 0;
async function shot(page, name, { full = false } = {}) {
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) fail(`${name}: desplazamiento horizontal de ${overflow}px`);
  const file = `${shots}/${String(++n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: file, fullPage: full });
  console.log("captura", file);
}
const text = (page) => page.evaluate(() => document.body.innerText);
async function webhook(event) {
  const body = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac("sha256", WHSEC).update(`${t}.${body}`).digest("hex");
  const r = await fetch(base + "/api/stripe/webhook", { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${t},v1=${sig}` }, body });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
async function generate(page, { kind, model, prompt, aspect }) {
  await page.goto(base + "/estudio", { waitUntil: "load" });
  await page.getByRole("radio", { name: kind === "video" ? "Vídeo" : "Imagen", exact: true }).click();
  await page.locator("label", { hasText: model }).first().click();
  await page.locator("#st-prompt").fill(prompt);
  if (aspect) await page.getByRole("radiogroup", { name: "Formato" }).getByRole("radio", { name: aspect, exact: true }).click();
  await page.getByRole("button", { name: /^Generar ·/ }).click();
}
const lastGen = (u) => sql(`select id || '|' || status || '|' || credits || '|' || coalesce(refunded_at::text, '') from studio_generations where user_id='${u}' order by created_at desc limit 1`).split("|");
async function waitStatus(u, id, want, ms = 40000) {
  const end = Date.now() + ms;
  for (;;) {
    const s = sql(`select status from studio_generations where id='${id}'`);
    if (want.includes(s) || Date.now() > end) return s;
    await new Promise((r) => setTimeout(r, 1000));
  }
}

const YO = uid("yo@example.com");
sql(`update profiles set onboarding = coalesce(onboarding, '{}'::jsonb) || '{"tour_done": true}'::jsonb`);
sql(`delete from studio_ledger where user_id='${YO}'; delete from studio_generations where user_id='${YO}'; delete from studio_wallets where user_id='${YO}'`);

// ------------------------------------------------------------------ prelanzamiento: vacío, recargar = lista de espera
ok(setLaunchMode("prelaunch", { stripe: true }) === "prelaunch", "fase: prelanzamiento");
const yo = await as("yo@example.com");
await yo.goto(base + "/estudio", { waitUntil: "load" });
const t0 = await text(yo);
ok(/Estudio IA/.test(t0) && /Aún no has/.test(t0), "Estudio vacío con su estado vacío");
ok(await yo.locator('a[href="/estudio"]').count() > 0, "cuenta normal: Estudio IA dentro de Crear");
ok((await yo.getByTestId("studio-balance").innerText()).includes("0"), "saldo inicial 0");
await shot(yo, "estudio-vacio", { full: true });
await yo.getByRole("button", { name: "Recargar" }).first().click();
await yo.getByRole("dialog").waitFor({ timeout: 5000 });
const sheetPre = await yo.getByRole("dialog").innerText();
ok(/Apúntate/.test(sheetPre) && !/Pagar/.test(sheetPre), "prelanzamiento: la recarga lleva a la lista de espera, sin pago");
ok(/4,99 €/.test(sheetPre) && /9,99 €/.test(sheetPre) && /19,99 €/.test(sheetPre), "packs con precio");
await shot(yo, "recargar-prelanzamiento");
await yo.keyboard.press("Escape");

// ------------------------------------------------------------------ texto prohibido: se rechaza sin gastar
sql(`select studio_gift('${YO}', 'e2e-inicio', 40, 'Pruebas')`);
const before = balance(YO);
const falBefore = (await (await fetch(FAKE_FAL + "/__log")).json()).length;
await generate(yo, { kind: "image", model: "FLUX.1 schnell", prompt: "una mujer desnuda en la playa" });
const alert = yo.locator('form[aria-label="Generar con IA"] [role=alert]');
await alert.waitFor({ timeout: 10000 }).catch(() => {});
ok(/No se puede generar contenido sexual/.test(await alert.innerText().catch(() => "")), "texto prohibido: aviso en pantalla");
ok(balance(YO) === before, "texto prohibido: no gasta créditos");
ok((await (await fetch(FAKE_FAL + "/__log")).json()).length === falBefore, "texto prohibido: no llega al proveedor");
ok(sql(`select count(*) from studio_generations where user_id='${YO}' and status in ('queued','running','done')`) === "0", "sin generación en marcha");

// ------------------------------------------------------------------ lanzado: Checkout del pack y webhook
ok(setLaunchMode("live", { stripe: true }) === "live", "fase: lanzado");
await yo.goto(base + "/estudio", { waitUntil: "load" });
await yo.getByRole("button", { name: "Recargar" }).first().click();
await yo.getByRole("dialog").waitFor({ timeout: 5000 });
await shot(yo, "recargar-lanzado");
await yo.getByRole("dialog").getByRole("button", { name: /4,99 €/ }).click();
await yo.waitForURL(/localhost:9800\/pay\//, { timeout: 15000 }).catch(() => {});
ok(yo.url().startsWith(FAKE_STRIPE + "/pay/"), "el pack lleva a Stripe Checkout");
const calls = await (await fetch(FAKE_STRIPE + "/__log")).json();
const co = calls.filter((c) => c.path === "/v1/checkout/sessions").at(-1)?.params ?? {};
ok(co.mode === "payment" && co["line_items[0][price_data][unit_amount]"] === "499" && co["metadata[kind]"] === "studio_topup", "Checkout de pago único de 4,99 €");
const credits = Number(co["metadata[credits]"]);
ok(credits > 0 && co["metadata[user_id]"] === YO, `metadatos de la recarga (${credits} créditos)`);
const session = { id: "cs_studio_e2e_1", object: "checkout.session", mode: "payment", payment_status: "paid", amount_total: 499, metadata: { kind: "studio_topup", user_id: YO, credits: String(credits), pack_cents: "499" } };
const b0 = balance(YO);
const short = await webhook({ id: "evt_st_short", type: "checkout.session.completed", data: { object: { ...session, id: "cs_studio_short", amount_total: 100 } } });
ok(short.status === 200 && balance(YO) === b0, "pago menor que el pack: no suma");
const w1 = await webhook({ id: "evt_st_1", type: "checkout.session.completed", data: { object: session } });
ok(w1.status === 200 && balance(YO) === b0 + credits, `recarga: saldo ${b0} → ${balance(YO)}`);
const w2 = await webhook({ id: "evt_st_2", type: "checkout.session.async_payment_succeeded", data: { object: session } });
ok(w2.status === 200 && balance(YO) === b0 + credits, "la misma sesión otra vez no suma dos veces");
await yo.goto(base + "/estudio?recarga=ok", { waitUntil: "load" });
ok((await yo.getByTestId("studio-balance").innerText()).includes(String(b0 + credits).replace(/\B(?=(\d{3})+(?!\d))/g, ".")), "el saldo nuevo se ve en pantalla");

// ------------------------------------------------------------------ imagen hasta «Listo» y a borrador
let b1 = balance(YO);
await generate(yo, { kind: "image", model: "FLUX.1 schnell", prompt: "Una taza de cerámica azul sobre una mesa de madera, luz de mañana" });
await yo.locator('li[data-status="queued"], li[data-status="running"]').first().waitFor({ timeout: 10000 }).catch(() => {});
await yo.locator('li[data-status="queued"], li[data-status="running"]').first().scrollIntoViewIfNeeded().catch(() => {});
await shot(yo, "generando");
let [img, , imgCredits] = lastGen(YO);
ok(balance(YO) === b1 - Number(imgCredits), `al empezar se reservan ${imgCredits} créditos`);
const falReq = (await (await fetch(FAKE_FAL + "/__log")).json()).at(-1);
ok(falReq?.model === "fal-ai/flux/schnell" && falReq.input.enable_safety_checker === true, "el filtro de seguridad del proveedor va siempre activado");
ok(await waitStatus(YO, img, ["done", "failed"]) === "done", "imagen: Listo");
await yo.locator('li[data-status="done"]').first().waitFor({ timeout: 15000 }).catch(() => {});
ok(sql(`select result_path is not null and result_mime = 'image/jpeg' and expires_at > now() + interval '29 days' from studio_generations where id='${img}'`) === "t", "imagen guardada en el bucket privado 30 días");
const dl = await yo.locator('li[data-status="done"] a[download]').first().getAttribute("href");
ok(/download=biburu-generado-con-ia-/.test(dl ?? ""), "Descargar: nombre con «generado con IA»");

// ------------------------------------------------------------------ vídeo hasta «Listo»
b1 = balance(YO);
await generate(yo, { kind: "video", model: "Kling 2.6", prompt: "La cámara se acerca despacio a una taza humeante, luz cálida" });
await yo.waitForTimeout(1500);
const [vid, , vidCredits] = lastGen(YO);
ok(Number(vidCredits) > 0 && balance(YO) === b1 - Number(vidCredits), `vídeo: reserva ${vidCredits} créditos`);
ok(await waitStatus(YO, vid, ["done", "failed"]) === "done", "vídeo: Listo");
ok(sql(`select result_mime from studio_generations where id='${vid}'`) === "video/mp4", "vídeo guardado como MP4");
await yo.goto(base + "/estudio", { waitUntil: "load" });
await yo.locator('li[data-status="done"]').nth(1).waitFor({ timeout: 10000 }).catch(() => {});
await yo.locator("section[aria-labelledby=st-gallery]").scrollIntoViewIfNeeded();
await shot(yo, "galeria");

// ------------------------------------------------------------------ a borrador de Redes (imagen y vídeo)
for (const [id, kind] of [[img, "image"], [vid, "reel"]]) {
  await yo.goto(base + "/estudio", { waitUntil: "load" });
  const card = yo.locator("li[data-status=done]").filter({ has: yo.locator(kind === "reel" ? "video" : "img") }).first();
  await card.getByRole("button", { name: "Usar en una publicación" }).click();
  await yo.waitForURL(/\/redes\/publicar\//, { timeout: 15000 }).catch(() => {});
  const post = sql(`select post_id from studio_generations where id='${id}'`);
  ok(!!post && yo.url().includes(post), `${kind}: borrador creado y abierto`);
  ok(sql(`select status || '|' || media_kind || '|' || (title like 'Generado con IA%') from social_posts where id='${post}'`) === `borrador|${kind}|true`, `${kind}: borrador con «Generado con IA»`);
  ok(sql(`select count(*) from social_post_files where post_id='${post}'`) === "1", `${kind}: con su archivo`);
}
await shot(yo, "borrador-redes");

// ------------------------------------------------------------------ fallo del modelo: se devuelven los créditos
b1 = balance(YO);
await generate(yo, { kind: "image", model: "FLUX.1 schnell", prompt: "Un paisaje de montaña FALLA al amanecer" });
await yo.waitForTimeout(1500);
const [bad] = lastGen(YO);
ok(await waitStatus(YO, bad, ["failed", "blocked", "done"]) === "failed", "fallo del modelo: «No salió»");
const [, , , refunded] = lastGen(YO);
ok(!!refunded && balance(YO) === b1, "créditos devueltos solos");
ok(sql(`select count(*) from studio_ledger where generation_id='${bad}' and kind='refund'`) === "1", "una sola devolución en el historial");
await generate(yo, { kind: "image", model: "FLUX.1 schnell", prompt: "Un retrato RECHAZO de estudio" });
await yo.waitForTimeout(1500);
const [rej] = lastGen(YO);
ok(await waitStatus(YO, rej, ["failed", "blocked", "done"]) === "blocked" && balance(YO) === b1, "rechazo por seguridad del proveedor: devuelto");
await yo.goto(base + "/estudio", { waitUntil: "load" });
await yo.locator("details summary").last().click().catch(() => {});
await shot(yo, "galeria-con-fallo", { full: true });

// ------------------------------------------------------------------ dueño: panel de modelos y márgenes; no le cambia la barra
const du = await as("dueno@example.com");
await du.goto(base + "/estudio/admin", { waitUntil: "load" });
const adm = await text(du);
ok(/Gasto en fal\.ai/.test(adm) && /Margen por recarga/.test(adm), "panel del dueño con gasto y margen por pack");
await shot(du, "admin", { full: true });
await du.goto(base + "/", { waitUntil: "load" });
ok(await du.locator('nav a[href="/estudio"]').count() === 0, "dueño: el Estudio no entra en su barra");
const yo2 = await as("yo@example.com");
await yo2.goto(base + "/estudio/admin", { waitUntil: "load" });
ok(!yo2.url().includes("/admin"), "una cuenta normal no entra al panel");

setLaunchMode("prelaunch", { stripe: false });
await browser.close();
